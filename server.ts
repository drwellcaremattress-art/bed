import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  asSafeNumber,
  asSafeString,
  clearAuthCookie,
  extractAuthFromRequest,
  hashPassword,
  requireAdmin,
  requireAuth,
  requireStaffOrAdmin,
  sanitizeUrl,
  setAuthCookie,
  signAuthToken,
  timingSafeCompare,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  adjustVariantStock,
  createMattressRecord,
  createProductRecord,
  createUnifiedOrderRecord,
  DEFAULT_OFFERS,
  deleteMattressRecord,
  deleteOrderRecord,
  deleteProductRecord,
  deleteUserRecord,
  findUserByIdentifier,
  placeOrderRecord,
  sanitizeHybridPricesMap,
  sanitizePublicUser,
  updateMattressRecord,
  updateOrderAdminRecord,
  updateProductImagesRecord,
  updateVariantPricingRecord,
  upsertUserRecord,
} from './server/store.ts';
import {
  applyAtomicStockChangesMongo,
  checkDistributedRateLimit,
  deleteOrderAtomicMongo,
  findOrderByRazorpayRefMongo,
  insertEnquiryAtomicMongo,
  insertOrderAtomicMongo,
  isMongoEnabled,
  loadMattressesAsync,
  loadProductsAsync,
  loadStoreAsync,
  readMediaFromMongo,
  saveMediaInMongo,
  saveStoreAsync,
  upsertOrderAtomicMongo,
  withStoreLock,
} from './server/mongo.ts';
import { getContactRecipient, sendContactEnquiryEmail, sendOrderConfirmationEmail } from './server/mailer.ts';
import { computeCouponDiscountCents, normalizeCouponCode, sanitizeCouponList } from './src/lib/coupons.ts';
import type {
  BedCollection,
  BedSize,
  HybridLegChoice,
  MattressProduct,
  OrderStatus,
  PaymentMethod,
  PlatformChoice,
  SofaColorChoice,
  UserRole,
  WoodChoice,
} from './src/types/inventory.ts';
import { LOCAL_MATTRESS_CATALOG } from './src/lib/mattresses.ts';

const ALLOWED_COLLECTIONS: BedCollection[] = [
  'Hybrid',
  'Solid',
  'Upholstery Cot',
  'Upholstery Sofa',
  'Recliner',
];
const ALLOWED_SIZES: BedSize[] = ['Single', 'Diwan', 'Queen', 'King', 'Super King'];
const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = ['Card', 'UPI', 'Cash on Delivery'];
const ALLOWED_ORDER_STATUSES: OrderStatus[] = [
  'Confirmed',
  'In Joinery',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

async function getMattressCatalog(): Promise<MattressProduct[]> {
  try {
    return await loadMattressesAsync();
  } catch {
    return LOCAL_MATTRESS_CATALOG;
  }
}

function parseMattressVariants(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw.map((v: Record<string, unknown>, idx: number) => {
    const priceRupees = asSafeNumber(v?.priceRupees, 8000, 100, 1000000);
    const mrpRupees = asSafeNumber(v?.mrpRupees, Math.round(priceRupees * 1.25), 100, 1000000);
    return {
      size: asSafeString(v?.size, 40) || (['Single', 'Double', 'Queen', 'King'][idx] ?? 'Queen'),
      dimensions: asSafeString(v?.dimensions, 60) || '78" × 60"',
      thicknessCm: asSafeNumber(v?.thicknessCm, 15, 4, 50),
      priceRupees,
      mrpRupees,
      sku: asSafeString(v?.sku, 60) || `DWC-MAT-${idx + 1}`,
    };
  });
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    express.json({
      limit: '25mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  const uploadsDir = process.env.VERCEL
    ? '/tmp/teak-uploads'
    : path.resolve(process.cwd(), 'public', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const uploadStaticOptions = { maxAge: '365d', immutable: true };
  app.use('/uploads', express.static(uploadsDir, uploadStaticOptions));
  app.use('/api/uploads', express.static(uploadsDir, uploadStaticOptions));

  // Serve persisted uploads stored in MongoDB (works across Vercel serverless restarts)
  app.get(['/uploads/:filename', '/api/uploads/:filename'], async (req, res, next) => {
    try {
      const safeName = path.basename(asSafeString(req.params.filename, 180));
      if (!safeName) return next();
      const media = await readMediaFromMongo(safeName);
      if (!media) return next();
      res.setHeader('Content-Type', media.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(media.buffer);
    } catch {
      next();
    }
  });

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path.startsWith('/api/') && !req.path.startsWith('/api/uploads/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'teak-in-furnitures',
      db: isMongoEnabled() ? 'mongodb' : 'json',
    });
  });

  // ---------------- RAZORPAY PAYMENTS ----------------

  const getRazorpayCreds = () => ({
    keyId: (
      process.env.RAZORPAY_KEY_ID ||
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
      process.env.VITE_RAZORPAY_KEY_ID ||
      ''
    ).trim(),
    keySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  });

  const signRazorpayOrderToken = (keySecret: string, orderId: string, amountCents: number): string =>
    crypto.createHmac('sha256', keySecret).update(`${orderId}:${amountCents}`).digest('hex');

  const sanitizeOrderLineItems = (rawItems: unknown) =>
    (Array.isArray(rawItems) ? rawItems : []).map((i: Record<string, unknown>) => ({
      variantId: asSafeString(i?.variantId, 100),
      quantity: asSafeNumber(i?.quantity, 1, 1, 50),
      ...(i?.woodChoice === 'Teak Wood' || i?.woodChoice === 'Mahogany Wood'
        ? { woodChoice: i.woodChoice as WoodChoice }
        : {}),
      ...(i?.platformChoice === 'Plywood Platform' || i?.platformChoice === 'Full Solid Wood'
        ? { platformChoice: i.platformChoice as PlatformChoice }
        : {}),
      ...(i?.legChoice === '4x4 Leg (PH Top)' || i?.legChoice === '4x3 Leg'
        ? { legChoice: i.legChoice as HybridLegChoice }
        : {}),
      ...(typeof i?.colorChoice === 'string' && i.colorChoice.trim()
        ? { colorChoice: asSafeString(i.colorChoice, 60) as SofaColorChoice }
        : {}),
    }));

  const buildCustomMattressItems = async (rawMattressItems: unknown[]) => {
    const customItems: NonNullable<Parameters<typeof placeOrderRecord>[1]['customItems']> = [];
    if (rawMattressItems.length === 0) return customItems;
    const catalog = await getMattressCatalog();
    for (const mReq of rawMattressItems as Array<Record<string, unknown>>) {
      const slug = asSafeString(mReq?.slug, 80);
      const variantSku = asSafeString(mReq?.variantSku, 80);
      const sizeLabel = asSafeString(mReq?.sizeLabel, 60);
      const qty = asSafeNumber(mReq?.quantity, 1, 1, 20);
      const mattress = catalog.find((m) => m.slug === slug);
      if (!mattress) {
        throw new Error(`Suggested mattress "${slug}" was not found in Dr. Well Care catalog.`);
      }
      const variant =
        mattress.variants.find((v) => v.sku === variantSku) ||
        mattress.variants.find((v) => v.size.toLowerCase() === sizeLabel.toLowerCase()) ||
        mattress.variants[0];
      if (!variant) {
        throw new Error(`No matching variant available for ${mattress.name}.`);
      }
      customItems.push({
        productId: `dwc-${mattress.slug}`,
        variantId: `dwc-${mattress.slug}-${variant.sku}`,
        name: `${mattress.name} Mattress`,
        sizeLabel: variant.size,
        sku: variant.sku,
        quantity: qty,
        unitPriceCents: Math.round(variant.priceRupees * 100),
        specsLabel: `${variant.dimensions} · ${variant.thicknessCm} cm`,
        ...(mattress.imageUrl ? { imageUrl: mattress.imageUrl } : {}),
      });
    }
    return customItems;
  };

  app.get('/api/payments/razorpay/config', (_req, res) => {
    const { keyId, keySecret } = getRazorpayCreds();
    res.json({
      configured: Boolean(keyId),
      keyId: keyId || undefined,
      serverOrdersEnabled: Boolean(keyId && keySecret),
    });
  });

  app.post('/api/payments/razorpay/order', async (req, res) => {
    try {
      const { keyId, keySecret } = getRazorpayCreds();
      if (!keyId || !keySecret) {
        res.status(503).json({ error: 'Razorpay live server credentials are not configured.' });
        return;
      }

      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const rawMattressItems = Array.isArray(req.body?.mattressItems) ? req.body.mattressItems : [];
      const couponCode = asSafeString(req.body?.couponCode, 40).toUpperCase();

      let amountCents: number;
      if (rawItems.length > 0 || rawMattressItems.length > 0) {
        // Compute authoritative order total & check stock BEFORE opening Razorpay Checkout
        const [store, customItems] = await Promise.all([
          loadStoreAsync(),
          buildCustomMattressItems(rawMattressItems),
        ]);
        const dryRunStore = {
          products: structuredClone(store.products),
          orders: [],
          movements: [],
          offers: structuredClone(store.offers),
        };
        const preview = placeOrderRecord(dryRunStore, {
          customerName: 'Checkout Preview',
          customerEmail: asSafeString(req.body?.customerEmail, 160) || 'preview@local',
          customerPhone: '0000000000',
          shippingAddress: 'Preview',
          postalCode: '600001',
          paymentMethod: 'Card',
          ...(couponCode ? { couponCode } : {}),
          items: sanitizeOrderLineItems(rawItems),
          ...(customItems.length > 0 ? { customItems } : {}),
        });
        amountCents = preview.totalCents;
      } else {
        amountCents = Math.round(asSafeNumber(req.body?.amountCents, 0, 100, 1000000000));
      }

      if (amountCents < 100) {
        res.status(400).json({ error: 'Invalid payment amount (minimum ₹1).' });
        return;
      }

      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountCents,
          currency: 'INR',
          receipt: `tif-${Date.now().toString(36)}`,
          notes: {
            source: 'teak-in-furnitures',
            ...(couponCode ? { couponCode } : {}),
          },
        }),
        signal: AbortSignal.timeout(10000),
      });
      const rzpData = (await rzpRes.json().catch(() => ({}))) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };
      if (!rzpRes.ok || !rzpData.id) {
        throw new Error(rzpData.error?.description || `Failed to initialize Razorpay order (${rzpRes.status}).`);
      }
      const finalAmount = rzpData.amount ?? amountCents;
      const orderToken = signRazorpayOrderToken(keySecret, rzpData.id, finalAmount);
      res.status(201).json({
        orderId: rzpData.id,
        amount: finalAmount,
        currency: rzpData.currency ?? 'INR',
        keyId,
        orderToken,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create Razorpay order.' });
    }
  });

  app.post('/api/payments/razorpay/verify', (req, res) => {
    const { keySecret } = getRazorpayCreds();
    if (!keySecret) {
      res.status(503).json({ error: 'Razorpay secret not configured.' });
      return;
    }
    const orderId = asSafeString(req.body?.razorpay_order_id, 120);
    const paymentId = asSafeString(req.body?.razorpay_payment_id, 120);
    const signature = asSafeString(req.body?.razorpay_signature, 200);
    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ error: 'Missing Razorpay signature fields.' });
      return;
    }
    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    if (!timingSafeCompare(expected, signature)) {
      res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
      return;
    }
    res.json({ verified: true, paymentId, orderId });
  });

  // Server-to-server Razorpay Webhook to recover/reconcile payments if browser drops mid-checkout
  app.post('/api/payments/razorpay/webhook', async (req, res) => {
    try {
      const { keySecret } = getRazorpayCreds();
      const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || keySecret).trim();
      if (!webhookSecret) {
        res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
        return;
      }
      const sig = asSafeString(req.headers['x-razorpay-signature'], 200);
      const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
      if (!sig || !rawBody) {
        res.status(400).json({ error: 'Missing webhook signature or payload.' });
        return;
      }
      const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
      if (!timingSafeCompare(expected, sig)) {
        res.status(400).json({ error: 'Invalid webhook signature.' });
        return;
      }

      const event = asSafeString(req.body?.event, 60);
      const paymentEntity = req.body?.payload?.payment?.entity as Record<string, unknown> | undefined;
      if ((event === 'payment.captured' || event === 'order.paid') && paymentEntity) {
        const payId = asSafeString(paymentEntity.id, 120);
        const ordId = asSafeString(paymentEntity.order_id, 120);
        const amountCents = Math.max(0, Math.round(Number(paymentEntity.amount) || 0));
        const payMethod: PaymentMethod =
          asSafeString(paymentEntity.method, 20) === 'upi' ? 'UPI' : 'Card';

        await withStoreLock(async () => {
          const existing = isMongoEnabled()
            ? await findOrderByRazorpayRefMongo(payId, ordId)
            : (await loadStoreAsync()).orders.find(
                (o) =>
                  (payId && o.razorpayPaymentId === payId) ||
                  (ordId && o.razorpayOrderId === ordId)
              ) || null;

          if (existing) {
            if (!existing.isPaid) {
              existing.isPaid = true;
              existing.advanceCents = existing.totalCents;
              existing.balanceCents = 0;
              if (payId) existing.razorpayPaymentId = payId;
              if (ordId) existing.razorpayOrderId = ordId;
              if (isMongoEnabled()) {
                await upsertOrderAtomicMongo(existing);
              } else {
                const store = await loadStoreAsync();
                const idx = store.orders.findIndex((o) => o.id === existing.id);
                if (idx >= 0) store.orders[idx] = existing;
                await saveStoreAsync(store, ['orders']);
              }
            }
            return;
          }

          if (payId) {
            const recoveredOrder = {
              id: `ord-${crypto.randomUUID().slice(0, 8)}`,
              orderNumber: `AM-REC-${Date.now().toString(36).slice(-4).toUpperCase()}`,
              customerName: asSafeString(paymentEntity.email, 120).split('@')[0] || 'Razorpay Customer',
              customerEmail: asSafeString(paymentEntity.email, 160) || getContactRecipient(),
              customerPhone: asSafeString(paymentEntity.contact, 40) || 'Pending',
              shippingAddress: 'Captured via Razorpay Webhook — verify address with customer',
              postalCode: '000000',
              paymentMethod: payMethod,
              status: 'Confirmed' as OrderStatus,
              subtotalCents: amountCents,
              deliveryCents: 0,
              isPaid: true,
              advanceCents: amountCents,
              balanceCents: 0,
              razorpayOrderId: ordId || undefined,
              razorpayPaymentId: payId,
              totalCents: amountCents,
              notes: `Auto-recovered from Razorpay ${event} webhook (${payId})`,
              createdAt: new Date().toISOString(),
              items: [],
            };
            if (isMongoEnabled()) {
              await insertOrderAtomicMongo(recoveredOrder);
            } else {
              const store = await loadStoreAsync();
              store.orders.unshift(recoveredOrder);
              await saveStoreAsync(store, ['orders']);
            }
          }
        });
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Webhook handling failed.' });
    }
  });

  // ---------------- ADMIN AUTH ----------------

  async function ensurePrimaryAdmin(): Promise<void> {
    await withStoreLock(async () => {
      const store = await loadStoreAsync();
      const hasPrimary = (store.users || []).some(
        (u) => u.email.toLowerCase() === '2002dineshmurugan@gmail.com' && u.role === 'admin'
      );
      if (!hasPrimary) {
        const initialPass = process.env.ADMIN_DEFAULT_PASSWORD?.trim() || 'Admin@2026';
        const passwordHash = await hashPassword(initialPass);
        upsertUserRecord(store, {
          name: 'Dinesh Murugan',
          email: '2002dineshmurugan@gmail.com',
          username: '2002dineshmurugan@gmail.com',
          phone: '+91 94430 00011',
          role: 'admin',
          passwordHash,
        });
        await saveStoreAsync(store, ['users']);
      }
    });
  }

  app.get('/api/auth/me', (req, res) => {
    const { payload } = extractAuthFromRequest(req);
    res.json({ authenticated: Boolean(payload?.role === 'admin') });
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const ip = req.ip || 'unknown';
      if (!(await checkDistributedRateLimit(`auth:${ip}`))) {
        res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
        return;
      }

      await ensurePrimaryAdmin();
      const identifier = asSafeString(req.body?.identifier || req.body?.email, 160);
      const password = asSafeString(req.body?.password, 200);
      if (!identifier || !password) {
        res.status(400).json({ error: 'Admin email/username and password are required.' });
        return;
      }

      const store = await loadStoreAsync();
      const adminUser = findUserByIdentifier(store, identifier);
      if (
        !adminUser ||
        adminUser.role !== 'admin' ||
        !adminUser.isActive ||
        !(await verifyPassword(password, adminUser.passwordHash))
      ) {
        res.status(401).json({ error: 'Invalid admin username/email or password.' });
        return;
      }

      const token = signAuthToken({
        sub: adminUser.id,
        role: 'admin',
        email: adminUser.email,
        name: adminUser.name,
      });
      setAuthCookie(res, token);
      res.json({ authenticated: true, user: sanitizePublicUser(adminUser) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearAuthCookie(res);
    res.json({ ok: true });
  });

  // ---------------- PRODUCTS ----------------

  app.get('/api/products', async (_req, res) => {
    try {
      const products = await loadProductsAsync();
      res.json(products);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load products.' });
    }
  });

  app.get('/api/mattresses', async (_req, res) => {
    try {
      const items = await getMattressCatalog();
      res.json(items);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load mattresses.' });
    }
  });

  app.post('/api/mattresses', requireAdmin, async (req, res) => {
    try {
      const name = asSafeString(req.body?.name, 140);
      const category = asSafeString(req.body?.category, 80);
      const imageUrl = sanitizeUrl(req.body?.imageUrl);
      const variants = parseMattressVariants(req.body?.variants);
      if (!name || !category || !imageUrl || variants.length === 0) {
        res.status(400).json({ error: 'Name, category, image, and size prices are required.' });
        return;
      }
      const created = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const item = createMattressRecord(store, {
          slug: asSafeString(req.body?.slug, 100),
          name,
          category,
          description: asSafeString(req.body?.description, 800) || `${category} by Dr Well Care.`,
          benefits: Array.isArray(req.body?.benefits)
            ? req.body.benefits.map((b: unknown) => asSafeString(b, 80)).filter(Boolean)
            : [],
          imageUrl,
          thicknessLabel: asSafeString(req.body?.thicknessLabel, 24) || '6"',
          warrantyYears: asSafeNumber(req.body?.warrantyYears, 5, 1, 25),
          ratingAvg: 4.8,
          ratingCount: 420,
          variants,
        });
        await saveStoreAsync(store, ['mattresses']);
        return item;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create mattress.' });
    }
  });

  app.put('/api/mattresses/:slug', requireAdmin, async (req, res) => {
    try {
      const updated = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const imageUrl = sanitizeUrl(req.body?.imageUrl);
        const variants = parseMattressVariants(req.body?.variants);
        const item = updateMattressRecord(store, asSafeString(req.params.slug, 100), {
          ...(req.body?.name ? { name: asSafeString(req.body.name, 140) } : {}),
          ...(req.body?.category ? { category: asSafeString(req.body.category, 80) } : {}),
          ...(typeof req.body?.description === 'string'
            ? { description: asSafeString(req.body.description, 800) }
            : {}),
          ...(imageUrl ? { imageUrl } : {}),
          ...(req.body?.thicknessLabel
            ? { thicknessLabel: asSafeString(req.body.thicknessLabel, 24) }
            : {}),
          ...(typeof req.body?.warrantyYears === 'number'
            ? { warrantyYears: asSafeNumber(req.body.warrantyYears, 5, 1, 25) }
            : {}),
          ...(Array.isArray(req.body?.benefits)
            ? { benefits: req.body.benefits.map((b: unknown) => asSafeString(b, 80)).filter(Boolean) }
            : {}),
          ...(variants.length > 0 ? { variants } : {}),
        });
        await saveStoreAsync(store, ['mattresses']);
        return item;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update mattress.' });
    }
  });

  app.delete('/api/mattresses/:slug', requireAdmin, async (req, res) => {
    try {
      const deleted = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const ok = deleteMattressRecord(store, asSafeString(req.params.slug, 100));
        if (ok) await saveStoreAsync(store, ['mattresses']);
        return ok;
      });
      if (!deleted) {
        res.status(404).json({ error: 'Mattress not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to delete mattress.' });
    }
  });

  app.post('/api/admin/upload', requireAdmin, async (req, res) => {
    try {
      const mimeType = asSafeString(req.body?.mimeType, 80).toLowerCase();
      const rawName = asSafeString(req.body?.filename, 140);
      const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64.trim() : '';
      const extMap: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'video/mp4': '.mp4',
        'video/webm': '.webm',
        'video/quicktime': '.mov',
      };
      const extFromName = path.extname(rawName).toLowerCase();
      const allowedExts = ['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.webm', '.mov'];
      const ext = extMap[mimeType] || (allowedExts.includes(extFromName) ? extFromName : '');
      if (!ext || !dataBase64) {
        res.status(400).json({ error: 'Only JPG, PNG, WebP images or MP4/WebM/MOV videos are allowed.' });
        return;
      }
      const buffer = Buffer.from(dataBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 20 * 1024 * 1024) {
        res.status(400).json({ error: 'File must be non-empty and under 20 MB.' });
        return;
      }

      const contentTypeMap: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
        '.mov': 'video/quicktime',
      };
      const resolvedMime = contentTypeMap[ext] || mimeType || 'application/octet-stream';
      const safeName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;

      if (isMongoEnabled() && buffer.length <= 12 * 1024 * 1024) {
        await saveMediaInMongo(safeName, resolvedMime, buffer);
        res.status(201).json({ url: `/api/uploads/${safeName}` });
        return;
      }

      // Fallback when running without MongoDB on Vercel serverless
      const isImageExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
      if (process.env.VERCEL && isImageExt && buffer.length <= 600 * 1024) {
        res.status(201).json({ url: `data:${resolvedMime};base64,${buffer.toString('base64')}` });
        return;
      }

      fs.writeFileSync(path.join(uploadsDir, safeName), buffer);
      res.status(201).json({ url: process.env.VERCEL ? `/api/uploads/${safeName}` : `/uploads/${safeName}` });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
    }
  });

  app.post('/api/products', requireAdmin, async (req, res) => {
    try {
      const name = asSafeString(req.body?.name, 140);
      const collection = asSafeString(req.body?.collection, 40) as BedCollection;
      const woodSpecies = asSafeString(req.body?.woodSpecies, 100);
      const timberOrigin = asSafeString(req.body?.timberOrigin, 140);
      const joineryMethod = asSafeString(req.body?.joineryMethod, 140);
      const finishType = asSafeString(req.body?.finishType, 140);
      const leadTimeDays = asSafeNumber(req.body?.leadTimeDays, 8, 1, 90);
      const description = asSafeString(req.body?.description, 1000);
      const sanitizeUrlList = (raw: unknown): string[] | undefined =>
        Array.isArray(raw) ? raw.map((u) => sanitizeUrl(u)).filter(Boolean) : undefined;
      const parseVariants = (raw: unknown) =>
        Array.isArray(raw)
          ? raw.map((v: Record<string, unknown>) => ({
              ...(typeof v?.id === 'string' && v.id.trim() ? { id: asSafeString(v.id, 60) } : {}),
              sku: asSafeString(v?.sku, 60) || 'TN-COT-01',
              sizeLabel: ALLOWED_SIZES.includes(v?.sizeLabel as BedSize)
                ? (v.sizeLabel as BedSize)
                : 'Queen',
              ...(v?.woodChoice === 'Teak Wood' || v?.woodChoice === 'Mahogany Wood'
                ? { woodChoice: v.woodChoice as 'Teak Wood' | 'Mahogany Wood' }
                : {}),
              ...(sanitizeUrl(v?.imageUrl) ? { imageUrl: sanitizeUrl(v?.imageUrl) } : {}),
              dimensionsIn: asSafeString(v?.dimensionsIn, 80) || '60" W × 75" L × 40" H',
              ...(typeof v?.suggestedMattressDim === 'string' && v.suggestedMattressDim.trim()
                ? { suggestedMattressDim: asSafeString(v.suggestedMattressDim, 60) }
                : {}),
              weightLbs: asSafeNumber(v?.weightLbs, 180, 20, 1000),
              priceCents: asSafeNumber(v?.priceCents, 4000000, 1000, 100000000),
              stockQuantity: asSafeNumber(v?.stockQuantity, 0, 0, 10000),
              reorderThreshold: asSafeNumber(v?.reorderThreshold, 3, 0, 500),
            }))
          : [];

      const teakImageUrl = sanitizeUrl(req.body?.teakImageUrl);
      const mahoganyImageUrl = sanitizeUrl(req.body?.mahoganyImageUrl ?? req.body?.magakaniImageUrl);
      const imageUrl = sanitizeUrl(req.body?.imageUrl) || teakImageUrl || mahoganyImageUrl;
      const teakGalleryImages = sanitizeUrlList(req.body?.teakGalleryImages);
      const mahoganyGalleryImages = sanitizeUrlList(req.body?.mahoganyGalleryImages ?? req.body?.magakaniGalleryImages);
      const parseColorOptions = (raw: unknown) =>
        Array.isArray(raw)
          ? raw
              .map((c: Record<string, unknown>) => {
                const name = asSafeString(c?.name, 60);
                const hexRaw = asSafeString(c?.hex, 16);
                const imageUrl = sanitizeUrl(c?.imageUrl);
                if (!name) return null;
                return {
                  name,
                  ...(/^#[0-9a-fA-F]{3,8}$/.test(hexRaw) ? { hex: hexRaw } : {}),
                  ...(imageUrl ? { imageUrl } : {}),
                };
              })
              .filter((c): c is { name: string; hex?: string; imageUrl?: string } => c !== null)
          : undefined;
      const colorOptions = parseColorOptions(req.body?.colorOptions);
      const galleryImages = sanitizeUrlList(req.body?.galleryImages);
      const hybrid4x4ImageUrl = sanitizeUrl(req.body?.hybrid4x4ImageUrl);
      const hybrid4x3ImageUrl = sanitizeUrl(req.body?.hybrid4x3ImageUrl);
      const hybrid4x4PricesCents = sanitizeHybridPricesMap(req.body?.hybrid4x4PricesCents);
      const hybrid4x3PricesCents = sanitizeHybridPricesMap(req.body?.hybrid4x3PricesCents);
      const plywoodPlatformImageUrl = sanitizeUrl(req.body?.plywoodPlatformImageUrl);
      const fullSolidWoodImageUrl = sanitizeUrl(req.body?.fullSolidWoodImageUrl);
      const teakVideoUrl = sanitizeUrl(req.body?.teakVideoUrl);
      const mahoganyVideoUrl = sanitizeUrl(req.body?.mahoganyVideoUrl ?? req.body?.magakaniVideoUrl);
      const videoUrl = sanitizeUrl(req.body?.videoUrl);
      const variants = parseVariants(req.body?.variants);

      if (!name || !woodSpecies || !imageUrl || variants.length === 0) {
        res.status(400).json({ error: 'Name, wood image, and at least one size variant are required.' });
        return;
      }

      const safeCollection = ALLOWED_COLLECTIONS.includes(collection) ? collection : 'Hybrid';
      const created = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const item = createProductRecord(store, {
          name,
          collection: safeCollection,
          woodSpecies,
          timberOrigin: timberOrigin || 'Tamil Nadu Timber Guild',
          joineryMethod: joineryMethod || 'Wedged mortise & tenon',
          finishType: finishType || 'Cold-pressed linseed & beeswax',
          leadTimeDays,
          description: description || `Solid ${woodSpecies} cot frame.`,
          imageUrl,
          ...(teakImageUrl ? { teakImageUrl } : {}),
          ...(teakGalleryImages?.length ? { teakGalleryImages } : {}),
          ...(teakVideoUrl ? { teakVideoUrl } : {}),
          ...(typeof req.body?.teakFullWoodExtraCents === 'number'
            ? { teakFullWoodExtraCents: asSafeNumber(req.body.teakFullWoodExtraCents, 1200000, 0, 50000000) }
            : {}),
          ...(mahoganyImageUrl ? { mahoganyImageUrl } : {}),
          ...(mahoganyGalleryImages?.length ? { mahoganyGalleryImages } : {}),
          ...(mahoganyVideoUrl ? { mahoganyVideoUrl } : {}),
          ...(typeof req.body?.mahoganyFullWoodExtraCents === 'number'
            ? { mahoganyFullWoodExtraCents: asSafeNumber(req.body.mahoganyFullWoodExtraCents, 1000000, 0, 50000000) }
            : {}),
          ...(hybrid4x4ImageUrl ? { hybrid4x4ImageUrl } : {}),
          ...(hybrid4x3ImageUrl ? { hybrid4x3ImageUrl } : {}),
          ...(hybrid4x4PricesCents ? { hybrid4x4PricesCents } : {}),
          ...(hybrid4x3PricesCents ? { hybrid4x3PricesCents } : {}),
          ...(plywoodPlatformImageUrl ? { plywoodPlatformImageUrl } : {}),
          ...(fullSolidWoodImageUrl ? { fullSolidWoodImageUrl } : {}),
          ...(colorOptions ? { colorOptions } : {}),
          ...(galleryImages?.length ? { galleryImages } : {}),
          ...(videoUrl ? { videoUrl } : {}),
          ...(Array.isArray(req.body?.suggestedMattressSlugs)
            ? {
                suggestedMattressSlugs: req.body.suggestedMattressSlugs
                  .map((s: unknown) => asSafeString(s, 80))
                  .filter(Boolean),
              }
            : {}),
          specs: req.body?.specs,
          variants,
        });
        await saveStoreAsync(store, ['products']);
        return item;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create bed.' });
    }
  });

  app.put('/api/products/:id', requireAdmin, async (req, res) => {
    try {
      const updated = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const sanitizeUrlList = (raw: unknown): string[] | undefined =>
          Array.isArray(raw) ? raw.map((u) => sanitizeUrl(u)).filter(Boolean) : undefined;
        const collection = asSafeString(req.body?.collection, 40) as BedCollection;
        const teakImageUrl = sanitizeUrl(req.body?.teakImageUrl);
        const mahoganyImageUrl = sanitizeUrl(req.body?.mahoganyImageUrl ?? req.body?.magakaniImageUrl);
        const imageUrl = sanitizeUrl(req.body?.imageUrl) || teakImageUrl || mahoganyImageUrl;
        const rawVariants = Array.isArray(req.body?.variants)
          ? req.body.variants.map((v: Record<string, unknown>) => ({
              ...(typeof v?.id === 'string' && v.id.trim() ? { id: asSafeString(v.id, 60) } : {}),
              sku: asSafeString(v?.sku, 60) || 'TN-COT-01',
              sizeLabel: ALLOWED_SIZES.includes(v?.sizeLabel as BedSize)
                ? (v.sizeLabel as BedSize)
                : 'Queen',
              ...(v?.woodChoice === 'Teak Wood' || v?.woodChoice === 'Mahogany Wood'
                ? { woodChoice: v.woodChoice as 'Teak Wood' | 'Mahogany Wood' }
                : {}),
              ...(sanitizeUrl(v?.imageUrl) ? { imageUrl: sanitizeUrl(v?.imageUrl) } : {}),
              dimensionsIn: asSafeString(v?.dimensionsIn, 80) || '60" W × 75" L × 40" H',
              ...(typeof v?.suggestedMattressDim === 'string' && v.suggestedMattressDim.trim()
                ? { suggestedMattressDim: asSafeString(v.suggestedMattressDim, 60) }
                : {}),
              weightLbs: asSafeNumber(v?.weightLbs, 180, 20, 1000),
              priceCents: asSafeNumber(v?.priceCents, 4000000, 1000, 100000000),
              stockQuantity: asSafeNumber(v?.stockQuantity, 0, 0, 10000),
              reorderThreshold: asSafeNumber(v?.reorderThreshold, 3, 0, 500),
            }))
          : undefined;
        const item = updateProductImagesRecord(store, asSafeString(req.params.id, 100), {
          ...(req.body?.name ? { name: asSafeString(req.body.name, 140) } : {}),
          ...(ALLOWED_COLLECTIONS.includes(collection) ? { collection } : {}),
          ...(req.body?.woodSpecies ? { woodSpecies: asSafeString(req.body.woodSpecies, 100) } : {}),
          ...(req.body?.timberOrigin ? { timberOrigin: asSafeString(req.body.timberOrigin, 140) } : {}),
          ...(req.body?.joineryMethod ? { joineryMethod: asSafeString(req.body.joineryMethod, 140) } : {}),
          ...(req.body?.finishType ? { finishType: asSafeString(req.body.finishType, 140) } : {}),
          ...(typeof req.body?.leadTimeDays === 'number'
            ? { leadTimeDays: asSafeNumber(req.body.leadTimeDays, 8, 1, 90) }
            : {}),
          ...(req.body?.description ? { description: asSafeString(req.body.description, 1000) } : {}),
          ...(req.body?.specs ? { specs: req.body.specs } : {}),
          ...(imageUrl ? { imageUrl } : {}),
          ...(typeof req.body?.teakImageUrl === 'string' ? { teakImageUrl } : {}),
          ...(Array.isArray(req.body?.teakGalleryImages)
            ? { teakGalleryImages: sanitizeUrlList(req.body.teakGalleryImages) }
            : {}),
          ...(typeof req.body?.teakVideoUrl === 'string'
            ? { teakVideoUrl: sanitizeUrl(req.body.teakVideoUrl) }
            : {}),
          ...(typeof req.body?.teakFullWoodExtraCents === 'number'
            ? { teakFullWoodExtraCents: asSafeNumber(req.body.teakFullWoodExtraCents, 1200000, 0, 50000000) }
            : {}),
          ...(typeof req.body?.mahoganyImageUrl === 'string' ? { mahoganyImageUrl } : {}),
          ...(Array.isArray(req.body?.mahoganyGalleryImages)
            ? { mahoganyGalleryImages: sanitizeUrlList(req.body.mahoganyGalleryImages) }
            : {}),
          ...(typeof req.body?.mahoganyVideoUrl === 'string'
            ? { mahoganyVideoUrl: sanitizeUrl(req.body.mahoganyVideoUrl) }
            : {}),
          ...(typeof req.body?.mahoganyFullWoodExtraCents === 'number'
            ? { mahoganyFullWoodExtraCents: asSafeNumber(req.body.mahoganyFullWoodExtraCents, 1000000, 0, 50000000) }
            : {}),
          ...(Array.isArray(req.body?.galleryImages)
            ? { galleryImages: sanitizeUrlList(req.body.galleryImages) }
            : {}),
          ...(typeof req.body?.hybrid4x4ImageUrl === 'string'
            ? { hybrid4x4ImageUrl: sanitizeUrl(req.body.hybrid4x4ImageUrl) }
            : {}),
          ...(typeof req.body?.hybrid4x3ImageUrl === 'string'
            ? { hybrid4x3ImageUrl: sanitizeUrl(req.body.hybrid4x3ImageUrl) }
            : {}),
          ...(sanitizeHybridPricesMap(req.body?.hybrid4x4PricesCents)
            ? { hybrid4x4PricesCents: sanitizeHybridPricesMap(req.body.hybrid4x4PricesCents) }
            : {}),
          ...(sanitizeHybridPricesMap(req.body?.hybrid4x3PricesCents)
            ? { hybrid4x3PricesCents: sanitizeHybridPricesMap(req.body.hybrid4x3PricesCents) }
            : {}),
          ...(typeof req.body?.plywoodPlatformImageUrl === 'string'
            ? { plywoodPlatformImageUrl: sanitizeUrl(req.body.plywoodPlatformImageUrl) }
            : {}),
          ...(typeof req.body?.fullSolidWoodImageUrl === 'string'
            ? { fullSolidWoodImageUrl: sanitizeUrl(req.body.fullSolidWoodImageUrl) }
            : {}),
          ...(Array.isArray(req.body?.colorOptions)
            ? {
                colorOptions: req.body.colorOptions
                  .map((c: Record<string, unknown>) => {
                    const cname = asSafeString(c?.name, 60);
                    const hexRaw = asSafeString(c?.hex, 16);
                    const img = sanitizeUrl(c?.imageUrl);
                    if (!cname) return null;
                    return {
                      name: cname,
                      ...(/^#[0-9a-fA-F]{3,8}$/.test(hexRaw) ? { hex: hexRaw } : {}),
                      ...(img ? { imageUrl: img } : {}),
                    };
                  })
                  .filter(Boolean),
              }
            : {}),
          ...(typeof req.body?.videoUrl === 'string'
            ? { videoUrl: sanitizeUrl(req.body.videoUrl) }
            : {}),
          ...(Array.isArray(req.body?.suggestedMattressSlugs)
            ? {
                suggestedMattressSlugs: req.body.suggestedMattressSlugs
                  .map((s: unknown) => asSafeString(s, 80))
                  .filter(Boolean),
              }
            : {}),
          ...(rawVariants && rawVariants.length > 0 ? { variants: rawVariants } : {}),
        });
        await saveStoreAsync(store, ['products']);
        return item;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update product.' });
    }
  });

  app.delete('/api/products/:id', requireAdmin, async (req, res) => {
    try {
      const deleted = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const ok = deleteProductRecord(store, asSafeString(req.params.id, 100));
        if (ok) await saveStoreAsync(store, ['products']);
        return ok;
      });
      if (!deleted) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to delete product.' });
    }
  });

  // ---------------- INVENTORY & VARIANTS ----------------

  app.get('/api/inventory/movements', requireAdmin, async (_req, res) => {
    try {
      const store = await loadStoreAsync();
      res.json(store.movements.slice(0, 100));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load movements.' });
    }
  });

  app.post('/api/inventory/adjust', requireAdmin, async (req, res) => {
    try {
      const variantId = asSafeString(req.body?.variantId, 100);
      if (!variantId) {
        res.status(400).json({ error: 'variantId is required.' });
        return;
      }
      const movement = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const item = adjustVariantStock(store, {
          variantId,
          delta: typeof req.body?.delta === 'number' ? req.body.delta : undefined,
          exactQuantity: typeof req.body?.exactQuantity === 'number' ? req.body.exactQuantity : undefined,
          reason: asSafeString(req.body?.reason, 160),
          referenceId: asSafeString(req.body?.referenceId, 80),
        });
        if (isMongoEnabled()) {
          const prod = store.products.find((p) => p.variants.some((v) => v.id === variantId));
          if (prod && item.delta !== 0) {
            await applyAtomicStockChangesMongo(
              [{ productId: prod.id, variantId, delta: item.delta }],
              [item]
            );
          }
        } else {
          await saveStoreAsync(store, ['products', 'movements']);
        }
        return item;
      });
      res.json(movement);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Stock adjustment failed.' });
    }
  });

  app.patch('/api/variants/:id', requireAdmin, async (req, res) => {
    try {
      const variantId = asSafeString(req.params.id, 100);
      const priceCents = asSafeNumber(req.body?.priceCents, 0, 100, 100000000);
      const reorderThreshold = asSafeNumber(req.body?.reorderThreshold, 3, 0, 500);
      await withStoreLock(async () => {
        const store = await loadStoreAsync();
        updateVariantPricingRecord(store, variantId, priceCents, reorderThreshold);
        await saveStoreAsync(store, ['products']);
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update variant.' });
    }
  });

  // ---------------- ORDERS ----------------

  app.get('/api/users/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const email = (req.auth?.email || '').toLowerCase();
      if (!email) {
        res.json([]);
        return;
      }
      const store = await loadStoreAsync();
      const myOrders = store.orders.filter(
        (o) => (o.customerEmail || '').toLowerCase() === email
      );
      res.json(myOrders);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load orders.' });
    }
  });

  app.get('/api/orders', async (req: AuthenticatedRequest, res) => {
    try {
      const orderNumber = asSafeString(req.query?.orderNumber, 40);
      const store = await loadStoreAsync();
      if (orderNumber) {
        const match = store.orders.filter(
          (o) => o.orderNumber.toUpperCase() === orderNumber.toUpperCase()
        );
        res.json(match);
        return;
      }
      // Full order list contains customer PII; require admin auth
      const { payload } = extractAuthFromRequest(req);
      if (!payload || payload.role !== 'admin') {
        res.status(401).json({ error: 'Admin authentication required to list all orders.' });
        return;
      }
      res.json(store.orders);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load orders.' });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const customerName = asSafeString(req.body?.customerName, 120);
      const customerEmail = asSafeString(req.body?.customerEmail, 160);
      const customerPhone = asSafeString(req.body?.customerPhone, 40);
      const shippingAddress = asSafeString(req.body?.shippingAddress, 300);
      const postalCode = asSafeString(req.body?.postalCode, 20);
      const paymentMethod = asSafeString(req.body?.paymentMethod, 40) as PaymentMethod;
      const couponCode = asSafeString(req.body?.couponCode, 40).toUpperCase();
      const notes = asSafeString(req.body?.notes, 500);
      const items = Array.isArray(req.body?.items) ? req.body.items : [];
      const rawMattressItems = Array.isArray(req.body?.mattressItems) ? req.body.mattressItems : [];

      if (!customerName || !customerEmail || !customerPhone || !shippingAddress || !postalCode) {
        res.status(400).json({ error: 'All customer and shipping fields are required.' });
        return;
      }
      if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
        res.status(400).json({ error: 'Unsupported payment method.' });
        return;
      }

      const customItems = await buildCustomMattressItems(rawMattressItems);

      const rawRzp = req.body?.razorpayPayment as Record<string, unknown> | undefined;
      const rzpOrderId = asSafeString(rawRzp?.razorpay_order_id, 120);
      const rzpPaymentId = asSafeString(rawRzp?.razorpay_payment_id, 120);
      const rzpSignature = asSafeString(rawRzp?.razorpay_signature, 200);
      const rzpOrderToken = asSafeString(rawRzp?.orderToken, 200);
      const { keySecret: rzpSecret } = getRazorpayCreds();
      const isOnlinePayment = paymentMethod === 'Card' || paymentMethod === 'UPI';

      if (isOnlinePayment && rzpSecret) {
        if (!rzpOrderId || !rzpPaymentId || !rzpSignature) {
          res.status(400).json({ error: 'Verified Razorpay payment is required for Card/UPI orders.' });
          return;
        }
        const expectedSig = crypto
          .createHmac('sha256', rzpSecret)
          .update(`${rzpOrderId}|${rzpPaymentId}`)
          .digest('hex');
        if (!timingSafeCompare(expectedSig, rzpSignature)) {
          res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
          return;
        }
      }

      const order = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        if (
          rzpPaymentId &&
          store.orders.some((o) => o.razorpayPaymentId === rzpPaymentId)
        ) {
          throw new Error('This Razorpay payment has already been applied to an order.');
        }

        const prevMovCount = store.movements.length;
        const verifiedPayment =
          rzpOrderId && rzpPaymentId && rzpSignature
            ? {
                razorpay_order_id: rzpOrderId,
                razorpay_payment_id: rzpPaymentId,
                razorpay_signature: rzpSignature,
              }
            : undefined;

        const placed = placeOrderRecord(store, {
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          postalCode,
          paymentMethod,
          ...(couponCode ? { couponCode } : {}),
          notes,
          ...(verifiedPayment ? { razorpayPayment: verifiedPayment } : {}),
          items: sanitizeOrderLineItems(items),
          ...(customItems.length > 0 ? { customItems } : {}),
        });

        if (isOnlinePayment && rzpSecret && rzpOrderToken) {
          const expectedToken = signRazorpayOrderToken(rzpSecret, rzpOrderId, placed.totalCents);
          if (!timingSafeCompare(expectedToken, rzpOrderToken)) {
            throw new Error('Payment amount mismatch. Order total changed — please retry checkout.');
          }
        }

        if (isMongoEnabled()) {
          const newMovements = store.movements.slice(0, store.movements.length - prevMovCount);
          const stockChanges = placed.items
            .filter((i) => !i.isCustom && !i.productId.startsWith('dwc-'))
            .map((i) => ({ productId: i.productId, variantId: i.variantId, delta: -i.quantity }));

          await applyAtomicStockChangesMongo(stockChanges, newMovements);
          try {
            await insertOrderAtomicMongo(placed);
          } catch (err) {
            await applyAtomicStockChangesMongo(
              stockChanges.map((c) => ({ ...c, delta: -c.delta })),
              []
            ).catch(() => {});
            throw err;
          }
        } else {
          await saveStoreAsync(
            store,
            placed.couponCode
              ? ['products', 'orders', 'movements', 'offers']
              : ['products', 'orders', 'movements']
          );
        }
        return placed;
      });
      void sendOrderConfirmationEmail(order).catch((err) => {
        console.warn('[mailer] Order confirmation email failed:', err);
      });
      res.status(201).json(order);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to place order.' });
    }
  });

  app.patch('/api/orders/:id/status', requireAdmin, async (req, res) => {
    try {
      const orderId = asSafeString(req.params.id, 100);
      const status = asSafeString(req.body?.status, 40) as OrderStatus;
      if (!ALLOWED_ORDER_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      const updated = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const item = updateOrderAdminRecord(store, orderId, { status });
        if (isMongoEnabled()) {
          await upsertOrderAtomicMongo(item);
        } else {
          await saveStoreAsync(store, ['orders']);
        }
        return item;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update order.' });
    }
  });

  // ---------------- MULTI-ROLE USER AUTH & PROFILE ----------------

  app.post('/api/users/login', async (req, res) => {
    try {
      const ip = req.ip || 'unknown';
      if (!(await checkDistributedRateLimit(`auth:${ip}`))) {
        res.status(429).json({ error: 'Too many login attempts. Try again in 15 minutes.' });
        return;
      }
      const identifier = asSafeString(req.body?.identifier || req.body?.email, 160);
      const password = asSafeString(req.body?.password, 200);
      if (!identifier || !password) {
        res.status(400).json({ error: 'Email/username/phone and password are required.' });
        return;
      }
      await ensurePrimaryAdmin();
      const store = await loadStoreAsync();
      const user = findUserByIdentifier(store, identifier);
      if (!user || !user.isActive || !(await verifyPassword(password, user.passwordHash))) {
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }
      const token = signAuthToken({ sub: user.id, role: user.role, email: user.email, name: user.name });
      setAuthCookie(res, token);
      res.json({ user: sanitizePublicUser(user), token });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  app.post('/api/users/register', async (req, res) => {
    try {
      const name = asSafeString(req.body?.name, 120);
      const email = asSafeString(req.body?.email, 160).toLowerCase();
      const phone = asSafeString(req.body?.phone, 40);
      const password = asSafeString(req.body?.password, 200);
      if (!name || !email || password.length < 6) {
        res.status(400).json({ error: 'Name, email, and password (min 6 chars) are required.' });
        return;
      }
      const passwordHash = await hashPassword(password);
      const result = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        if (findUserByIdentifier(store, email)) {
          return { conflict: true as const };
        }
        const created = upsertUserRecord(store, {
          name,
          email,
          phone,
          role: 'user',
          passwordHash,
        });
        await saveStoreAsync(store, ['users']);
        return { conflict: false as const, user: created };
      });
      if (result.conflict) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      const user = result.user;
      const token = signAuthToken({ sub: user.id, role: user.role, email: user.email, name: user.name });
      setAuthCookie(res, token);
      res.status(201).json({ user: sanitizePublicUser(user), token });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  app.get('/api/users/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const store = await loadStoreAsync();
      const user = (store.users || []).find((u) => u.id === req.auth?.sub);
      if (!user) {
        res.status(404).json({ error: 'User profile not found.' });
        return;
      }
      res.json(sanitizePublicUser(user));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load profile.' });
    }
  });

  app.put('/api/users/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const updated = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const user = (store.users || []).find((u) => u.id === req.auth?.sub);
        if (!user) return null;
        if (req.body?.name) user.name = asSafeString(req.body.name, 120);
        if (typeof req.body?.phone === 'string') user.phone = asSafeString(req.body.phone, 40);
        if (typeof req.body?.address === 'string') user.address = asSafeString(req.body.address, 300);
        if (typeof req.body?.city === 'string') user.city = asSafeString(req.body.city, 80);
        if (typeof req.body?.state === 'string') user.state = asSafeString(req.body.state, 80);
        if (typeof req.body?.postalCode === 'string') user.postalCode = asSafeString(req.body.postalCode, 20);
        await saveStoreAsync(store, ['users']);
        return sanitizePublicUser(user);
      });
      if (!updated) {
        res.status(404).json({ error: 'User profile not found.' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to save profile.' });
    }
  });

  // ---------------- ADMIN: PRODUCTS, DEALERS, EMPLOYEES, ORDERS ----------------

  app.get('/api/admin/products', requireStaffOrAdmin, async (_req, res) => {
    try {
      const store = await loadStoreAsync();
      res.json(store.products);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load products.' });
    }
  });

  app.get('/api/admin/users', requireAdmin, async (_req, res) => {
    try {
      const store = await loadStoreAsync();
      res.json((store.users || []).map(sanitizePublicUser));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load users.' });
    }
  });

  app.post('/api/admin/users', requireAdmin, async (req, res) => {
    try {
      const role = asSafeString(req.body?.role, 20) as UserRole;
      if (!['admin', 'dealer', 'employee', 'user'].includes(role)) {
        res.status(400).json({ error: 'Invalid user role.' });
        return;
      }
      const name = asSafeString(req.body?.name, 120);
      const email = asSafeString(req.body?.email, 160).toLowerCase();
      const phone = asSafeString(req.body?.phone, 40);
      const password = asSafeString(req.body?.password, 200);
      if (!name || !email || password.length < 6) {
        res.status(400).json({ error: 'Name, email/username, and password (min 6 chars) are required.' });
        return;
      }
      const passwordHash = await hashPassword(password);
      const created = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const user = upsertUserRecord(store, {
          name,
          email,
          username: asSafeString(req.body?.username, 120) || email,
          phone,
          role,
          passwordHash,
          address: asSafeString(req.body?.address, 300),
          city: asSafeString(req.body?.city, 80),
          state: asSafeString(req.body?.state, 80),
          postalCode: asSafeString(req.body?.postalCode, 20),
          storeName: asSafeString(req.body?.storeName, 140),
          gstNumber: asSafeString(req.body?.gstNumber, 40),
          department: asSafeString(req.body?.department, 80),
          designation: asSafeString(req.body?.designation, 80),
          employeeCode: asSafeString(req.body?.employeeCode, 40),
        });
        await saveStoreAsync(store, ['users']);
        return user;
      });
      res.status(201).json(sanitizePublicUser(created));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create user.' });
    }
  });

  app.delete('/api/admin/users/:id', requireAdmin, async (req, res) => {
    try {
      const deleted = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const ok = deleteUserRecord(store, asSafeString(req.params.id, 100));
        if (ok) await saveStoreAsync(store, ['users']);
        return ok;
      });
      if (!deleted) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to delete user.' });
    }
  });

  app.post('/api/staff/orders', requireStaffOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const customerName = asSafeString(req.body?.customerName, 120);
      const customerEmail = asSafeString(req.body?.customerEmail, 160).toLowerCase();
      const customerPhone = asSafeString(req.body?.customerPhone, 40);
      const customerPassword = asSafeString(req.body?.customerPassword, 200);
      const shippingAddress = asSafeString(req.body?.shippingAddress, 300);
      const postalCode = asSafeString(req.body?.postalCode, 20);
      const paymentMethod = asSafeString(req.body?.paymentMethod, 40) as PaymentMethod;

      if (!customerName || !customerEmail || !customerPhone || !shippingAddress || !postalCode) {
        res.status(400).json({ error: 'Customer name, email, phone, address, and PIN code are required.' });
        return;
      }

      const customerPasswordHash = customerPassword ? await hashPassword(customerPassword) : undefined;
      const order = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        if (customerPasswordHash) {
          upsertUserRecord(store, {
            name: customerName,
            email: customerEmail,
            phone: customerPhone,
            address: shippingAddress,
            postalCode,
            role: 'user',
            passwordHash: customerPasswordHash,
          });
        }

        const actor = (store.users || []).find((u) => u.id === req.auth?.sub);
        const role = req.auth?.role || 'admin';
        const attribution =
          role === 'dealer' && actor
            ? {
              createdByRole: 'dealer' as UserRole,
              dealerId: actor.id,
              dealerName: actor.name,
              dealerStoreName: actor.storeName || actor.name,
              dealerPhone: actor.phone,
              dealerEmail: actor.email,
            }
            : role === 'employee' && actor
              ? {
                createdByRole: 'employee' as UserRole,
                employeeId: actor.id,
                employeeName: actor.name,
                employeeEmail: actor.email,
                employeePhone: actor.phone,
                employeeCode: actor.employeeCode,
              }
              : { createdByRole: 'admin' as UserRole };

        const created = createUnifiedOrderRecord(store, {
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          postalCode,
          paymentMethod: ALLOWED_PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : 'Cash on Delivery',
          status: ALLOWED_ORDER_STATUSES.includes(req.body?.status) ? req.body.status : 'Confirmed',
          notes: asSafeString(req.body?.notes, 500),
          discountCents: asSafeNumber(req.body?.discountCents, 0, 0, 100000000),
          advanceCents: asSafeNumber(req.body?.advanceCents, 0, 0, 100000000),
          isPaid: Boolean(req.body?.isPaid),
          items: Array.isArray(req.body?.items) ? req.body.items : [],
          customItems: Array.isArray(req.body?.customItems) ? req.body.customItems : [],
          attribution,
        });

        await saveStoreAsync(store, ['products', 'orders', 'movements', 'users']);
        return created;
      });
      res.status(201).json(order);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create order.' });
    }
  });

  app.put('/api/orders/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const outcome = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const orderId = asSafeString(req.params.id, 100);
        const order = store.orders.find((o) => o.id === orderId);
        if (!order) return { status: 404 as const };
        if (req.auth?.role === 'admin') {
          const updated = updateOrderAdminRecord(store, orderId, {
            status: ALLOWED_ORDER_STATUSES.includes(req.body?.status) ? req.body.status : undefined,
            advanceCents: typeof req.body?.advanceCents === 'number' ? req.body.advanceCents : undefined,
            courierPartner: typeof req.body?.courierPartner === 'string' ? req.body.courierPartner : undefined,
            trackingAwb: typeof req.body?.trackingAwb === 'string' ? req.body.trackingAwb : undefined,
            trackingUrl: typeof req.body?.trackingUrl === 'string' ? req.body.trackingUrl : undefined,
          });
          if (isMongoEnabled()) {
            await upsertOrderAtomicMongo(updated);
          } else {
            await saveStoreAsync(store, ['orders']);
          }
          return { status: 200 as const, body: updated };
        }
        // Customer self-cancellation
        if (
          req.body?.status === 'Cancelled' &&
          req.auth?.email?.toLowerCase() === order.customerEmail.toLowerCase() &&
          order.status !== 'Delivered'
        ) {
          order.status = 'Cancelled';
          if (isMongoEnabled()) {
            await upsertOrderAtomicMongo(order);
          } else {
            await saveStoreAsync(store, ['orders']);
          }
          return { status: 200 as const, body: order };
        }
        return { status: 403 as const };
      });
      if (outcome.status === 404) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      if (outcome.status === 403) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
      res.json(outcome.body);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update order.' });
    }
  });

  app.delete('/api/orders/:id', requireAdmin, async (req, res) => {
    try {
      const orderId = asSafeString(req.params.id, 100);
      const deleted = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const ok = deleteOrderRecord(store, orderId);
        if (ok) {
          if (isMongoEnabled()) {
            await deleteOrderAtomicMongo(orderId);
          } else {
            await saveStoreAsync(store, ['orders']);
          }
        }
        return ok;
      });
      if (!deleted) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to delete order.' });
    }
  });

  app.get('/api/offers', async (_req, res) => {
    try {
      const store = await loadStoreAsync();
      res.json({ ...DEFAULT_OFFERS, ...(store.offers || {}) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load offers.' });
    }
  });

  app.post('/api/coupons/validate', async (req, res) => {
    try {
      const code = normalizeCouponCode(asSafeString(req.body?.code, 40));
      const subtotalCents = Math.max(0, Math.round(Number(req.body?.subtotalCents) || 0));
      const store = await loadStoreAsync();
      const offers = { ...DEFAULT_OFFERS, ...(store.offers || {}) };
      const check = computeCouponDiscountCents(offers, code, subtotalCents);
      if (check.error || !check.coupon) {
        res.status(400).json({ error: check.error || 'Coupon code not found.' });
        return;
      }
      res.json({ ok: true, coupon: check.coupon, discountCents: check.discountCents });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to validate coupon.' });
    }
  });

  app.put('/api/offers', requireAdmin, async (req, res) => {
    try {
      const savedOffers = await withStoreLock(async () => {
        const store = await loadStoreAsync();
        const prev = { ...DEFAULT_OFFERS, ...(store.offers || {}) };
        store.offers = {
          festiveBadgeText: asSafeString(req.body?.festiveBadgeText, 160) || prev.festiveBadgeText,
          couponCode: normalizeCouponCode(asSafeString(req.body?.couponCode, 40)),
          discountPercent: asSafeNumber(req.body?.discountPercent, 0, 0, 80),
          heroHeadline: asSafeString(req.body?.heroHeadline, 200) || prev.heroHeadline,
          heroVideoUrl: sanitizeUrl(req.body?.heroVideoUrl),
          bannerActive: Boolean(req.body?.bannerActive),
          heroOfferTopLabel: asSafeString(req.body?.heroOfferTopLabel, 30) || 'UP TO',
          heroOfferPercentText: asSafeString(req.body?.heroOfferPercentText, 24) || '30%',
          heroOfferBottomLabel: asSafeString(req.body?.heroOfferBottomLabel, 24) || 'OFF',
          heroOfferExtraPrefix: asSafeString(req.body?.heroOfferExtraPrefix, 30) || '+ EXTRA',
          heroOfferExtraAmountText: asSafeString(req.body?.heroOfferExtraAmountText, 40) || '₹5,000 OFF',
          heroOfferSubtitle: asSafeString(req.body?.heroOfferSubtitle, 60),
          heroOfferShowCoupon: req.body?.heroOfferShowCoupon !== false,
          coupons: Array.isArray(req.body?.coupons)
            ? sanitizeCouponList(req.body.coupons)
            : prev.coupons || [],
        };
        await saveStoreAsync(store, ['offers']);
        return store.offers;
      });
      res.json(savedOffers);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to save offers.' });
    }
  });

  // ---------------- CONTACT ENQUIRIES -> support@drwellmattress.com ----------------

  app.post('/api/contact', async (req, res) => {
    try {
      const ip = req.ip || 'unknown';
      if (!(await checkDistributedRateLimit(`contact:${ip}`))) {
        res.status(429).json({ error: 'Too many enquiries sent recently. Please try again in a few minutes or call +91 93429 22044.' });
        return;
      }

      const name = asSafeString(req.body?.name, 120);
      const email = asSafeString(req.body?.email, 160).toLowerCase();
      const phone = asSafeString(req.body?.phone, 40);
      const message = asSafeString(req.body?.message, 3000);

      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (message.length < 5) {
        res.status(400).json({ error: 'Please enter your enquiry message (at least 5 characters).' });
        return;
      }

      const id = `ENQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
      const createdAt = new Date().toISOString();
      const mailResult = await sendContactEnquiryEmail({
        id,
        name,
        email,
        phone: phone || undefined,
        message,
        createdAt,
      });

      const record = {
        id,
        name,
        email,
        ...(phone ? { phone } : {}),
        message,
        recipient: mailResult.recipient || getContactRecipient(),
        emailSent: mailResult.sent,
        ...(mailResult.error ? { deliveryError: mailResult.error } : {}),
        createdAt,
      };
      if (isMongoEnabled()) {
        await insertEnquiryAtomicMongo(record);
      } else {
        await withStoreLock(async () => {
          const store = await loadStoreAsync();
          const existing = Array.isArray(store.enquiries) ? store.enquiries : [];
          store.enquiries = [record, ...existing].slice(0, 500);
          await saveStoreAsync(store, ['enquiries']);
        });
      }

      if (mailResult.configured && !mailResult.sent) {
        res.status(502).json({
          error: `Could not deliver email to ${mailResult.recipient}: ${mailResult.error || 'mail server error'}. Reference ${id} has been logged.`,
          id,
          recipient: mailResult.recipient,
        });
        return;
      }

      res.status(201).json({
        ok: true,
        id,
        recipient: mailResult.recipient,
        emailSent: mailResult.sent,
        ...(mailResult.provider ? { provider: mailResult.provider } : {}),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to submit enquiry.' });
    }
  });

  app.get('/api/contact/enquiries', requireAdmin, async (_req, res) => {
    try {
      const store = await loadStoreAsync();
      res.json(store.enquiries || []);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load enquiries.' });
    }
  });

  // Always return JSON errors instead of Express's default HTML error page (e.g., bad JSON / >25MB body)
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) return next(err);
    const e = err as { type?: string; status?: number; statusCode?: number; message?: string };
    const status =
      e?.type === 'entity.parse.failed'
        ? 400
        : e?.type === 'entity.too.large'
          ? 413
          : typeof e?.status === 'number'
            ? e.status
            : typeof e?.statusCode === 'number'
              ? e.statusCode
              : 500;
    const message =
      e?.type === 'entity.parse.failed'
        ? 'Invalid JSON request body.'
        : e?.type === 'entity.too.large'
          ? 'Request payload exceeds the 25 MB limit.'
          : status < 500 && e?.message
            ? e.message
            : 'Internal server error.';
    if (status >= 500) {
      console.error(`[server] ${req.method} ${req.path} -> ${status}:`, err);
    }
    res.status(status).json({ error: message });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Teak-In-Furnitures server running on http://0.0.0.0:${port}`);
  });
}

if (!process.env.VERCEL && process.env.VITEST_NO_LISTEN !== '1' && !process.argv.some((a) => a.includes('test'))) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
