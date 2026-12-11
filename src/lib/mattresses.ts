import type {
  BedSize,
  MattressProduct,
  MattressVariant,
  OrderItem,
  WoodBedProduct,
} from '../types/inventory.ts';

export const DR_WELL_CARE_BASE_URL = 'https://www.drwellcaremattress.com';

const DEFAULT_RECOMMENDED_SLUGS = ['pocket-spring-6', 'natural-latex-6', 'ortho-8'];

export const STANDARD_MATTRESS_DIMENSIONS: Record<string, string> = {
  Single: '75" × 36"',
  Double: '75" × 48"',
  Queen: '75" × 60"',
  King: '75" × 72"',
};

const LEGACY_DIM_SET = new Set(['72x36', '72x48', '78x60', '78x72']);

/** Upgrade legacy 72"/78" standard mattress dimension labels to the 75" standard. */
export function normalizeLegacyMattressDim(sizeOrDim: string, currentDim?: string): string {
  const raw = (currentDim || sizeOrDim).trim();
  const compact = raw.replace(/[^0-9]+/g, 'x').replace(/^x|x$/g, '');
  if (LEGACY_DIM_SET.has(compact)) {
    const key = sizeOrDim.trim();
    if (STANDARD_MATTRESS_DIMENSIONS[key]) return STANDARD_MATTRESS_DIMENSIONS[key];
    if (compact === '72x36') return STANDARD_MATTRESS_DIMENSIONS.Single;
    if (compact === '72x48') return STANDARD_MATTRESS_DIMENSIONS.Double;
    if (compact === '78x60') return STANDARD_MATTRESS_DIMENSIONS.Queen;
    if (compact === '78x72') return STANDARD_MATTRESS_DIMENSIONS.King;
  }
  return raw;
}

export const MATTRESS_CATEGORIES = [
  'Foam Mattress',
  'Spring Mattress',
  'Pocket Spring',
  'Natural Latex Mattress',
  'Ortho Mattress',
] as const;

export type MattressCategory = (typeof MATTRESS_CATEGORIES)[number];

function makeCuratedMattress(spec: {
  slug: string;
  name: string;
  category: MattressCategory;
  thicknessCm: number;
  thicknessLabel: string;
  warrantyYears: number;
  description: string;
  benefits: string[];
  imageUrl: string;
  singlePriceRupees?: number;
  doublePriceRupees?: number;
  queenPriceRupees: number;
  kingPriceRupees: number;
  skuPrefix: string;
}): MattressProduct {
  const singlePriceRupees =
    spec.singlePriceRupees ?? Math.round((spec.queenPriceRupees * 0.6) / 10) * 10;
  const doublePriceRupees =
    spec.doublePriceRupees ?? Math.round((spec.queenPriceRupees * 0.8) / 10) * 10;
  return {
    slug: spec.slug,
    name: spec.name,
    category: spec.category,
    description: spec.description,
    benefits: spec.benefits,
    imageUrl: spec.imageUrl,
    ratingAvg: 4.8,
    ratingCount: 420,
    warrantyYears: spec.warrantyYears,
    thicknessLabel: spec.thicknessLabel,
    variants: [
      {
        size: 'Single',
        dimensions: '75" × 36"',
        thicknessCm: spec.thicknessCm,
        priceRupees: singlePriceRupees,
        mrpRupees: Math.round(singlePriceRupees * 1.25),
        sku: `${spec.skuPrefix}-SG`,
      },
      {
        size: 'Double',
        dimensions: '75" × 48"',
        thicknessCm: spec.thicknessCm,
        priceRupees: doublePriceRupees,
        mrpRupees: Math.round(doublePriceRupees * 1.25),
        sku: `${spec.skuPrefix}-DB`,
      },
      {
        size: 'Queen',
        dimensions: '75" × 60"',
        thicknessCm: spec.thicknessCm,
        priceRupees: spec.queenPriceRupees,
        mrpRupees: Math.round(spec.queenPriceRupees * 1.25),
        sku: `${spec.skuPrefix}-QN`,
      },
      {
        size: 'King',
        dimensions: '75" × 72"',
        thicknessCm: spec.thicknessCm,
        priceRupees: spec.kingPriceRupees,
        mrpRupees: Math.round(spec.kingPriceRupees * 1.25),
        sku: `${spec.skuPrefix}-KG`,
      },
    ],
  };
}

/** Curated mattress catalog combining official Dr Well Care specs/images with 4"/5"/6"/8" thicknesses. */
export const LOCAL_MATTRESS_CATALOG: MattressProduct[] = [
  // 1. Foam Mattress (4", 5", 6")
  makeCuratedMattress({
    slug: 'foam-4',
    name: 'HR Foam — 4"',
    category: 'Foam Mattress',
    thicknessCm: 10,
    thicknessLabel: '4"',
    warrantyYears: 5,
    description: 'High-resilience 4-inch HR foam mattress engineered for firm orthopedic comfort and everyday durability.',
    benefits: ['4" High-Resilience HR Foam', 'Breathable Cotton Quilting', '5-Year Warranty'],
    imageUrl: '/images/mattresses/foam-4.jpg',
    singlePriceRupees: 5100,
    doublePriceRupees: 6800,
    queenPriceRupees: 8500,
    kingPriceRupees: 10200,
    skuPrefix: 'FOAM-4IN',
  }),
  makeCuratedMattress({
    slug: 'foam-5',
    name: 'Mona Lite (Foam) — 5"',
    category: 'Foam Mattress',
    thicknessCm: 13,
    thicknessLabel: '5"',
    warrantyYears: 5,
    description: 'Dr Well Care Mona Lite 5-inch breathable knitted PU foam mattress for balanced everyday sleep.',
    benefits: ['5" Mona Lite Core', 'Netted Breathable Fabric', 'Durable Ortho Support'],
    imageUrl: '/images/mattresses/dwc-mona-lite-5.png',
    singlePriceRupees: 7200,
    doublePriceRupees: 9600,
    queenPriceRupees: 12000,
    kingPriceRupees: 14400,
    skuPrefix: 'FOAM-5IN',
  }),
  makeCuratedMattress({
    slug: 'foam-6',
    name: 'Mona Lite (Foam) — 6"',
    category: 'Foam Mattress',
    thicknessCm: 15,
    thicknessLabel: '6"',
    warrantyYears: 5,
    description: 'Dr Well Care Mona Lite 6-inch orthopedic foam mattress with plush quilted top for deeper support.',
    benefits: ['6" Mona Lite Dual Core', 'Breathable Knitted Fabric', 'Zero Partner Motion'],
    imageUrl: '/images/mattresses/foam-6.jpg',
    singlePriceRupees: 9000,
    doublePriceRupees: 12000,
    queenPriceRupees: 15000,
    kingPriceRupees: 18000,
    skuPrefix: 'FOAM-6IN',
  }),

  // 2. Spring Mattress (6", 8")
  makeCuratedMattress({
    slug: 'spring-6',
    name: 'Spring Mattress — 6"',
    category: 'Spring Mattress',
    thicknessCm: 15,
    thicknessLabel: '6"',
    warrantyYears: 5,
    description: 'Classic 6-inch tempered steel Bonnell coil spring grid with high-resilience comfort quilting.',
    benefits: ['6" Tempered Coil Grid', 'High Airflow Core', '5-Year Warranty'],
    imageUrl: '/images/mattresses/dwc-spring-6.jpg',
    singlePriceRupees: 6999,
    doublePriceRupees: 7499,
    queenPriceRupees: 9499,
    kingPriceRupees: 10999,
    skuPrefix: 'SPR-6IN',
  }),
  makeCuratedMattress({
    slug: 'spring-8',
    name: 'Spring Mattress — 8"',
    category: 'Spring Mattress',
    thicknessCm: 20,
    thicknessLabel: '8"',
    warrantyYears: 5,
    description: 'Hotel-grade 8-inch Euro-top spring mattress combining deep bouncy coils with a plush quilted crown.',
    benefits: ['8" Euro-Top Crown', 'Reinforced Perimeter', '5-Year Warranty'],
    imageUrl: '/images/mattresses/spring-8.jpg',
    singlePriceRupees: 8000,
    doublePriceRupees: 10400,
    queenPriceRupees: 13000,
    kingPriceRupees: 15500,
    skuPrefix: 'SPR-8IN',
  }),

  // 3. Pocket Spring (6")
  makeCuratedMattress({
    slug: 'pocket-spring-6',
    name: 'Luxoria Pocket Spring — 6"',
    category: 'Pocket Spring',
    thicknessCm: 15,
    thicknessLabel: '6"',
    warrantyYears: 10,
    description: 'Dr Well Care Luxoria individually cloth-wrapped 6-inch pocket springs with 2" super-soft comfort top.',
    benefits: ['6" Pocket Spring Core', 'Zero Partner Disturbance', 'Foam Border Edge Support'],
    imageUrl: '/images/mattresses/dwc-luxoria-pocket-6.png',
    singlePriceRupees: 12960,
    doublePriceRupees: 17280,
    queenPriceRupees: 21600,
    kingPriceRupees: 25920,
    skuPrefix: 'PKT-6IN',
  }),

  // 4. Natural Latex Mattress (6", 8")
  makeCuratedMattress({
    slug: 'natural-latex-6',
    name: 'Eco Latex — 6"',
    category: 'Natural Latex Mattress',
    thicknessCm: 15,
    thicknessLabel: '6"',
    warrantyYears: 10,
    description: 'Dr Well Care Eco Latex 6-inch pure pin-core aerated botanical natural latex core for cool spinal alignment.',
    benefits: ['6" 100% Eco Natural Latex', 'Breathable Pin-Core Air', 'Orthopedic Alignment'],
    imageUrl: '/images/mattresses/dwc-natural-latex-6.png',
    singlePriceRupees: 19260,
    doublePriceRupees: 25680,
    queenPriceRupees: 32100,
    kingPriceRupees: 38520,
    skuPrefix: 'LATEX-6IN',
  }),
  makeCuratedMattress({
    slug: 'natural-latex-8',
    name: 'Eco Latex — 8"',
    category: 'Natural Latex Mattress',
    thicknessCm: 20,
    thicknessLabel: '8"',
    warrantyYears: 10,
    description: 'Dr Well Care Eco Latex 8-inch deep botanical natural latex slab offering buoyant cushioning and cool airflow.',
    benefits: ['8" Pure Eco Natural Latex', 'Plush Joint Pressure Relief', 'Zero Chemical Emissions'],
    imageUrl: '/images/mattresses/dwc-natural-latex-8.png',
    singlePriceRupees: 25380,
    doublePriceRupees: 33840,
    queenPriceRupees: 42300,
    kingPriceRupees: 50760,
    skuPrefix: 'LATEX-8IN',
  }),

  // 5. Ortho Mattress (6", 8")
  makeCuratedMattress({
    slug: 'ortho-6',
    name: 'Softy Bond Ortho — 6"',
    category: 'Ortho Mattress',
    thicknessCm: 15,
    thicknessLabel: '6"',
    warrantyYears: 10,
    description: 'Dr Well Care Softy Bond 6-inch orthopedic mattress pairing a 4" high-density rebonded core with 2" super-soft top.',
    benefits: ['4" Rebonded + 2" Super Soft', 'Spinal Support Core', 'Breathable Netted Fabric'],
    imageUrl: '/images/mattresses/dwc-softy-bond-6.png',
    singlePriceRupees: 10440,
    doublePriceRupees: 13920,
    queenPriceRupees: 17400,
    kingPriceRupees: 20880,
    skuPrefix: 'ORTHO-6IN',
  }),
  makeCuratedMattress({
    slug: 'ortho-8',
    name: 'Softy Bond Ortho — 8"',
    category: 'Ortho Mattress',
    thicknessCm: 20,
    thicknessLabel: '8"',
    warrantyYears: 10,
    description: 'Dr Well Care Softy Bond 8-inch orthopedic mattress combining thick high-density rebonded spine support with deep comfort quilting.',
    benefits: ['6" Rebonded + 2" Comfort Top', 'Heavy-Weight Spine Care', 'Zero Partner Disturbance'],
    imageUrl: '/images/mattresses/ortho-8.jpg',
    singlePriceRupees: 14166,
    doublePriceRupees: 18888,
    queenPriceRupees: 23610,
    kingPriceRupees: 28332,
    skuPrefix: 'ORTHO-8IN',
  }),
];

export function mapCotSizeToMattressSize(sizeLabel: BedSize): string {
  switch (sizeLabel) {
    case 'Single':
      return 'Single';
    case 'Diwan':
    case 'Double':
      return 'Double';
    case 'Queen':
    case 'Triple':
      return 'Queen';
    case 'King':
    case 'Five Seater':
    case 'Super King':
      return 'King';
  }
}

export function recommendedMattressDimension(
  cotSize: BedSize,
  customDim?: string
): {
  size: string;
  dim: string;
  label: string;
} {
  const defaults = (() => {
    switch (cotSize) {
      case 'Single':
        return { size: 'Single', dim: '75x36', label: '75" × 36"' };
      case 'Diwan':
      case 'Double':
        return { size: 'Double', dim: '75x48', label: '75" × 48"' };
      case 'Queen':
      case 'Triple':
        return { size: 'Queen', dim: '75x60', label: '75" × 60"' };
      case 'King':
      case 'Five Seater':
        return { size: 'King', dim: '75x72', label: '75" × 72"' };
      case 'Super King':
        return { size: 'King', dim: '84x72', label: '84" × 72"' };
    }
  })();

  const trimmed = normalizeLegacyMattressDim(defaults.size, customDim);
  if (!customDim?.trim() || !trimmed) return defaults;

  const nums = trimmed.match(/\d+/g);
  const compact = nums && nums.length >= 2 ? `${nums[0]}x${nums[1]}` : trimmed.replace(/[^0-9x×*]+/gi, '').replace(/[×*]/g, 'x');
  return {
    size: defaults.size,
    dim: compact || defaults.dim,
    label: trimmed,
  };
}

export function matchMattressVariant(
  mattress: MattressProduct,
  cotSize: BedSize
): MattressVariant | null {
  if (!mattress.variants || mattress.variants.length === 0) return null;
  const target = mapCotSizeToMattressSize(cotSize).toLowerCase();
  return (
    mattress.variants.find((v) => v.size.toLowerCase() === target) ||
    mattress.variants.find((v) => v.size.toLowerCase() === 'queen') ||
    mattress.variants[0]
  );
}

export function resolveSuggestedMattresses(
  product: Pick<WoodBedProduct, 'suggestedMattressSlugs'>,
  catalog: MattressProduct[],
  limit = 3
): MattressProduct[] {
  if (!Array.isArray(catalog) || catalog.length === 0) return [];
  const configured = Array.isArray(product.suggestedMattressSlugs)
    ? product.suggestedMattressSlugs
    : [];
  if (configured.length > 0) {
    const bySlug = new Map(catalog.map((m) => [m.slug, m]));
    const picked = configured
      .map((s) => bySlug.get(s))
      .filter((m): m is MattressProduct => Boolean(m));
    if (picked.length > 0) return picked.slice(0, limit);
  }
  const defaults = DEFAULT_RECOMMENDED_SLUGS.map((slug) =>
    catalog.find((m) => m.slug === slug)
  ).filter((m): m is MattressProduct => Boolean(m));
  return (defaults.length > 0 ? defaults : catalog).slice(0, limit);
}

export function mattressExternalUrl(slug: string, cotSize?: BedSize, customDim?: string): string {
  const base = `${DR_WELL_CARE_BASE_URL}/products/${encodeURIComponent(slug)}`;
  if (!cotSize) return base;
  const rec = recommendedMattressDimension(cotSize, customDim);
  return `${base}?size=${encodeURIComponent(rec.size)}&dim=${encodeURIComponent(rec.dim)}`;
}

/** Resolve thumbnail URL for either a solid wood cot or a paired Dr. Well Care mattress order item. */
export function resolveOrderItemImage(
  item: Pick<OrderItem, 'productId' | 'variantId' | 'productName' | 'imageUrl' | 'mattressSlug' | 'woodChoice'>,
  products: WoodBedProduct[],
  mattresses: MattressProduct[] = []
): string {
  if (item.imageUrl) return item.imageUrl;

  const cotMatch =
    products.find((p) => p.id === item.productId) ||
    products.find((p) => p.variants.some((v) => v.id === item.variantId));
  if (cotMatch) {
    return cotMatch.imageUrl || cotMatch.teakImageUrl || cotMatch.mahoganyImageUrl || '/logo.png';
  }

  const slugFromId = item.productId?.startsWith('dwc-') ? item.productId.slice(4) : '';
  const targetSlug = item.mattressSlug || slugFromId;
  const mattressMatch =
    (targetSlug ? mattresses.find((m) => m.slug === targetSlug) : undefined) ||
    mattresses.find((m) =>
      item.productName.toLowerCase().includes(m.name.toLowerCase())
    );
  if (mattressMatch?.imageUrl) return mattressMatch.imageUrl;

  return '/logo.png';
}
