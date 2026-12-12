import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeBedCollection,
  type AppUser,
  type BedSize,
  type CreateBedPayload,
  type HybridLegChoice,
  type MattressProduct,
  type Order,
  type OrderStatus,
  type PaymentMethod,
  type PlaceOrderPayload,
  type PlatformChoice,
  type SiteOffersConfig,
  type SofaColorChoice,
  type StockMovement,
  type UserRole,
  type WoodBedProduct,
  type WoodChoice,
} from '../src/types/inventory.ts';
import {
  computeHybridLegPriceCents,
  computeProductVariantPriceCents,
  normalizeHybridLegChoice,
  normalizePlatformChoice,
  normalizeWoodChoice,
} from '../src/lib/woodPricing.ts';
import { SEED_MOVEMENTS, SEED_ORDERS, SEED_PRODUCTS } from '../src/data/seedCatalog.ts';
import { LOCAL_MATTRESS_CATALOG } from '../src/lib/mattresses.ts';
import { computeCouponDiscountCents, normalizeCouponCode } from '../src/lib/coupons.ts';

export interface StoredUser extends AppUser {
  passwordHash: string;
}

export interface ContactEnquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  recipient: string;
  emailSent: boolean;
  deliveryError?: string;
  createdAt: string;
}

export interface StoreData {
  products: WoodBedProduct[];
  orders: Order[];
  movements: StockMovement[];
  users?: StoredUser[];
  offers?: SiteOffersConfig;
  mattresses?: MattressProduct[];
  enquiries?: ContactEnquiry[];
}

export const DEFAULT_OFFERS: SiteOffersConfig = {
  festiveBadgeText: 'Tamil Nadu Heritage Guild · Free Delivery Over ₹50,000',
  couponCode: 'TEAK5000',
  discountPercent: 10,
  heroHeadline: 'Tamil Nadu Solid Wood Cots — Pure Timber. Built to Last.',
  heroVideoUrl: '',
  bannerActive: true,
  heroOfferTopLabel: 'UP TO',
  heroOfferPercentText: '30%',
  heroOfferBottomLabel: 'OFF',
  heroOfferExtraPrefix: '+ EXTRA',
  heroOfferExtraAmountText: '₹5,000 OFF',
  heroOfferSubtitle: 'On Bedroom Sets',
  heroOfferShowCoupon: true,
  coupons: [
    {
      code: 'TEAK5000',
      discountType: 'flat',
      discountValue: 5000,
      minOrderRupees: 25000,
      label: '₹5,000 OFF on Bedroom Sets',
      active: true,
      usedCount: 0,
    },
    {
      code: 'TEAKGUILD',
      discountType: 'percent',
      discountValue: 10,
      minOrderRupees: 15000,
      label: '10% Festive Guild Offer',
      active: true,
      usedCount: 0,
    },
  ],
};

const BUNDLED_STORE_PATH = path.resolve(process.cwd(), 'data', 'store.json');
// shortcut: /tmp/teak-store.json is ephemeral on Vercel serverless; upgrade to Postgres/Supabase for durable writes
function getDefaultStorePath(): string {
  if (process.env.STORE_PATH) return path.resolve(process.env.STORE_PATH);
  return process.env.VERCEL ? '/tmp/teak-store.json' : BUNDLED_STORE_PATH;
}

export function loadStore(storePath = getDefaultStorePath()): StoreData {
  if (!fs.existsSync(storePath)) {
    if (process.env.VERCEL && storePath === getDefaultStorePath() && fs.existsSync(BUNDLED_STORE_PATH)) {
      fs.copyFileSync(BUNDLED_STORE_PATH, storePath);
    } else {
      const initial: StoreData = {
        products: structuredClone(SEED_PRODUCTS),
        orders: structuredClone(SEED_ORDERS),
        movements: structuredClone(SEED_MOVEMENTS),
        mattresses: structuredClone(LOCAL_MATTRESS_CATALOG),
      };
      saveStore(initial, storePath);
      return initial;
    }
  }
  let parsed: Partial<StoreData>;
  try {
    const raw = fs.readFileSync(storePath, 'utf-8');
    parsed = JSON.parse(raw) as Partial<StoreData>;
  } catch (err) {
    throw new Error(
      `Failed to read store file (${path.basename(storePath)}): ${
        err instanceof Error ? err.message : 'Invalid JSON'
      }`
    );
  }
  return {
    products: Array.isArray(parsed.products) ? parsed.products : [],
    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    movements: Array.isArray(parsed.movements) ? parsed.movements : [],
    users: Array.isArray(parsed.users) ? parsed.users : [],
    offers: parsed.offers ? { ...DEFAULT_OFFERS, ...parsed.offers } : { ...DEFAULT_OFFERS },
    mattresses: Array.isArray(parsed.mattresses)
      ? parsed.mattresses
      : structuredClone(LOCAL_MATTRESS_CATALOG),
    enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
  };
}

export function saveStore(data: StoreData, storePath = getDefaultStorePath()): void {
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  const tmpPath = `${storePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, storePath);
}

export function sanitizeHybridPricesMap(
  raw: unknown
): Partial<Record<BedSize, number>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const allowed: BedSize[] = [
    'Single',
    'Diwan',
    'Double',
    'Queen',
    'Triple',
    'King',
    'Five Seater',
    'Super King',
  ];
  const out: Partial<Record<BedSize, number>> = {};
  for (const key of allowed) {
    const val = Number((raw as Record<string, unknown>)[key]);
    if (Number.isFinite(val) && val > 0) {
      out[key] = Math.max(10000, Math.min(100000000, Math.round(val)));
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function createProductRecord(store: StoreData, payload: CreateBedPayload): WoodBedProduct {
  const productId = `prod-${crypto.randomUUID().slice(0, 8)}`;
  const slug = `${payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;
  const product: WoodBedProduct = {
    id: productId,
    slug,
    name: payload.name.trim(),
    collection: payload.collection,
    woodSpecies: payload.woodSpecies.trim(),
    timberOrigin: payload.timberOrigin.trim(),
    joineryMethod: payload.joineryMethod.trim(),
    finishType: payload.finishType.trim(),
    leadTimeDays: Math.max(1, Math.round(payload.leadTimeDays || 8)),
    description: payload.description.trim(),
    imageUrl: payload.imageUrl.trim(),
    ...(payload.teakImageUrl ? { teakImageUrl: payload.teakImageUrl.trim() } : {}),
    ...(Array.isArray(payload.teakGalleryImages) && payload.teakGalleryImages.length > 0
      ? { teakGalleryImages: payload.teakGalleryImages.map((u) => u.trim()).filter(Boolean) }
      : {}),
    ...(payload.teakVideoUrl?.trim() ? { teakVideoUrl: payload.teakVideoUrl.trim() } : {}),
    ...(typeof payload.teakFullWoodExtraCents === 'number'
      ? { teakFullWoodExtraCents: Math.max(0, Math.round(payload.teakFullWoodExtraCents)) }
      : {}),
    ...(payload.mahoganyImageUrl ? { mahoganyImageUrl: payload.mahoganyImageUrl.trim() } : {}),
    ...(Array.isArray(payload.mahoganyGalleryImages) && payload.mahoganyGalleryImages.length > 0
      ? { mahoganyGalleryImages: payload.mahoganyGalleryImages.map((u) => u.trim()).filter(Boolean) }
      : {}),
    ...(payload.mahoganyVideoUrl?.trim() ? { mahoganyVideoUrl: payload.mahoganyVideoUrl.trim() } : {}),
    ...(typeof payload.mahoganyFullWoodExtraCents === 'number'
      ? { mahoganyFullWoodExtraCents: Math.max(0, Math.round(payload.mahoganyFullWoodExtraCents)) }
      : {}),
    ...(payload.hybrid4x4ImageUrl?.trim()
      ? { hybrid4x4ImageUrl: payload.hybrid4x4ImageUrl.trim() }
      : {}),
    ...(payload.hybrid4x3ImageUrl?.trim()
      ? { hybrid4x3ImageUrl: payload.hybrid4x3ImageUrl.trim() }
      : {}),
    ...(sanitizeHybridPricesMap(payload.hybrid4x4PricesCents)
      ? { hybrid4x4PricesCents: sanitizeHybridPricesMap(payload.hybrid4x4PricesCents) }
      : {}),
    ...(sanitizeHybridPricesMap(payload.hybrid4x3PricesCents)
      ? { hybrid4x3PricesCents: sanitizeHybridPricesMap(payload.hybrid4x3PricesCents) }
      : {}),
    ...(payload.plywoodPlatformImageUrl?.trim()
      ? { plywoodPlatformImageUrl: payload.plywoodPlatformImageUrl.trim() }
      : {}),
    ...(payload.fullSolidWoodImageUrl?.trim()
      ? { fullSolidWoodImageUrl: payload.fullSolidWoodImageUrl.trim() }
      : {}),
    ...(Array.isArray(payload.colorOptions)
      ? {
          colorOptions: payload.colorOptions
            .map((c) => ({
              name: c.name.trim(),
              ...(c.hex?.trim() ? { hex: c.hex.trim() } : {}),
              ...(c.imageUrl?.trim() ? { imageUrl: c.imageUrl.trim() } : {}),
            }))
            .filter((c) => Boolean(c.name)),
        }
      : {}),
    ...(Array.isArray(payload.galleryImages) && payload.galleryImages.length > 0
      ? { galleryImages: payload.galleryImages.map((u) => u.trim()).filter(Boolean) }
      : {}),
    ...(payload.videoUrl?.trim() ? { videoUrl: payload.videoUrl.trim() } : {}),
    ...(Array.isArray(payload.suggestedMattressSlugs) && payload.suggestedMattressSlugs.length > 0
      ? {
          suggestedMattressSlugs: Array.from(
            new Set(payload.suggestedMattressSlugs.map((s) => s.trim()).filter(Boolean))
          ),
        }
      : {}),
    isFeatured: true,
    createdAt: new Date().toISOString(),
    specs: payload.specs,
    variants: payload.variants.map((v) => ({
      id: v.id || `var-${crypto.randomUUID().slice(0, 8)}`,
      productId,
      sku: v.sku.trim().toUpperCase(),
      sizeLabel: v.sizeLabel,
      ...(v.woodChoice ? { woodChoice: v.woodChoice } : {}),
      ...(v.imageUrl?.trim() ? { imageUrl: v.imageUrl.trim() } : {}),
      dimensionsIn: v.dimensionsIn.trim(),
      ...(v.suggestedMattressDim?.trim()
        ? { suggestedMattressDim: v.suggestedMattressDim.trim() }
        : {}),
      weightLbs: Math.max(1, Math.round(v.weightLbs || 100)),
      priceCents: Math.max(100, Math.round(v.priceCents)),
      stockQuantity: Math.max(0, Math.floor(v.stockQuantity || 0)),
      reorderThreshold: Math.max(0, Math.floor(v.reorderThreshold || 3)),
    })),
  };

  store.products.unshift(product);
  return product;
}

export function updateProductImagesRecord(
  store: StoreData,
  productId: string,
  patch: Partial<CreateBedPayload>
): WoodBedProduct {
  const product = store.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found.');
  if (patch.name?.trim()) product.name = patch.name.trim();
  if (patch.collection) product.collection = patch.collection;
  if (patch.woodSpecies?.trim()) product.woodSpecies = patch.woodSpecies.trim();
  if (patch.timberOrigin?.trim()) product.timberOrigin = patch.timberOrigin.trim();
  if (patch.joineryMethod?.trim()) product.joineryMethod = patch.joineryMethod.trim();
  if (patch.finishType?.trim()) product.finishType = patch.finishType.trim();
  if (typeof patch.leadTimeDays === 'number' && patch.leadTimeDays > 0) {
    product.leadTimeDays = Math.round(patch.leadTimeDays);
  }
  if (patch.description?.trim()) product.description = patch.description.trim();
  if (patch.specs) product.specs = { ...product.specs, ...patch.specs };
  if (patch.imageUrl?.trim()) product.imageUrl = patch.imageUrl.trim();

  const applyUrl = (
    key:
      | 'teakImageUrl'
      | 'mahoganyImageUrl'
      | 'teakVideoUrl'
      | 'mahoganyVideoUrl'
      | 'videoUrl'
      | 'hybrid4x4ImageUrl'
      | 'hybrid4x3ImageUrl'
      | 'plywoodPlatformImageUrl'
      | 'fullSolidWoodImageUrl'
  ) => {
    if (typeof patch[key] === 'string') {
      product[key] = patch[key]!.trim() || undefined;
    }
  };
  applyUrl('teakImageUrl');
  applyUrl('mahoganyImageUrl');
  applyUrl('teakVideoUrl');
  applyUrl('mahoganyVideoUrl');
  applyUrl('videoUrl');
  applyUrl('hybrid4x4ImageUrl');
  applyUrl('hybrid4x3ImageUrl');
  applyUrl('plywoodPlatformImageUrl');
  applyUrl('fullSolidWoodImageUrl');

  const h4x4 = sanitizeHybridPricesMap(patch.hybrid4x4PricesCents);
  if (h4x4) product.hybrid4x4PricesCents = h4x4;
  const h4x3 = sanitizeHybridPricesMap(patch.hybrid4x3PricesCents);
  if (h4x3) product.hybrid4x3PricesCents = h4x3;

  const applyList = (key: 'teakGalleryImages' | 'mahoganyGalleryImages' | 'galleryImages') => {
    if (Array.isArray(patch[key])) {
      const cleaned = patch[key]!.map((u) => u.trim()).filter(Boolean);
      product[key] = cleaned.length > 0 ? cleaned : undefined;
    }
  };
  applyList('teakGalleryImages');
  applyList('mahoganyGalleryImages');
  applyList('galleryImages');

  if (Array.isArray(patch.suggestedMattressSlugs)) {
    const slugs = Array.from(
      new Set(patch.suggestedMattressSlugs.map((s) => s.trim()).filter(Boolean))
    );
    product.suggestedMattressSlugs = slugs.length > 0 ? slugs : undefined;
  }

  if (typeof patch.teakFullWoodExtraCents === 'number') {
    product.teakFullWoodExtraCents = Math.max(0, Math.round(patch.teakFullWoodExtraCents));
  }
  if (typeof patch.mahoganyFullWoodExtraCents === 'number') {
    product.mahoganyFullWoodExtraCents = Math.max(0, Math.round(patch.mahoganyFullWoodExtraCents));
  }

  if (Array.isArray(patch.colorOptions)) {
    product.colorOptions = patch.colorOptions
      .map((c) => ({
        name: c.name.trim(),
        ...(c.hex?.trim() ? { hex: c.hex.trim() } : {}),
        ...(c.imageUrl?.trim() ? { imageUrl: c.imageUrl.trim() } : {}),
      }))
      .filter((c) => Boolean(c.name));
  }

  if (Array.isArray(patch.variants) && patch.variants.length > 0) {
    product.variants = patch.variants.map((v) => ({
      id: v.id || `var-${crypto.randomUUID().slice(0, 8)}`,
      productId: product.id,
      sku: v.sku.trim().toUpperCase(),
      sizeLabel: v.sizeLabel,
      ...(v.woodChoice ? { woodChoice: v.woodChoice } : {}),
      ...(v.imageUrl?.trim() ? { imageUrl: v.imageUrl.trim() } : {}),
      dimensionsIn: v.dimensionsIn.trim(),
      ...(v.suggestedMattressDim?.trim()
        ? { suggestedMattressDim: v.suggestedMattressDim.trim() }
        : {}),
      weightLbs: Math.max(1, Math.round(v.weightLbs || 100)),
      priceCents: Math.max(100, Math.round(v.priceCents)),
      stockQuantity: Math.max(0, Math.floor(v.stockQuantity || 0)),
      reorderThreshold: Math.max(0, Math.floor(v.reorderThreshold || 3)),
    }));
  }
  return product;
}

export function deleteProductRecord(store: StoreData, productId: string): boolean {
  const idx = store.products.findIndex((p) => p.id === productId);
  if (idx === -1) return false;
  store.products.splice(idx, 1);
  return true;
}

export function createMattressRecord(
  store: StoreData,
  payload: MattressProduct
): MattressProduct {
  if (!Array.isArray(store.mattresses)) {
    store.mattresses = structuredClone(LOCAL_MATTRESS_CATALOG);
  }
  const baseSlug =
    payload.slug?.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') ||
    payload.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
    `mattress-${Date.now().toString(36)}`;
  let slug = baseSlug;
  if (store.mattresses.some((m) => m.slug === slug)) {
    slug = `${baseSlug}-${Date.now().toString(36)}`;
  }
  const created: MattressProduct = {
    ...payload,
    slug,
    name: payload.name.trim(),
    category: payload.category.trim() || 'Foam Mattress',
    description: payload.description.trim(),
    benefits: payload.benefits.map((b) => b.trim()).filter(Boolean),
    imageUrl: payload.imageUrl.trim(),
    variants: payload.variants.map((v) => ({
      ...v,
      priceRupees: Math.max(100, Math.round(v.priceRupees)),
      mrpRupees: Math.max(100, Math.round(v.mrpRupees || v.priceRupees * 1.25)),
    })),
  };
  store.mattresses.push(created);
  return created;
}

export function updateMattressRecord(
  store: StoreData,
  slug: string,
  patch: Partial<MattressProduct>
): MattressProduct {
  if (!Array.isArray(store.mattresses)) {
    store.mattresses = structuredClone(LOCAL_MATTRESS_CATALOG);
  }
  const target = store.mattresses.find((m) => m.slug === slug);
  if (!target) throw new Error('Mattress not found.');
  if (patch.name?.trim()) target.name = patch.name.trim();
  if (patch.category?.trim()) target.category = patch.category.trim();
  if (typeof patch.description === 'string') target.description = patch.description.trim();
  if (typeof patch.imageUrl === 'string') target.imageUrl = patch.imageUrl.trim();
  if (typeof patch.thicknessLabel === 'string') target.thicknessLabel = patch.thicknessLabel.trim();
  if (typeof patch.warrantyYears === 'number' && patch.warrantyYears > 0) {
    target.warrantyYears = Math.round(patch.warrantyYears);
  }
  if (Array.isArray(patch.benefits)) {
    target.benefits = patch.benefits.map((b) => b.trim()).filter(Boolean);
  }

  if (Array.isArray(patch.variants) && patch.variants.length > 0) {
    target.variants = patch.variants.map((v) => ({
      size: v.size,
      dimensions: v.dimensions.trim(),
      thicknessCm: Math.max(5, Math.round(v.thicknessCm || 15)),
      priceRupees: Math.max(100, Math.round(v.priceRupees)),
      mrpRupees: Math.max(100, Math.round(v.mrpRupees || v.priceRupees * 1.25)),
      sku: v.sku.trim().toUpperCase(),
    }));
  }
  return target;
}

export function deleteMattressRecord(store: StoreData, slug: string): boolean {
  if (!Array.isArray(store.mattresses)) {
    store.mattresses = structuredClone(LOCAL_MATTRESS_CATALOG);
  }
  const idx = store.mattresses.findIndex((m) => m.slug === slug);
  if (idx === -1) return false;
  store.mattresses.splice(idx, 1);
  return true;
}

export function adjustVariantStock(
  store: StoreData,
  params: {
    variantId: string;
    delta?: number;
    exactQuantity?: number;
    reason?: string;
    referenceId?: string;
  }
): StockMovement {
  for (const product of store.products) {
    const variant = product.variants.find((v) => v.id === params.variantId);
    if (!variant) continue;

    const prevStock = variant.stockQuantity;
    const nextStock =
      typeof params.exactQuantity === 'number'
        ? Math.max(0, Math.floor(params.exactQuantity))
        : Math.max(0, prevStock + Math.trunc(params.delta || 0));

    variant.stockQuantity = nextStock;

    const movement: StockMovement = {
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      variantId: variant.id,
      sku: variant.sku,
      productName: product.name,
      sizeLabel: variant.sizeLabel,
      delta: nextStock - prevStock,
      previousStock: prevStock,
      newStock: nextStock,
      reason: params.reason?.trim() || 'Manual Inventory Adjustment',
      referenceId: params.referenceId?.trim() || 'ADMIN',
      createdAt: new Date().toISOString(),
    };
    store.movements.unshift(movement);
    return movement;
  }
  throw new Error('Variant not found');
}

export function updateVariantPricingRecord(
  store: StoreData,
  variantId: string,
  priceCents: number,
  reorderThreshold: number
): void {
  for (const product of store.products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant) continue;
    if (!Number.isFinite(priceCents) || priceCents <= 0) {
      throw new Error('Price must be a positive amount.');
    }
    variant.priceCents = Math.round(priceCents);
    variant.reorderThreshold = Math.max(0, Math.floor(reorderThreshold));
    return;
  }
  throw new Error('Variant not found');
}

export function placeOrderRecord(store: StoreData, payload: PlaceOrderPayload): Order {
  const customItems = Array.isArray(payload.customItems) ? payload.customItems : [];
  if ((!Array.isArray(payload.items) || payload.items.length === 0) && customItems.length === 0) {
    throw new Error('Order must contain at least one item.');
  }

  const resolved: Array<{
    product: WoodBedProduct;
    variant: WoodBedProduct['variants'][number];
    quantity: number;
    unitPriceCents: number;
    woodChoice?: WoodChoice;
    platformChoice?: PlatformChoice;
    legChoice?: HybridLegChoice;
    colorChoice?: SofaColorChoice;
  }> = [];

  for (const item of payload.items || []) {
    const qty = Math.floor(Number(item.quantity));
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Quantity must be at least 1.');
    }
    let found: { product: WoodBedProduct; variant: WoodBedProduct['variants'][number] } | null = null;
    for (const product of store.products) {
      const variant = product.variants.find((v) => v.id === item.variantId);
      if (variant) {
        found = { product, variant };
        break;
      }
    }
    if (!found) throw new Error('Selected bed variant was not found.');
    if (found.variant.stockQuantity < qty) {
      throw new Error(
        `Insufficient stock for ${found.product.name} (${found.variant.sizeLabel}) — only ${found.variant.stockQuantity} available.`
      );
    }
    const col = normalizeBedCollection(found.product.collection);
    const hasWoodSelection = Boolean(item.woodChoice || item.platformChoice);
    const woodChoice = hasWoodSelection
      ? normalizeWoodChoice(item.woodChoice, found.product.woodSpecies)
      : undefined;
    const platformChoice = hasWoodSelection
      ? normalizePlatformChoice(item.platformChoice)
      : undefined;
    const legChoice =
      col === 'Hybrid' && item.legChoice
        ? normalizeHybridLegChoice(item.legChoice)
        : undefined;
    const colorChoice =
      col === 'Upholstery Sofa' && typeof item.colorChoice === 'string' && item.colorChoice.trim()
        ? item.colorChoice.trim()
        : undefined;
    const unitPriceCents =
      woodChoice && platformChoice
        ? computeProductVariantPriceCents(found.product, found.variant, woodChoice, platformChoice)
        : legChoice
          ? computeHybridLegPriceCents(
              found.variant.sizeLabel,
              legChoice,
              found.variant.priceCents,
              found.product
            )
          : found.variant.priceCents;

    resolved.push({
      product: found.product,
      variant: found.variant,
      quantity: qty,
      unitPriceCents,
      woodChoice,
      platformChoice,
      legChoice,
      colorChoice,
    });
  }

  const cotSubtotalCents = resolved.reduce(
    (sum, r) => sum + r.unitPriceCents * r.quantity,
    0
  );
  const customSubtotalCents = customItems.reduce(
    (sum, c) => sum + Math.max(0, Math.round(c.unitPriceCents)) * Math.max(1, Math.floor(c.quantity)),
    0
  );
  const subtotalCents = cotSubtotalCents + customSubtotalCents;
  const offersSnapshot = store.offers ? { ...DEFAULT_OFFERS, ...store.offers } : { ...DEFAULT_OFFERS };
  const requestedCode = normalizeCouponCode(payload.couponCode);
  let appliedCouponCode: string | undefined;
  let discountCents = 0;
  if (requestedCode) {
    const check = computeCouponDiscountCents(offersSnapshot, requestedCode, subtotalCents);
    if (check.error) {
      throw new Error(check.error);
    }
    if (check.coupon && check.discountCents > 0) {
      appliedCouponCode = check.coupon.code;
      discountCents = check.discountCents;
      if (!store.offers) {
        store.offers = structuredClone(DEFAULT_OFFERS);
      }
      if (Array.isArray(store.offers.coupons)) {
        store.offers.coupons = store.offers.coupons.map((c) =>
          normalizeCouponCode(c.code) === appliedCouponCode
            ? { ...c, usedCount: (c.usedCount || 0) + 1 }
            : c
        );
      }
    }
  }
  // Complimentary across Tamil Nadu for orders >= ₹50,000 (5,000,000 paise), else ₹1,800
  const deliveryCents = subtotalCents >= 5000000 ? 0 : 180000;
  const totalCents = Math.max(0, subtotalCents - discountCents + deliveryCents);
  const orderId = `ord-${crypto.randomUUID().slice(0, 8)}`;
  const orderNumber = `AM-${Math.floor(1000 + crypto.randomInt(9000))}`;
  const now = new Date().toISOString();

  const order: Order = {
    id: orderId,
    orderNumber,
    customerName: payload.customerName.trim(),
    customerEmail: payload.customerEmail.trim(),
    customerPhone: payload.customerPhone.trim(),
    shippingAddress: payload.shippingAddress.trim(),
    postalCode: payload.postalCode.trim(),
    paymentMethod: payload.paymentMethod,
    status: 'Confirmed',
    subtotalCents,
    deliveryCents,
    ...(discountCents > 0 ? { discountCents, couponCode: appliedCouponCode } : {}),
    totalCents,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    items: [
      ...resolved.map((r) => ({
        id: `oi-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        productId: r.product.id,
        variantId: r.variant.id,
        productName: r.product.name,
        sizeLabel: r.variant.sizeLabel,
        sku: r.variant.sku,
        quantity: r.quantity,
        unitPriceCents: r.unitPriceCents,
        ...(r.woodChoice ? { woodChoice: r.woodChoice, woodSpecies: r.woodChoice } : {}),
        ...(r.platformChoice ? { platformChoice: r.platformChoice } : {}),
        ...(r.legChoice ? { legChoice: r.legChoice } : {}),
        ...(r.colorChoice ? { colorChoice: r.colorChoice } : {}),
        ...(r.woodChoice && r.platformChoice
          ? { specsLabel: `${r.woodChoice} · ${r.platformChoice}` }
          : r.legChoice
            ? { specsLabel: `${r.legChoice} · 5-Year Warranty` }
            : r.colorChoice
              ? { specsLabel: `Colour: ${r.colorChoice}` }
              : {}),
        imageUrl:
          r.variant.imageUrl ||
          r.product.imageUrl ||
          r.product.teakImageUrl ||
          r.product.mahoganyImageUrl,
      })),
      ...customItems.map((c) => ({
        id: `oi-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        productId: c.productId || 'custom-item',
        variantId: c.variantId || `custom-${crypto.randomUUID().slice(0, 8)}`,
        productName: c.name,
        sizeLabel: (c.sizeLabel || 'Queen') as BedSize,
        sku: c.sku || 'CUSTOM',
        quantity: Math.max(1, Math.floor(c.quantity)),
        unitPriceCents: Math.max(0, Math.round(c.unitPriceCents)),
        ...(c.specsLabel ? { specsLabel: c.specsLabel } : {}),
        ...(c.imageUrl ? { imageUrl: c.imageUrl } : {}),
      })),
    ],
  };

  for (const r of resolved) {
    const prevStock = r.variant.stockQuantity;
    const nextStock = prevStock - r.quantity;
    r.variant.stockQuantity = nextStock;
    store.movements.unshift({
      id: `mov-${crypto.randomUUID().slice(0, 8)}`,
      variantId: r.variant.id,
      sku: r.variant.sku,
      productName: r.product.name,
      sizeLabel: r.variant.sizeLabel,
      delta: -r.quantity,
      previousStock: prevStock,
      newStock: nextStock,
      reason: 'Customer Order Sale',
      referenceId: orderNumber,
      createdAt: now,
    });
  }

  store.orders.unshift(order);
  return order;
}

export function updateOrderStatusRecord(
  store: StoreData,
  orderId: string,
  status: OrderStatus
): Order {
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Order not found');
  order.status = status;
  return order;
}

export function sanitizePublicUser(user: StoredUser): AppUser {
  const { passwordHash: _ph, ...pub } = user;
  return pub;
}

export function findUserByIdentifier(store: StoreData, identifier: string): StoredUser | undefined {
  const needle = identifier.trim().toLowerCase();
  if (!needle) return undefined;
  const users = store.users || [];
  return users.find(
    (u) =>
      u.email.toLowerCase() === needle ||
      (u.username && u.username.toLowerCase() === needle) ||
      u.phone.replace(/\s+/g, '').toLowerCase() === needle.replace(/\s+/g, '')
  );
}

export function upsertUserRecord(
  store: StoreData,
  input: Omit<StoredUser, 'id' | 'createdAt' | 'isActive'> & { isActive?: boolean }
): StoredUser {
  if (!store.users) store.users = [];
  const existing = store.users.find((u) => u.email.toLowerCase() === input.email.trim().toLowerCase());
  if (existing) {
    Object.assign(existing, {
      name: input.name.trim(),
      phone: input.phone.trim(),
      username: input.username?.trim() || existing.username,
      address: input.address ?? existing.address,
      city: input.city ?? existing.city,
      state: input.state ?? existing.state,
      postalCode: input.postalCode ?? existing.postalCode,
      passwordHash: input.passwordHash || existing.passwordHash,
    });
    return existing;
  }
  const empCode =
    input.role === 'employee'
      ? input.employeeCode?.trim() || `EMP-${Math.floor(1000 + crypto.randomInt(9000))}`
      : undefined;
  const created: StoredUser = {
    ...input,
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    email: input.email.trim().toLowerCase(),
    name: input.name.trim(),
    phone: input.phone.trim(),
    username: input.username?.trim() || input.email.trim().toLowerCase(),
    employeeCode: empCode,
    isActive: input.isActive ?? true,
    createdAt: new Date().toISOString(),
  };
  store.users.unshift(created);
  return created;
}

export function deleteUserRecord(store: StoreData, userId: string): boolean {
  if (!store.users) return false;
  const idx = store.users.findIndex((u) => u.id === userId);
  if (idx === -1) return false;
  store.users.splice(idx, 1);
  return true;
}

export interface UnifiedOrderInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  status?: OrderStatus;
  notes?: string;
  discountCents?: number;
  advanceCents?: number;
  isPaid?: boolean;
  items: Array<{ variantId: string; quantity: number }>;
  customItems?: Array<{ name: string; unitPriceCents: number; quantity: number; specsLabel?: string }>;
  attribution?: {
    createdByRole: UserRole;
    dealerId?: string;
    dealerName?: string;
    dealerStoreName?: string;
    dealerPhone?: string;
    dealerEmail?: string;
    employeeId?: string;
    employeeName?: string;
    employeeEmail?: string;
    employeePhone?: string;
    employeeCode?: string;
  };
}

export function createUnifiedOrderRecord(store: StoreData, payload: UnifiedOrderInput): Order {
  const hasCatalog = Array.isArray(payload.items) && payload.items.length > 0;
  const hasCustom = Array.isArray(payload.customItems) && payload.customItems.length > 0;
  if (!hasCatalog && !hasCustom) {
    throw new Error('Order must contain at least one cot frame or custom item.');
  }

  let catalogOrder: Order | null = null;
  if (hasCatalog) {
    catalogOrder = placeOrderRecord(store, {
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      customerPhone: payload.customerPhone,
      shippingAddress: payload.shippingAddress,
      postalCode: payload.postalCode,
      paymentMethod: payload.paymentMethod,
      notes: payload.notes,
      items: payload.items,
    });
  }

  const orderId = catalogOrder?.id || `ord-${crypto.randomUUID().slice(0, 8)}`;
  const orderNumber = catalogOrder?.orderNumber || `TIF-${Math.floor(1000 + crypto.randomInt(9000))}`;
  const now = catalogOrder?.createdAt || new Date().toISOString();

  const customOrderItems = (payload.customItems || []).map((ci) => ({
    id: `oi-${crypto.randomUUID().slice(0, 8)}`,
    orderId,
    productId: 'custom-item',
    variantId: `custom-${crypto.randomUUID().slice(0, 6)}`,
    productName: ci.name.trim(),
    sizeLabel: 'Queen' as BedSize,
    sku: 'CUSTOM-ACC',
    quantity: Math.max(1, Math.floor(ci.quantity)),
    unitPriceCents: Math.max(0, Math.round(ci.unitPriceCents)),
    isCustom: true,
    specsLabel: ci.specsLabel || 'Custom Item',
  }));

  const items = [...(catalogOrder?.items || []), ...customOrderItems];
  const subtotalCents = items.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0);
  const deliveryCents = subtotalCents >= 5000000 ? 0 : 180000;
  const discountCents = Math.max(0, Math.min(subtotalCents, Math.round(payload.discountCents || 0)));
  const totalCents = Math.max(0, subtotalCents + deliveryCents - discountCents);
  const advanceCents = Math.max(0, Math.min(totalCents, Math.round(payload.advanceCents || 0)));
  const balanceCents = Math.max(0, totalCents - advanceCents);
  const isPaid = Boolean(payload.isPaid || balanceCents === 0);

  const finalOrder: Order = {
    id: orderId,
    orderNumber: orderNumber.replace(/^AM-/, 'TIF-'),
    customerName: payload.customerName.trim(),
    customerEmail: payload.customerEmail.trim(),
    customerPhone: payload.customerPhone.trim(),
    shippingAddress: payload.shippingAddress.trim(),
    postalCode: payload.postalCode.trim(),
    paymentMethod: payload.paymentMethod,
    status: payload.status || 'Confirmed',
    subtotalCents,
    deliveryCents,
    discountCents,
    advanceCents,
    balanceCents,
    isPaid,
    totalCents,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    items,
    ...payload.attribution,
  };

  if (catalogOrder) {
    const idx = store.orders.findIndex((o) => o.id === catalogOrder!.id);
    if (idx >= 0) store.orders[idx] = finalOrder;
  } else {
    store.orders.unshift(finalOrder);
  }
  return finalOrder;
}

export function updateOrderAdminRecord(
  store: StoreData,
  orderId: string,
  patch: {
    status?: OrderStatus;
    advanceCents?: number;
    courierPartner?: string;
    trackingAwb?: string;
    trackingUrl?: string;
  }
): Order {
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Order not found');
  if (patch.status) order.status = patch.status;
  if (typeof patch.advanceCents === 'number' && Number.isFinite(patch.advanceCents)) {
    const clampedAdv = Math.max(0, Math.min(order.totalCents, Math.round(patch.advanceCents)));
    order.advanceCents = clampedAdv;
    order.balanceCents = Math.max(0, order.totalCents - clampedAdv);
    order.isPaid = order.balanceCents === 0;
  }
  if (typeof patch.courierPartner === 'string') order.courierPartner = patch.courierPartner.trim();
  if (typeof patch.trackingAwb === 'string') order.trackingAwb = patch.trackingAwb.trim();
  if (typeof patch.trackingUrl === 'string') order.trackingUrl = patch.trackingUrl.trim();
  return order;
}

export function deleteOrderRecord(store: StoreData, orderId: string): boolean {
  const idx = store.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return false;
  store.orders.splice(idx, 1);
  return true;
}
