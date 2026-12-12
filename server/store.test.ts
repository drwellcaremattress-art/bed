import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  adjustVariantStock,
  loadStore,
  placeOrderRecord,
  updateOrderStatusRecord,
  updateProductImagesRecord,
} from './store.ts';
import { createApp } from '../server.ts';
import { sanitizeUrl } from './auth.ts';
import {
  LOCAL_MATTRESS_CATALOG,
  MATTRESS_CATEGORIES,
  mattressExternalUrl,
  matchMattressVariant,
  normalizeLegacyMattressDim,
  resolveOrderItemImage,
  resolveSuggestedMattresses,
} from '../src/lib/mattresses.ts';
import type { MattressProduct } from '../src/types/inventory.ts';
import { EXTRA_ORIGINAL_COT_PRODUCTS, HYBRID_SHOWCASE_PRODUCTS, RECLINER_PRODUCTS, SEED_PRODUCTS, SOLID_ORIGINAL_COT_PRODUCTS, UPHOLSTERY_PRODUCTS } from '../src/data/seedCatalog.ts';
import { normalizeBedCollection } from '../src/types/inventory.ts';
import {
  collectProductPhotos,
  computeHybridLegPriceCents,
  computeHybridLegPriceRangeText,
  promotePrimaryImage,
  resolveHybridLegImageUrl,
  resolveSolidPlatformImageUrl,
} from '../src/lib/woodPricing.ts';

test('placeOrderRecord deducts stock, logs movement, and applies delivery threshold', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-store-'));
  const storePath = path.join(tmpDir, 'store.json');
  const store = loadStore(storePath);

  const firstProduct = store.products[0];
  const firstVariant = firstProduct.variants[0];
  const startingStock = firstVariant.stockQuantity;
  assert.ok(startingStock >= 1, 'Expected seeded variant to have stock');

  const order = placeOrderRecord(store, {
    customerName: 'Kavitha Raman',
    customerEmail: 'kavitha@example.com',
    customerPhone: '9876543210',
    shippingAddress: '14 Boat Club Road, Chennai',
    postalCode: '600028',
    paymentMethod: 'UPI',
    items: [{ variantId: firstVariant.id, quantity: 1 }],
  });

  assert.match(order.orderNumber, /^AM-\d{4}$/);
  assert.equal(firstVariant.stockQuantity, startingStock - 1);
  assert.equal(store.movements[0].delta, -1);
  assert.equal(store.movements[0].referenceId, order.orderNumber);

  const expectedDelivery = order.subtotalCents >= 5000000 ? 0 : 180000;
  assert.equal(order.deliveryCents, expectedDelivery);
  assert.equal(order.totalCents, order.subtotalCents + expectedDelivery);

  assert.throws(
    () =>
      placeOrderRecord(store, {
        customerName: 'Test',
        customerEmail: 't@example.com',
        customerPhone: '9999999999',
        shippingAddress: 'Madurai',
        postalCode: '625001',
        paymentMethod: 'Card',
        items: [{ variantId: firstVariant.id, quantity: 9999 }],
      }),
    /Insufficient stock/
  );

  adjustVariantStock(store, {
    variantId: firstVariant.id,
    delta: 2,
    reason: 'Restock test',
    referenceId: 'TEST-01',
  });
  assert.equal(firstVariant.stockQuantity, startingStock + 1);

  const updated = updateOrderStatusRecord(store, order.id, 'In Joinery');
  assert.equal(updated.status, 'In Joinery');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Express API enforces admin auth and serves Teak-In-Furnitures endpoints', async () => {
  process.env.VITEST_NO_LISTEN = '1';
  process.env.ADMIN_DEFAULT_PASSWORD = 'AdminTestPassword123';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-api-'));
  process.env.STORE_PATH = path.join(tmpDir, 'store.json');

  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address() as import('node:net').AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    // 1. Public products endpoint returns array of WoodBedProduct
    const prodRes = await fetch(`${base}/api/products`);
    assert.equal(prodRes.status, 200);
    const products = (await prodRes.json()) as Array<{ id: string; variants: Array<{ id: string }> }>;
    assert.ok(Array.isArray(products) && products.length > 0);

    // 2. Protected endpoints reject unauthenticated requests
    const ordersUnauth = await fetch(`${base}/api/orders`);
    assert.equal(ordersUnauth.status, 401);

    const movUnauth = await fetch(`${base}/api/inventory/movements`);
    assert.equal(movUnauth.status, 401);

    // 3. Wrong admin password fails
    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '2002dineshmurugan@gmail.com', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    // 4. Primary admin (2002dineshmurugan@gmail.com) logs in with password and receives HttpOnly cookie
    const goodLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: '2002dineshmurugan@gmail.com',
        password: 'AdminTestPassword123',
      }),
    });
    assert.equal(goodLogin.status, 200);
    const setCookie = goodLogin.headers.get('set-cookie') || '';
    assert.match(setCookie, /alder_admin_token=/);
    const cookieHeader = setCookie.split(';')[0];

    const ordersAuthed = await fetch(`${base}/api/orders`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(ordersAuthed.status, 200);
    const allOrders = await ordersAuthed.json();
    assert.ok(Array.isArray(allOrders));

    // 5. Unauthenticated /api/users/profile is rejected (401)
    const unauthProf = await fetch(`${base}/api/users/profile`);
    assert.equal(unauthProf.status, 401);

    // 6. Admin creates a Dealer, Dealer logs in & creates a Unified Customer Order, Customer updates profile & cancels order
    const dealerEmail = `dealer-test-${Date.now()}@example.com`;
    const custEmail = `cust-test-${Date.now()}@example.com`;
    const dealerRes = await fetch(`${base}/api/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        role: 'dealer',
        name: 'Test Dealer',
        email: dealerEmail,
        password: 'DealerPass123',
        phone: '+91 98400 11111',
        storeName: 'Pollachi Timber House',
        city: 'Pollachi',
      }),
    });
    assert.equal(dealerRes.status, 201);
    const createdDealer = (await dealerRes.json()) as { id: string; role: string };
    assert.equal(createdDealer.role, 'dealer');

    // Dealer login
    const dealerLogin = await fetch(`${base}/api/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: dealerEmail, password: 'DealerPass123' }),
    });
    assert.equal(dealerLogin.status, 200);
    const { token: dealerToken, user: loggedDealer } = (await dealerLogin.json()) as {
      token: string;
      user: { role: string };
    };
    assert.equal(loggedDealer.role, 'dealer');

    // Dealer creates Unified Order + Customer Account (custom item so stock isn't altered)
    const unifiedRes = await fetch(`${base}/api/staff/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${dealerToken}`,
      },
      body: JSON.stringify({
        customerName: 'Test Customer',
        customerEmail: custEmail,
        customerPhone: '+91 98400 22222',
        customerPassword: 'CustPass123',
        shippingAddress: '10 Guild Street, Pollachi',
        postalCode: '642001',
        paymentMethod: 'Cash on Delivery',
        advanceCents: 100000,
        items: [],
        customItems: [{ name: 'Teak Bedside Stool', unitPriceCents: 500000, quantity: 1 }],
      }),
    });
    assert.equal(unifiedRes.status, 201);
    const createdOrder = (await unifiedRes.json()) as {
      id: string;
      createdByRole: string;
      dealerStoreName: string;
      balanceCents: number;
    };
    assert.equal(createdOrder.createdByRole, 'dealer');
    assert.equal(createdOrder.dealerStoreName, 'Pollachi Timber House');

    // Customer logs in via phone & updates profile
    const custLogin = await fetch(`${base}/api/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '+91 98400 22222', password: 'CustPass123' }),
    });
    assert.equal(custLogin.status, 200);
    const { token: custToken, user: loggedCust } = (await custLogin.json()) as {
      token: string;
      user: { id: string; role: string };
    };
    assert.equal(loggedCust.role, 'user');

    const profPut = await fetch(`${base}/api/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({ city: 'Coimbatore' }),
    });
    assert.equal(profPut.status, 200);
    const updatedProf = (await profPut.json()) as { city: string };
    assert.equal(updatedProf.city, 'Coimbatore');

    // Customer cancels their order
    const cancelRes = await fetch(`${base}/api/orders/${createdOrder.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`,
      },
      body: JSON.stringify({ status: 'Cancelled' }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelledOrd = (await cancelRes.json()) as { status: string };
    assert.equal(cancelledOrd.status, 'Cancelled');

    // Cleanup test records from store.json
    await fetch(`${base}/api/orders/${createdOrder.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader, 'X-Requested-With': 'XMLHttpRequest' },
    });
    await fetch(`${base}/api/admin/users/${createdDealer.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader, 'X-Requested-With': 'XMLHttpRequest' },
    });
    await fetch(`${base}/api/admin/users/${loggedCust.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieHeader, 'X-Requested-With': 'XMLHttpRequest' },
    });
  } finally {
    server.close();
    delete process.env.STORE_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('mattress matching, product suggestedMattressSlugs, and combo customItems order', () => {
  const catalog: MattressProduct[] = [
    {
      slug: 'mona-softy',
      name: 'Mona Softy',
      category: 'Foam Mattress',
      description: 'Soft foam',
      benefits: ['Comfort'],
      imageUrl: 'https://example.com/a.jpg',
      variants: [
        { size: 'Single', dimensions: '75" x 36"', thicknessCm: 12, priceRupees: 6500, mrpRupees: 8000, sku: 'MS-S' },
        { size: 'Queen', dimensions: '78" x 60"', thicknessCm: 15, priceRupees: 11500, mrpRupees: 14000, sku: 'MS-Q' },
      ],
    },
    {
      slug: 'natural-latex-8',
      name: 'Natural Latex 8',
      category: 'Latex',
      description: 'Organic latex',
      benefits: ['Cool sleep'],
      imageUrl: 'https://example.com/b.jpg',
      variants: [
        { size: 'King', dimensions: '78" x 72"', thicknessCm: 20, priceRupees: 24000, mrpRupees: 28000, sku: 'NL-K' },
      ],
    },
  ];

  assert.equal(matchMattressVariant(catalog[0], 'Queen')?.sku, 'MS-Q');
  assert.equal(mattressExternalUrl('mona-softy'), 'https://www.drwellcaremattress.com/products/mona-softy');
  assert.equal(
    mattressExternalUrl('mona-softy', 'Single'),
    'https://www.drwellcaremattress.com/products/mona-softy?size=Single&dim=75x36'
  );
  assert.equal(
    mattressExternalUrl('mona-softy', 'Diwan'),
    'https://www.drwellcaremattress.com/products/mona-softy?size=Double&dim=75x48'
  );
  assert.equal(
    mattressExternalUrl('mona-softy', 'Queen'),
    'https://www.drwellcaremattress.com/products/mona-softy?size=Queen&dim=75x60'
  );
  assert.equal(
    mattressExternalUrl('mona-softy', 'King'),
    'https://www.drwellcaremattress.com/products/mona-softy?size=King&dim=75x72'
  );
  assert.equal(
    mattressExternalUrl('mona-softy', 'Queen', '78" × 60"'),
    'https://www.drwellcaremattress.com/products/mona-softy?size=Queen&dim=75x60'
  );
  assert.equal(
    mattressExternalUrl('mona-softy', 'Queen', '84" × 60"'),
    'https://www.drwellcaremattress.com/products/mona-softy?size=Queen&dim=84x60'
  );
  assert.equal(normalizeLegacyMattressDim('Single', '72" × 36"'), '75" × 36"');
  assert.equal(normalizeLegacyMattressDim('Double', '72" × 48"'), '75" × 48"');
  assert.equal(normalizeLegacyMattressDim('Queen', '78" × 60"'), '75" × 60"');
  assert.equal(normalizeLegacyMattressDim('King', '78" × 72"'), '75" × 72"');
  assert.deepEqual(
    resolveSuggestedMattresses({ suggestedMattressSlugs: ['natural-latex-8'] }, catalog).map((m) => m.slug),
    ['natural-latex-8']
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-mattress-'));
  try {
    const store = loadStore(path.join(tmpDir, 'store.json'));
    const product = store.products[0];
    const variant = product.variants[0];
    const updated = updateProductImagesRecord(store, product.id, {
      suggestedMattressSlugs: ['mona-softy', 'natural-latex-8', 'mona-softy'],
    });
    assert.deepEqual(updated.suggestedMattressSlugs, ['mona-softy', 'natural-latex-8']);

    const comboOrder = placeOrderRecord(store, {
      customerName: 'Arjun',
      customerEmail: 'arjun@example.com',
      customerPhone: '9876543210',
      shippingAddress: '12 Anna Nagar, Chennai',
      postalCode: '600040',
      paymentMethod: 'Card',
      items: [{ variantId: variant.id, quantity: 1 }],
      customItems: [
        {
          productId: 'dwc-mona-softy',
          variantId: 'dwc-mona-softy-MS-Q',
          name: 'Mona Softy Mattress (Dr. Well Care)',
          sizeLabel: 'Queen',
          sku: 'MS-Q',
          quantity: 1,
          unitPriceCents: 1150000,
        },
      ],
    });
    assert.equal(comboOrder.items.length, 2);
    assert.equal(comboOrder.items[1].sku, 'MS-Q');
    assert.equal(
      resolveOrderItemImage(comboOrder.items[1], store.products, catalog),
      'https://example.com/a.jpg'
    );
    assert.equal(
      resolveOrderItemImage(comboOrder.items[0], store.products, catalog),
      product.teakImageUrl || product.imageUrl
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sanitizeUrl allows safe raster data URIs and rejects unsafe schemes', () => {
  const sampleDataUri = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  assert.equal(sanitizeUrl(sampleDataUri), sampleDataUri);
  assert.equal(sanitizeUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('/uploads/test.jpg'), '/uploads/test.jpg');
});

test('Razorpay config exposes public key only and verify checks HMAC signature', async () => {
  const prevKey = process.env.RAZORPAY_KEY_ID;
  const prevSecret = process.env.RAZORPAY_KEY_SECRET;
  process.env.RAZORPAY_KEY_ID = 'rzp_test_unit123';
  process.env.RAZORPAY_KEY_SECRET = 'unit_secret_456789';

  const app = createApp();
  const server = app.listen(0);
  try {
    const { port } = server.address() as { port: number };
    const base = `http://127.0.0.1:${port}`;

    const cfgRes = await fetch(`${base}/api/payments/razorpay/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = (await cfgRes.json()) as { configured: boolean; keyId?: string; keySecret?: string; serverOrdersEnabled: boolean };
    assert.equal(cfg.configured, true);
    assert.equal(cfg.keyId, 'rzp_test_unit123');
    assert.equal(cfg.keySecret, undefined);
    assert.equal(cfg.serverOrdersEnabled, true);

    const orderId = 'order_unit_1';
    const paymentId = 'pay_unit_1';
    const validSig = crypto
      .createHmac('sha256', 'unit_secret_456789')
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const okRes = await fetch(`${base}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: validSig,
      }),
    });
    assert.equal(okRes.status, 200);
    assert.equal(((await okRes.json()) as { verified: boolean }).verified, true);

    const badRes = await fetch(`${base}/api/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: 'deadbeef',
      }),
    });
    assert.equal(badRes.status, 400);
  } finally {
    server.close();
    if (prevKey === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevKey;
    if (prevSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevSecret;
  }
});

test('seven original-folder cots each have two distinct images and promotePrimaryImage swaps without duplicates', () => {
  assert.equal(EXTRA_ORIGINAL_COT_PRODUCTS.length, 7);
  for (const prod of EXTRA_ORIGINAL_COT_PRODUCTS) {
    const photos = collectProductPhotos(prod);
    assert.equal(photos.length, 2, `${prod.name} should have 2 unique images`);
    assert.ok(prod.imageUrl.startsWith('/src/assets/images/original/'));
    assert.equal(prod.galleryImages?.length, 1);
    assert.notEqual(prod.imageUrl, prod.galleryImages?.[0]);
  }

  const swapped = promotePrimaryImage('/a.jpg', ['/b.jpg', '/a.jpg', '/c.jpg'], '/b.jpg');
  assert.equal(swapped.imageUrl, '/b.jpg');
  assert.deepEqual(swapped.galleryImages, ['/a.jpg', '/c.jpg']);
});

test('LOCAL_MATTRESS_CATALOG includes 10 thicknesses across 5 categories with Single, Double, Queen & King sizes', () => {
  assert.equal(LOCAL_MATTRESS_CATALOG.length, 10);
  assert.deepEqual(
    Array.from(new Set(LOCAL_MATTRESS_CATALOG.map((m) => m.category))),
    MATTRESS_CATEGORIES
  );
  for (const m of LOCAL_MATTRESS_CATALOG) {
    assert.deepEqual(
      m.variants.map((v) => v.size),
      ['Single', 'Double', 'Queen', 'King'],
      `${m.name} should have Single, Double, Queen, and King variants`
    );
    assert.ok(m.imageUrl.startsWith('/images/mattresses/'), `${m.name} should use local distinct studio image`);
  }
});

test('UPHOLSTERY_PRODUCTS and RECLINER_PRODUCTS wire all collections cleanly', () => {
  assert.equal(UPHOLSTERY_PRODUCTS.length, 3);
  assert.equal(RECLINER_PRODUCTS.length, 1);
  assert.equal(normalizeBedCollection('Upholstery Cot'), 'Upholstery Cot');
  assert.equal(normalizeBedCollection('Upholstery Sofa'), 'Upholstery Sofa');
  assert.equal(normalizeBedCollection('Recliner'), 'Recliner');
  assert.equal(normalizeBedCollection('Platform'), 'Solid');
  assert.equal(UPHOLSTERY_PRODUCTS.filter((p) => p.collection === 'Upholstery Cot').length, 2);
  assert.equal(UPHOLSTERY_PRODUCTS.filter((p) => p.collection === 'Upholstery Sofa').length, 1);
  assert.equal(RECLINER_PRODUCTS.filter((p) => p.collection === 'Recliner').length, 1);
  assert.deepEqual(
    RECLINER_PRODUCTS[0].variants.map((v) => v.sizeLabel),
    ['Single', 'Double', 'Triple', 'Five Seater']
  );
  assert.equal(RECLINER_PRODUCTS[0].variants[0].imageUrl, '/images/recliner/recliner-single.jpg');
  assert.equal(RECLINER_PRODUCTS[0].variants[3].imageUrl, '/images/recliner/recliner-five-seater.jpg');
});

test('Hybrid leg pricing (5-Yr warranty) and Solid cot pricing resolve accurately on products & orders', () => {
  assert.equal(computeHybridLegPriceCents('Single', '4x4 Leg (PH Top)'), 1550000);
  assert.equal(computeHybridLegPriceCents('Diwan', '4x4 Leg (PH Top)'), 1850000);
  assert.equal(computeHybridLegPriceCents('Queen', '4x4 Leg (PH Top)'), 1950000);
  assert.equal(computeHybridLegPriceCents('King', '4x4 Leg (PH Top)'), 2200000);
  assert.equal(computeHybridLegPriceCents('Single', '4x3 Leg'), 1300000);
  assert.equal(computeHybridLegPriceCents('Diwan', '4x3 Leg'), 1600000);
  assert.equal(computeHybridLegPriceCents('Queen', '4x3 Leg'), 1750000);
  assert.equal(computeHybridLegPriceCents('King', '4x3 Leg'), 2100000);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-cot-pricing-'));
  const store = loadStore(path.join(tmpDir, 'store.json'));
  const hybridCot = store.products.find((p) => normalizeBedCollection(p.collection) === 'Hybrid');
  const solidCot = store.products.find((p) => normalizeBedCollection(p.collection) === 'Solid');
  assert.ok(hybridCot && solidCot, 'Seed store should include Hybrid and Solid cots');

  const hKing = hybridCot.variants.find((v) => v.sizeLabel === 'King');
  const sQueen = solidCot.variants.find((v) => v.sizeLabel === 'Queen');
  assert.ok(hKing && sQueen);

  const hybridOrder = placeOrderRecord(store, {
    customerName: 'Arun Kumar',
    customerEmail: 'arun@example.com',
    customerPhone: '9876543210',
    shippingAddress: 'Surapet, Chennai',
    postalCode: '600066',
    paymentMethod: 'UPI',
    items: [{ variantId: hKing.id, quantity: 1, legChoice: '4x4 Leg (PH Top)' }],
  });
  assert.equal(hybridOrder.items[0].unitPriceCents, 2200000);
  assert.equal(hybridOrder.items[0].legChoice, '4x4 Leg (PH Top)');

  assert.equal(sQueen.priceCents, 2100000);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('HYBRID_SHOWCASE_PRODUCTS wire both uploaded Hybrid cot models cleanly into SEED_PRODUCTS', () => {
  assert.equal(HYBRID_SHOWCASE_PRODUCTS.length, 2);
  for (const prod of HYBRID_SHOWCASE_PRODUCTS) {
    assert.equal(normalizeBedCollection(prod.collection), 'Hybrid');
    assert.ok(prod.imageUrl.startsWith('/images/hybrid/'));
    assert.ok(SEED_PRODUCTS.some((s) => s.id === prod.id));
    const single = prod.variants.find((v) => v.sizeLabel === 'Single');
    const king = prod.variants.find((v) => v.sizeLabel === 'King');
    assert.equal(single?.priceCents, 1300000);
    assert.equal(king?.priceCents, 2100000);
  }
});

test('SOLID_ORIGINAL_COT_PRODUCTS cover remaining original folder photos with Solid Wood pricing', () => {
  assert.equal(SOLID_ORIGINAL_COT_PRODUCTS.length, 5);
  for (const prod of SOLID_ORIGINAL_COT_PRODUCTS) {
    assert.equal(normalizeBedCollection(prod.collection), 'Solid');
    assert.ok(prod.imageUrl.startsWith('/src/assets/images/original/'));
    assert.ok(SEED_PRODUCTS.some((s) => s.id === prod.id));
    const single = prod.variants.find((v) => v.sizeLabel === 'Single');
    const diwan = prod.variants.find((v) => v.sizeLabel === 'Diwan');
    const queen = prod.variants.find((v) => v.sizeLabel === 'Queen');
    const king = prod.variants.find((v) => v.sizeLabel === 'King');
    assert.equal(single?.priceCents, 1400000);
    assert.equal(diwan?.priceCents, 1900000);
    assert.equal(queen?.priceCents, 2100000);
    assert.equal(king?.priceCents, 2400000);
  }
  const originalDirFiles = fs.readdirSync(path.resolve(process.cwd(), 'src/assets/images/original'));
  const usedUrls = new Set(
    SEED_PRODUCTS.flatMap((p) => [p.imageUrl, ...(p.galleryImages ?? [])]).map((u) =>
      decodeURIComponent(u)
    )
  );
  for (const file of originalDirFiles) {
    assert.ok(
      usedUrls.has(`/src/assets/images/original/${file}`),
      `Expected original folder image ${file} to be wired into SEED_PRODUCTS`
    );
  }
});

test('Upholstery Sofa orders preserve selected White, Blue, or Grey colour choice', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-sofa-color-'));
  const store = loadStore(path.join(tmpDir, 'store.json'));
  const sofa = store.products.find((p) => normalizeBedCollection(p.collection) === 'Upholstery Sofa');
  assert.ok(sofa && sofa.variants[0]);
  const order = placeOrderRecord(store, {
    customerName: 'Divya',
    customerEmail: 'divya@example.com',
    customerPhone: '9876543210',
    shippingAddress: 'Anna Nagar, Chennai',
    postalCode: '600040',
    paymentMethod: 'UPI',
    items: [{ variantId: sofa.variants[0].id, quantity: 1, colorChoice: 'Blue' }],
  });
  assert.equal(order.items[0].colorChoice, 'Blue');
  assert.equal(order.items[0].specsLabel, 'Colour: Blue');
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Hybrid 4x4 vs 4x3 leg image resolver and Admin POST/PUT/DELETE product persistence work end-to-end', async () => {
  const sample = {
    imageUrl: '/images/hybrid/espresso-diamond-shelf-cot.jpg',
    hybrid4x4ImageUrl: '/images/hybrid/espresso-diamond-shelf-cot.jpg',
    hybrid4x3ImageUrl: '/images/hybrid/walnut-grid-shelf-cot.jpg',
    galleryImages: ['/images/hybrid/walnut-grid-shelf-cot.jpg'],
  };
  assert.equal(
    resolveHybridLegImageUrl(sample, '4x4 Leg (PH Top)'),
    '/images/hybrid/espresso-diamond-shelf-cot.jpg'
  );
  assert.equal(
    resolveHybridLegImageUrl(sample, '4x3 Leg'),
    '/images/hybrid/walnut-grid-shelf-cot.jpg'
  );

  process.env.VITEST_NO_LISTEN = '1';
  process.env.ADMIN_DEFAULT_PASSWORD = 'AdminTestPassword123';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-crud-'));
  process.env.STORE_PATH = path.join(tmpDir, 'store.json');
  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const addr = server.address() as import('node:net').AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;
    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: '2002dineshmurugan@gmail.com',
        password: 'AdminTestPassword123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

    const createRes = await fetch(`${base}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        name: 'Test Hybrid Shelf Cot',
        collection: 'Hybrid',
        woodSpecies: 'Hybrid Timber',
        imageUrl: '/images/hybrid/walnut-grid-shelf-cot.jpg',
        hybrid4x4ImageUrl: '/images/hybrid/walnut-grid-shelf-cot.jpg',
        hybrid4x3ImageUrl: '/images/hybrid/espresso-diamond-shelf-cot.jpg',
        variants: [
          { sku: 'TN-HYB-TEST-1', sizeLabel: 'King', priceCents: 2100000, stockQuantity: 5 },
        ],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { id: string; hybrid4x3ImageUrl?: string };
    assert.equal(created.hybrid4x3ImageUrl, '/images/hybrid/espresso-diamond-shelf-cot.jpg');

    const editRes = await fetch(`${base}/api/products/${created.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        hybrid4x3ImageUrl: '/images/hybrid/walnut-grid-shelf-cot.jpg',
      }),
    });
    assert.equal(editRes.status, 200);
    const edited = (await editRes.json()) as { hybrid4x3ImageUrl?: string };
    assert.equal(edited.hybrid4x3ImageUrl, '/images/hybrid/walnut-grid-shelf-cot.jpg');

    const delRes = await fetch(`${base}/api/products/${created.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie, 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(delRes.status, 200);
    const afterRes = await fetch(`${base}/api/products`);
    const afterList = (await afterRes.json()) as Array<{ id: string }>;
    assert.ok(!afterList.some((p) => p.id === created.id));

    // Verify Admin Mattress CRUD persists in database/store
    const mAdd = await fetch(`${base}/api/mattresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        name: 'Coir Deluxe — 5"',
        category: 'Coir Mattress',
        thicknessLabel: '5"',
        warrantyYears: 5,
        imageUrl: '/images/mattresses/coir-5.jpg',
        description: 'Natural coir mattress.',
        benefits: ['Firm Support'],
        variants: [
          { size: 'Single', dimensions: '75" × 36"', thicknessCm: 13, priceRupees: 6000, mrpRupees: 7500, sku: 'DWC-COIR-SG' },
          { size: 'King', dimensions: '75" × 72"', thicknessCm: 13, priceRupees: 11000, mrpRupees: 13750, sku: 'DWC-COIR-KG' },
        ],
      }),
    });
    assert.equal(mAdd.status, 201);
    const mCreated = (await mAdd.json()) as { slug: string; category: string };
    assert.equal(mCreated.category, 'Coir Mattress');

    const mEdit = await fetch(`${base}/api/mattresses/${mCreated.slug}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ name: 'Coir Ortho — 5"' }),
    });
    assert.equal(mEdit.status, 200);
    const mUpdated = (await mEdit.json()) as { name: string };
    assert.equal(mUpdated.name, 'Coir Ortho — 5"');

    const mDel = await fetch(`${base}/api/mattresses/${mCreated.slug}`, {
      method: 'DELETE',
      headers: { Cookie: cookie, 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(mDel.status, 200);
    const mAfter = (await (await fetch(`${base}/api/mattresses`)).json()) as Array<{ slug: string }>;
    assert.ok(!mAfter.some((m) => m.slug === mCreated.slug));

    // Verify Admin Sofa colorOptions add/edit/delete persists
    const sofaCreate = await fetch(`${base}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        name: 'Emerald Club Sofa',
        collection: 'Upholstery Sofa',
        woodSpecies: 'Velvet & Hardwood',
        imageUrl: '/images/sofa/WhatsApp%20Image%202026-12-08%20at%204.45.15%20PM.jpeg',
        colorOptions: [
          { name: 'White', hex: '#FFFFFF' },
          { name: 'Blue', hex: '#2563EB' },
          { name: 'Grey', hex: '#64748B' },
          { name: 'Terracotta', hex: '#B45309' },
        ],
        variants: [
          { sku: 'TN-SOF-TST-2S', sizeLabel: 'Double', priceCents: 3200000, stockQuantity: 4 },
        ],
      }),
    });
    assert.equal(sofaCreate.status, 201);
    const createdSofa = (await sofaCreate.json()) as {
      id: string;
      colorOptions?: Array<{ name: string; hex?: string }>;
    };
    assert.equal(createdSofa.colorOptions?.length, 4);

    const sofaEdit = await fetch(`${base}/api/products/${createdSofa.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        colorOptions: [
          { name: 'White', hex: '#FFFFFF' },
          { name: 'Royal Blue', hex: '#1D4ED8' },
        ],
      }),
    });
    assert.equal(sofaEdit.status, 200);
    const editedSofa = (await sofaEdit.json()) as { colorOptions?: Array<{ name: string }> };
    assert.deepEqual(
      editedSofa.colorOptions?.map((c) => c.name),
      ['White', 'Royal Blue']
    );

    const sofaDel = await fetch(`${base}/api/products/${createdSofa.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie, 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(sofaDel.status, 200);

    // Verify Admin Solid Wood platform base images (Plywood Platform vs Full Solid Wood) persist & resolve
    const solidCreate = await fetch(`${base}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        name: 'Royal Teak Box Cot',
        collection: 'Solid',
        woodSpecies: 'Teak Wood & Mahogany Wood',
        imageUrl: '/images/original/cot-plywood.jpg',
        plywoodPlatformImageUrl: '/images/original/cot-plywood.jpg',
        fullSolidWoodImageUrl: '/images/original/cot-fullsolid.jpg',
        variants: [
          {
            sku: 'TN-SOL-PLY-KG',
            sizeLabel: 'King',
            woodChoice: 'Teak Wood',
            priceCents: 2400000,
            stockQuantity: 4,
          },
        ],
      }),
    });
    assert.equal(solidCreate.status, 201);
    const createdSolid = (await solidCreate.json()) as {
      id: string;
      imageUrl: string;
      plywoodPlatformImageUrl?: string;
      fullSolidWoodImageUrl?: string;
    };
    assert.equal(createdSolid.plywoodPlatformImageUrl, '/images/original/cot-plywood.jpg');
    assert.equal(createdSolid.fullSolidWoodImageUrl, '/images/original/cot-fullsolid.jpg');
    assert.equal(
      resolveSolidPlatformImageUrl(createdSolid, 'Plywood Platform'),
      '/images/original/cot-plywood.jpg'
    );
    assert.equal(
      resolveSolidPlatformImageUrl(createdSolid, 'Full Solid Wood'),
      '/images/original/cot-fullsolid.jpg'
    );
    assert.ok(collectProductPhotos(createdSolid).includes('/images/original/cot-fullsolid.jpg'));

    const solidEdit = await fetch(`${base}/api/products/${createdSolid.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        plywoodPlatformImageUrl: '/images/original/cot-plywood-v2.jpg',
        fullSolidWoodImageUrl: '/images/original/cot-fullsolid-v2.jpg',
      }),
    });
    assert.equal(solidEdit.status, 200);
    const editedSolid = (await solidEdit.json()) as {
      imageUrl: string;
      plywoodPlatformImageUrl?: string;
      fullSolidWoodImageUrl?: string;
    };
    assert.equal(
      resolveSolidPlatformImageUrl(editedSolid, 'Plywood Platform'),
      '/images/original/cot-plywood-v2.jpg'
    );
    assert.equal(
      resolveSolidPlatformImageUrl(editedSolid, 'Full Solid Wood'),
      '/images/original/cot-fullsolid-v2.jpg'
    );

    const solidDel = await fetch(`${base}/api/products/${createdSolid.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie, 'X-Requested-With': 'XMLHttpRequest' },
    });
    assert.equal(solidDel.status, 200);

    // Verify Admin Hero Offer Card & Coupon Code management + validation + order discount
    const putOffersRes = await fetch(`${base}/api/offers`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        festiveBadgeText: 'Guild Festive Sale',
        couponCode: 'FESTIVE5K',
        discountPercent: 15,
        heroHeadline: 'Royal Teak Collection',
        heroVideoUrl: '',
        bannerActive: true,
        heroOfferTopLabel: 'FLAT',
        heroOfferPercentText: '25%',
        heroOfferBottomLabel: 'OFF',
        heroOfferExtraPrefix: '+ EXTRA',
        heroOfferExtraAmountText: '₹5,000 OFF',
        heroOfferSubtitle: 'On Solid Teak Cots',
        heroOfferShowCoupon: true,
        coupons: [
          {
            code: 'FESTIVE5K',
            discountType: 'flat',
            discountValue: 5000,
            minOrderRupees: 20000,
            label: 'Flat ₹5,000 off bedroom sets',
            active: true,
          },
          {
            code: 'PAUSED10',
            discountType: 'percent',
            discountValue: 10,
            active: false,
          },
        ],
      }),
    });
    assert.equal(putOffersRes.status, 200);
    const savedOffers = (await putOffersRes.json()) as {
      couponCode: string;
      heroOfferPercentText: string;
      coupons: Array<{ code: string }>;
    };
    assert.equal(savedOffers.couponCode, 'FESTIVE5K');
    assert.equal(savedOffers.heroOfferPercentText, '25%');
    assert.equal(savedOffers.coupons.length, 2);

    const validCouponRes = await fetch(`${base}/api/coupons/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'festive5k', subtotalCents: 2400000 }),
    });
    assert.equal(validCouponRes.status, 200);
    const validCouponData = (await validCouponRes.json()) as {
      discountCents: number;
      coupon: { code: string };
    };
    assert.equal(validCouponData.coupon.code, 'FESTIVE5K');
    assert.equal(validCouponData.discountCents, 500000);

    const pausedCouponRes = await fetch(`${base}/api/coupons/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'PAUSED10', subtotalCents: 2400000 }),
    });
    assert.equal(pausedCouponRes.status, 400);

    const productsAfter = (await (await fetch(`${base}/api/products`)).json()) as Array<{
      id: string;
      collection: string;
      variants: Array<{ id: string; stockQuantity: number; priceCents: number }>;
    }>;
    const sampleCot = productsAfter.find(
      (p) =>
        p.collection === 'Solid' &&
        p.variants.some((v) => v.stockQuantity > 0 && v.priceCents >= 2000000)
    );
    const sampleVar = sampleCot?.variants.find(
      (v) => v.stockQuantity > 0 && v.priceCents >= 2000000
    );
    assert.ok(sampleVar, 'expected at least one in-stock Solid cot variant');
    const couponOrderRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Coupon Test Buyer',
        customerEmail: 'coupon@test.com',
        customerPhone: '+91 98400 11111',
        shippingAddress: '12 Guild Rd',
        postalCode: '642001',
        paymentMethod: 'Cash on Delivery',
        couponCode: 'FESTIVE5K',
        items: [{ variantId: sampleVar.id, quantity: 1 }],
      }),
    });
    assert.equal(couponOrderRes.status, 201);
    const couponOrder = (await couponOrderRes.json()) as {
      id: string;
      couponCode?: string;
      discountCents?: number;
      subtotalCents: number;
      deliveryCents: number;
      totalCents: number;
    };
    assert.equal(couponOrder.couponCode, 'FESTIVE5K');
    assert.equal(couponOrder.discountCents, 500000);
    assert.equal(
      couponOrder.totalCents,
      Math.max(0, couponOrder.subtotalCents - 500000 + couponOrder.deliveryCents)
    );

    // Verify Admin Hybrid 4x4 & 4x3 custom prices persist and resolve everywhere
    const hybCreate = await fetch(`${base}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        name: 'Custom Price Hybrid Cot',
        collection: 'Hybrid',
        woodSpecies: 'Hybrid Timber & 18 mm PH Top',
        imageUrl: '/images/hybrid/walnut-grid-shelf-cot.jpg',
        hybrid4x4PricesCents: { Single: 1650000, King: 2450000 },
        hybrid4x3PricesCents: { Single: 1400000, King: 2250000 },
        variants: [
          { sku: 'TN-HYB-CST-SG', sizeLabel: 'Single', priceCents: 1400000, stockQuantity: 4 },
          { sku: 'TN-HYB-CST-KG', sizeLabel: 'King', priceCents: 2250000, stockQuantity: 4 },
        ],
      }),
    });
    assert.equal(hybCreate.status, 201);
    const hybProd = (await hybCreate.json()) as {
      id: string;
      variants: Array<{ id: string; sizeLabel: 'Single' | 'King'; priceCents: number }>;
      hybrid4x4PricesCents?: Record<string, number>;
      hybrid4x3PricesCents?: Record<string, number>;
    };
    assert.equal(
      computeHybridLegPriceCents('Single', '4x4 Leg (PH Top)', 1300000, hybProd),
      1650000
    );
    assert.equal(computeHybridLegPriceCents('King', '4x3 Leg', 1300000, hybProd), 2250000);
    assert.equal(
      computeHybridLegPriceRangeText(hybProd, '4x4 Leg (PH Top)'),
      '₹16,500 – ₹24,500'
    );

    const hybEdit = await fetch(`${base}/api/products/${hybProd.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        hybrid4x4PricesCents: { Single: 1700000, King: 2500000 },
        hybrid4x3PricesCents: { Single: 1350000, King: 2150000 },
      }),
    });
    assert.equal(hybEdit.status, 200);
    const hybEdited = (await hybEdit.json()) as typeof hybProd;
    assert.equal(
      computeHybridLegPriceRangeText(hybEdited, '4x3 Leg'),
      '₹13,500 – ₹21,500'
    );

    const hybOrderRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Hybrid Custom Buyer',
        customerEmail: 'hyb@test.com',
        customerPhone: '+91 98400 33333',
        shippingAddress: '8 Guild Rd',
        postalCode: '642001',
        paymentMethod: 'Cash on Delivery',
        items: [{ variantId: hybEdited.variants[0].id, quantity: 1, legChoice: '4x4 Leg (PH Top)' }],
      }),
    });
    assert.equal(hybOrderRes.status, 201);
    const hybOrder = (await hybOrderRes.json()) as { subtotalCents: number };
    assert.equal(hybOrder.subtotalCents, 1700000);

    await fetch(`${base}/api/products/${hybProd.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie, 'X-Requested-With': 'XMLHttpRequest' },
    });
  } finally {
    server.close();
    delete process.env.STORE_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Server error handling, cache headers, corrupted store guard, and concurrent stock lock', async () => {
  process.env.VITEST_NO_LISTEN = '1';
  process.env.ADMIN_DEFAULT_PASSWORD = 'AdminTestPassword123';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-cache-err-'));
  const badStorePath = path.join(tmpDir, 'corrupt.json');
  fs.writeFileSync(badStorePath, '{ broken json', 'utf-8');
  assert.throws(() => loadStore(badStorePath), /Failed to read store file/);

  process.env.STORE_PATH = path.join(tmpDir, 'store.json');
  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address() as import('node:net').AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    // 1. API responses carry strict no-store cache headers
    const prodRes = await fetch(`${base}/api/products`);
    assert.equal(prodRes.status, 200);
    assert.match(prodRes.headers.get('cache-control') || '', /no-store/);
    const products = (await prodRes.json()) as Array<{ variants: Array<{ id: string; stockQuantity: number }> }>;
    const targetVar = products[0].variants[0];

    // 2. Malformed JSON returns JSON 400 error instead of HTML error page
    const badJsonRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"bad":',
    });
    assert.equal(badJsonRes.status, 400);
    assert.match(badJsonRes.headers.get('content-type') || '', /application\/json/);
    const badJsonBody = (await badJsonRes.json()) as { error?: string };
    assert.match(badJsonBody.error || '', /Invalid JSON/i);

    // 3. Concurrent inventory adjustments serialize without losing updates
    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: '2002dineshmurugan@gmail.com',
        password: 'AdminTestPassword123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

    const startQty = targetVar.stockQuantity;
    const results = await Promise.all([
      fetch(`${base}/api/inventory/adjust`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ variantId: targetVar.id, delta: 2, reason: 'Concurrent A' }),
      }),
      fetch(`${base}/api/inventory/adjust`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ variantId: targetVar.id, delta: 3, reason: 'Concurrent B' }),
      }),
    ]);
    assert.equal(results[0].status, 200);
    assert.equal(results[1].status, 200);

    const afterProds = (await (await fetch(`${base}/api/products`)).json()) as typeof products;
    const afterVar = afterProds[0].variants.find((v) => v.id === targetVar.id);
    assert.equal(afterVar?.stockQuantity, startQty + 5);
  } finally {
    server.close();
    delete process.env.STORE_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('POST /api/contact validates, persists, and emails enquiries to support@drwellmattress.com via SMTP', async () => {
  const net = await import('node:net');
  process.env.VITEST_NO_LISTEN = '1';
  process.env.ADMIN_DEFAULT_PASSWORD = 'AdminTestPassword123';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-contact-'));
  process.env.STORE_PATH = path.join(tmpDir, 'store.json');

  // Lightweight local SMTP server to verify real nodemailer handshake + payload
  let capturedSmtp = '';
  const smtpServer = net.createServer((socket) => {
    let readingData = false;
    socket.write('220 localhost ESMTP Mock\r\n');
    socket.on('data', (chunk) => {
      const str = chunk.toString('utf8');
      capturedSmtp += str;
      if (readingData) {
        if (str.includes('\r\n.\r\n') || capturedSmtp.endsWith('\r\n.\r\n')) {
          readingData = false;
          socket.write('250 2.0.0 OK queued\r\n');
        }
        return;
      }
      const upper = str.trim().toUpperCase();
      if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
        socket.write('250-localhost Hello\r\n250 SIZE 35882577\r\n');
      } else if (upper.startsWith('MAIL FROM') || upper.startsWith('RCPT TO')) {
        socket.write('250 2.1.0 OK\r\n');
      } else if (upper.startsWith('DATA')) {
        readingData = true;
        socket.write('354 Start mail input; end with <CRLF>.<CRLF>\r\n');
      } else if (upper.startsWith('QUIT')) {
        socket.write('221 Bye\r\n');
        socket.end();
      } else {
        socket.write('250 OK\r\n');
      }
    });
  });

  await new Promise<void>((resolve) => smtpServer.listen(0, '127.0.0.1', () => resolve()));
  const smtpAddr = smtpServer.address() as import('node:net').AddressInfo;
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_PORT = String(smtpAddr.port);
  process.env.SMTP_SECURE = 'false';
  process.env.SMTP_IGNORE_TLS = '1';
  process.env.SMTP_FROM = 'noreply@teakinfurniture.local';

  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address() as import('node:net').AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    // 1. Rejects invalid email
    const badRes = await fetch(`${base}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Arjun',
        email: 'not-an-email',
        message: 'Looking for Queen teak cot',
      }),
    });
    assert.equal(badRes.status, 400);

    // 2. Submits valid enquiry -> reaches support@drwellmattress.com via SMTP & saves to store
    const goodRes = await fetch(`${base}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Karthik Subramanian',
        email: 'karthik@example.com',
        phone: '9840012345',
        message: 'Need a Queen Chettinad teak cot delivered to Surapet.',
      }),
    });
    assert.equal(goodRes.status, 201);
    const body = (await goodRes.json()) as {
      ok: boolean;
      id: string;
      recipient: string;
      emailSent: boolean;
    };
    assert.equal(body.ok, true);
    assert.equal(body.recipient, 'support@drwellmattress.com');
    assert.equal(body.emailSent, true);
    assert.match(body.id, /^ENQ-/);

    assert.match(capturedSmtp, /RCPT TO:<support@drwellmattress\.com>/i);
    assert.match(capturedSmtp, /Reply-To: .*karthik@example\.com/i);
    assert.match(capturedSmtp, /Queen Chettinad teak cot delivered to Surapet/);

    // 3. Stored enquiry appears in admin GET /api/contact/enquiries
    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: '2002dineshmurugan@gmail.com',
        password: 'AdminTestPassword123',
      }),
    });
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
    const listRes = await fetch(`${base}/api/contact/enquiries`, {
      headers: { Cookie: cookie },
    });
    assert.equal(listRes.status, 200);
    const saved = (await listRes.json()) as Array<{ id: string; recipient: string; emailSent: boolean }>;
    assert.equal(saved[0]?.id, body.id);
    assert.equal(saved[0]?.recipient, 'support@drwellmattress.com');
    assert.equal(saved[0]?.emailSent, true);
  } finally {
    server.close();
    smtpServer.close();
    delete process.env.STORE_PATH;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_SECURE;
    delete process.env.SMTP_IGNORE_TLS;
    delete process.env.SMTP_FROM;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Production Razorpay guard enforces signature, amount token, and replay protection on Card/UPI orders', async () => {
  process.env.VITEST_NO_LISTEN = '1';
  const prevKey = process.env.RAZORPAY_KEY_ID;
  const prevSecret = process.env.RAZORPAY_KEY_SECRET;
  const testSecret = 'prod_guard_secret_987654';
  process.env.RAZORPAY_KEY_ID = 'rzp_test_guard123';
  process.env.RAZORPAY_KEY_SECRET = testSecret;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-rzp-'));
  process.env.STORE_PATH = path.join(tmpDir, 'store.json');

  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address() as import('node:net').AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;
    const prods = (await (await fetch(`${base}/api/products`)).json()) as Array<{
      id: string;
      collection: string;
      variants: Array<{ id: string; stockQuantity: number; priceCents: number }>;
    }>;
    const prod = prods.find((p) => p.variants.some((v) => v.stockQuantity >= 2));
    const v = prod!.variants.find((x) => x.stockQuantity >= 2)!;

    const basePayload = {
      customerName: 'Suresh Iyer',
      customerEmail: 'suresh@example.com',
      customerPhone: '+91 98400 77777',
      shippingAddress: '10 Anna Nagar, Chennai',
      postalCode: '600040',
      paymentMethod: 'UPI',
      items: [{ variantId: v.id, quantity: 1 }],
    };

    // 1. Missing Razorpay proof on UPI order must fail (400)
    const missingRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(basePayload),
    });
    assert.equal(missingRes.status, 400);

    // 2. Forged signature fails (400)
    const forgedRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        razorpayPayment: {
          razorpay_order_id: 'order_test_999',
          razorpay_payment_id: 'pay_test_999',
          razorpay_signature: 'deadbeef',
        },
      }),
    });
    assert.equal(forgedRes.status, 400);

    // 3. Authoritative preflight rejects out-of-stock BEFORE calling Razorpay API
    const oosOrderRes = await fetch(`${base}/api/payments/razorpay/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ variantId: v.id, quantity: 9999 }],
      }),
    });
    assert.equal(oosOrderRes.status, 400);
    assert.match(((await oosOrderRes.json()) as { error?: string }).error || '', /Insufficient stock/i);

    // 4. Tampered orderToken (₹1 payment submitted for real bed total) fails (400)
    const rzpOrderId = 'order_live_check_1';
    const rzpPaymentId = 'pay_live_check_1';
    const validSig = crypto
      .createHmac('sha256', testSecret)
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest('hex');
    const tamperedToken = crypto
      .createHmac('sha256', testSecret)
      .update(`${rzpOrderId}:100`)
      .digest('hex');

    const tamperRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        razorpayPayment: {
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: rzpPaymentId,
          razorpay_signature: validSig,
          orderToken: tamperedToken,
        },
      }),
    });
    assert.equal(tamperRes.status, 400);

    // 5. Valid signature & matching total succeeds and marks order Paid
    const storeCopy = loadStore(process.env.STORE_PATH);
    const previewOrder = placeOrderRecord(storeCopy, {
      ...basePayload,
      paymentMethod: 'UPI',
      items: [{ variantId: v.id, quantity: 1 }],
    });
    const validToken = crypto
      .createHmac('sha256', testSecret)
      .update(`${rzpOrderId}:${previewOrder.totalCents}`)
      .digest('hex');

    const okRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        razorpayPayment: {
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: rzpPaymentId,
          razorpay_signature: validSig,
          orderToken: validToken,
        },
      }),
    });
    assert.equal(okRes.status, 201);
    const createdOrder = (await okRes.json()) as {
      isPaid?: boolean;
      balanceCents?: number;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
    };
    assert.equal(createdOrder.isPaid, true);
    assert.equal(createdOrder.balanceCents, 0);
    assert.equal(createdOrder.razorpayOrderId, rzpOrderId);
    assert.equal(createdOrder.razorpayPaymentId, rzpPaymentId);

    // 6. Replaying the same paymentId is rejected (400)
    const replayRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        razorpayPayment: {
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: rzpPaymentId,
          razorpay_signature: validSig,
          orderToken: validToken,
        },
      }),
    });
    assert.equal(replayRes.status, 400);
    assert.match(((await replayRes.json()) as { error?: string }).error || '', /already been applied/i);
  } finally {
    server.close();
    delete process.env.STORE_PATH;
    if (prevKey === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevKey;
    if (prevSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevSecret;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Zero prebuilt coupons ship by default and Hero Offer featured coupon TEST1 validates cleanly', async () => {
  process.env.VITEST_NO_LISTEN = '1';
  process.env.ADMIN_DEFAULT_PASSWORD = 'AdminTestPassword123';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-coupon-test1-'));
  process.env.STORE_PATH = path.join(tmpDir, 'store.json');

  const store = loadStore(process.env.STORE_PATH);
  assert.equal((store.offers?.coupons || []).length, 0);
  assert.equal(store.offers?.couponCode || '', '');

  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address() as import('node:net').AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: '2002dineshmurugan@gmail.com',
        password: 'AdminTestPassword123',
      }),
    });
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

    // Admin sets Hero Offer Card couponCode='TEST1' with '₹6000 OFF' and discountPercent=0
    const saveRes = await fetch(`${base}/api/offers`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        bannerActive: true,
        couponCode: 'TEST1',
        discountPercent: 0,
        heroOfferExtraAmountText: '₹6000 OFF',
        heroOfferSubtitle: 'On Bedroom Sets',
        heroOfferShowCoupon: true,
        coupons: [],
      }),
    });
    assert.equal(saveRes.status, 200);

    const valRes = await fetch(`${base}/api/coupons/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'TEST1', subtotalCents: 5600000 }),
    });
    assert.equal(valRes.status, 200);
    const valBody = (await valRes.json()) as {
      ok: boolean;
      coupon: { code: string; discountType: string; discountValue: number };
      discountCents: number;
    };
    assert.equal(valBody.ok, true);
    assert.equal(valBody.coupon.code, 'TEST1');
    assert.equal(valBody.coupon.discountType, 'flat');
    assert.equal(valBody.discountCents, 600000);
  } finally {
    server.close();
    delete process.env.STORE_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Razorpay webhook verifies signature, recovers captured payments, and stays idempotent', async () => {
  process.env.VITEST_NO_LISTEN = '1';
  process.env.ADMIN_DEFAULT_PASSWORD = 'AdminTestPassword123';
  const prevWhSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const whSecret = 'webhook_secret_unit_777';
  process.env.RAZORPAY_WEBHOOK_SECRET = whSecret;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alder-wh-'));
  process.env.STORE_PATH = path.join(tmpDir, 'store.json');

  const app = createApp();
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address() as import('node:net').AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    const webhookPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_wh_rec_01',
            order_id: 'order_wh_rec_01',
            amount: 2100000,
            method: 'upi',
            email: 'recovered@example.com',
            contact: '+919840055555',
          },
        },
      },
    });

    // 1. Invalid signature rejected
    const badRes = await fetch(`${base}/api/payments/razorpay/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': 'bad_sig',
      },
      body: webhookPayload,
    });
    assert.equal(badRes.status, 400);

    // 2. Valid HMAC signature recovers captured order
    const validSig = crypto.createHmac('sha256', whSecret).update(webhookPayload).digest('hex');
    const okRes = await fetch(`${base}/api/payments/razorpay/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validSig,
      },
      body: webhookPayload,
    });
    assert.equal(okRes.status, 200);

    // 3. Repeat webhook stays idempotent (1 order recorded, not duplicated)
    const repeatRes = await fetch(`${base}/api/payments/razorpay/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': validSig,
      },
      body: webhookPayload,
    });
    assert.equal(repeatRes.status, 200);

    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: '2002dineshmurugan@gmail.com',
        password: 'AdminTestPassword123',
      }),
    });
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
    const orders = (await (
      await fetch(`${base}/api/orders`, { headers: { Cookie: cookie } })
    ).json()) as Array<{ razorpayPaymentId?: string; isPaid?: boolean; totalCents: number }>;
    const recoveredMatches = orders.filter((o) => o.razorpayPaymentId === 'pay_wh_rec_01');
    assert.equal(recoveredMatches.length, 1);
    assert.equal(recoveredMatches[0].isPaid, true);
    assert.equal(recoveredMatches[0].totalCents, 2100000);
  } finally {
    server.close();
    delete process.env.STORE_PATH;
    if (prevWhSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = prevWhSecret;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
