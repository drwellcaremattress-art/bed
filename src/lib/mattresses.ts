import type {
  BedSize,
  MattressProduct,
  MattressVariant,
  OrderItem,
  WoodBedProduct,
} from '../types/inventory.ts';

export const DR_WELL_CARE_BASE_URL = 'https://www.drwellcaremattress.com';

const DEFAULT_RECOMMENDED_SLUGS = ['luxoria', 'ecolatex-6', 'memory-dump-8'];

function makeCuratedMattress(spec: {
  slug: string;
  name: string;
  category: 'Foam Mattress' | 'Spring Mattress' | 'Pocket Spring Mattress' | 'Latex Mattress';
  thicknessCm: number;
  thicknessLabel: string;
  warrantyYears: number;
  description: string;
  benefits: string[];
  imageUrl: string;
  queenPriceRupees: number;
  kingPriceRupees: number;
  skuPrefix: string;
}): MattressProduct {
  const singlePriceRupees = Math.round((spec.queenPriceRupees * 0.6) / 10) * 10;
  const doublePriceRupees = Math.round((spec.queenPriceRupees * 0.8) / 10) * 10;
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
        dimensions: '72" × 36"',
        thicknessCm: spec.thicknessCm,
        priceRupees: singlePriceRupees,
        mrpRupees: Math.round(singlePriceRupees * 1.2),
        sku: `${spec.skuPrefix}-SG`,
      },
      {
        size: 'Double',
        dimensions: '72" × 48"',
        thicknessCm: spec.thicknessCm,
        priceRupees: doublePriceRupees,
        mrpRupees: Math.round(doublePriceRupees * 1.2),
        sku: `${spec.skuPrefix}-DB`,
      },
      {
        size: 'Queen',
        dimensions: '78" × 60"',
        thicknessCm: spec.thicknessCm,
        priceRupees: spec.queenPriceRupees,
        mrpRupees: Math.round(spec.queenPriceRupees * 1.2),
        sku: `${spec.skuPrefix}-QN`,
      },
      {
        size: 'King',
        dimensions: '78" × 72"',
        thicknessCm: spec.thicknessCm,
        priceRupees: spec.kingPriceRupees,
        mrpRupees: Math.round(spec.kingPriceRupees * 1.2),
        sku: `${spec.skuPrefix}-KG`,
      },
    ],
  };
}

/** Curated in-house paired mattress catalog across Single, Double, Queen & King sizes. */
export const LOCAL_MATTRESS_CATALOG: MattressProduct[] = [
  // 1. Foam Mattress
  makeCuratedMattress({
    slug: 'mona-softy',
    name: 'Mona Softy',
    category: 'Foam Mattress',
    thicknessCm: 15,
    thicknessLabel: '6 Inch',
    warrantyYears: 7,
    description: 'Plush soft-feel multi-density foam core engineered for breathable everyday comfort.',
    benefits: ['Plush Soft Comfort', 'Breathable Quilted Knit', 'All Standard Sizes'],
    imageUrl: 'https://res.cloudinary.com/m1dy2af4/image/upload/v1785309266/file_sikimv.png',
    queenPriceRupees: 15840,
    kingPriceRupees: 19008,
    skuPrefix: 'MONA-SOFTY',
  }),
  makeCuratedMattress({
    slug: 'mona-lite',
    name: 'Mona Lite',
    category: 'Foam Mattress',
    thicknessCm: 12,
    thicknessLabel: '5 Inch',
    warrantyYears: 5,
    description: 'Lightweight responsive PU foam mattress offering balanced support and great value.',
    benefits: ['Light & Flip-Friendly', 'Balanced Firmness', 'Zero Sagging Core'],
    imageUrl: 'https://res.cloudinary.com/m1dy2af4/image/upload/v1785320545/file_vqwkha.png',
    queenPriceRupees: 12000,
    kingPriceRupees: 14400,
    skuPrefix: 'MONA-LITE',
  }),
  makeCuratedMattress({
    slug: 'memory-dump-8',
    name: 'Memory Dumb',
    category: 'Foam Mattress',
    thicknessCm: 20,
    thicknessLabel: '8 Inch',
    warrantyYears: 10,
    description: 'Deep 8-inch cooling gel memory foam top layer with contouring ortho pressure relief.',
    benefits: ['Cooling Gel Memory Foam', 'Contour Pressure Relief', 'Zero Partner Motion'],
    imageUrl: 'https://res.cloudinary.com/m1dy2af4/image/upload/v1785309276/file_tzxmrk.png',
    queenPriceRupees: 26400,
    kingPriceRupees: 31680,
    skuPrefix: 'MEM-DUMB',
  }),
  // 2. Spring Mattress
  makeCuratedMattress({
    slug: 'bonnell-spring',
    name: 'Bonnell Spring',
    category: 'Spring Mattress',
    thicknessCm: 15,
    thicknessLabel: '6 Inch',
    warrantyYears: 7,
    description: 'Classic tempered-steel Bonnell coil grid paired with cushioned high-resilience border foam.',
    benefits: ['Hourglass Tempered Coils', 'Edge-to-Edge Stability', 'High Airflow Core'],
    imageUrl: 'https://res.cloudinary.com/m1dy2af4/image/upload/v1785309251/file_haqtcw.png',
    queenPriceRupees: 14500,
    kingPriceRupees: 17500,
    skuPrefix: 'BONNELL-SPR',
  }),
  makeCuratedMattress({
    slug: 'euro-top',
    name: 'Euro Top',
    category: 'Spring Mattress',
    thicknessCm: 20,
    thicknessLabel: '8 Inch',
    warrantyYears: 10,
    description: 'Plush flush-stitched Euro-top comfort layer bonded over reinforced heavy-gauge spring coils.',
    benefits: ['Plush Euro-Top Cushion', 'Flush Edge Finish', 'Heavy-Gauge Coil Base'],
    imageUrl: 'https://res.cloudinary.com/m1dy2af4/image/upload/v1785320065/file_oago8b.png',
    queenPriceRupees: 18500,
    kingPriceRupees: 22200,
    skuPrefix: 'EURO-TOP',
  }),
  // 3. Pocket Spring Mattress
  makeCuratedMattress({
    slug: 'luxoria',
    name: 'Luxoria',
    category: 'Pocket Spring Mattress',
    thicknessCm: 20,
    thicknessLabel: '8 Inch',
    warrantyYears: 10,
    description: 'Individually fabric-wrapped pocketed springs for zero partner disturbance and hotel-grade plushness.',
    benefits: ['Zero Partner Disturbance', 'Independent Pocket Coils', '5-Zone Lumbar Support'],
    imageUrl: 'https://res.cloudinary.com/m1dy2af4/image/upload/v1785309270/file_ljyz2d.png',
    queenPriceRupees: 21600,
    kingPriceRupees: 25920,
    skuPrefix: 'LUXORIA-PS',
  }),
  // 4. Latex Mattress
  makeCuratedMattress({
    slug: 'ecolatex-6',
    name: 'Eco Latex',
    category: 'Latex Mattress',
    thicknessCm: 15,
    thicknessLabel: '6 Inch',
    warrantyYears: 10,
    description: 'Pin-core breathable natural latex core delivering cool, hypoallergenic spinal alignment.',
    benefits: ['Pin-Core Natural Latex', 'Naturally Cool & Breathable', 'Hypoallergenic Core'],
    imageUrl: 'https://res.cloudinary.com/m1dy2af4/image/upload/v1785320926/file_lmoa9w.png',
    queenPriceRupees: 20160,
    kingPriceRupees: 24192,
    skuPrefix: 'ECO-LATEX',
  }),
  makeCuratedMattress({
    slug: 'lax-o-bond-6',
    name: 'Lax-o-Bond',
    category: 'Latex Mattress',
    thicknessCm: 15,
    thicknessLabel: '6 Inch',
    warrantyYears: 10,
    description: 'Natural latex comfort crown fused onto high-density orthopaedic rebonded support base.',
    benefits: ['Latex + Ortho Bonded Base', 'Dual-Zone Firm Support', '10-Year Sag Protection'],
    imageUrl: 'https://res.cloudinary.com/m1dy2af4/image/upload/v1785319735/file_rygq53.png',
    queenPriceRupees: 24300,
    kingPriceRupees: 29160,
    skuPrefix: 'LAXO-BOND',
  }),
];

export const MATTRESS_CATEGORIES: Array<
  'Foam Mattress' | 'Spring Mattress' | 'Pocket Spring Mattress' | 'Latex Mattress'
> = ['Foam Mattress', 'Spring Mattress', 'Pocket Spring Mattress', 'Latex Mattress'];

export function mapCotSizeToMattressSize(sizeLabel: BedSize): string {
  switch (sizeLabel) {
    case 'Single':
      return 'Single';
    case 'Diwan':
      return 'Double';
    case 'Queen':
      return 'Queen';
    case 'King':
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
        return { size: 'Single', dim: '72x36', label: '72" × 36"' };
      case 'Diwan':
        return { size: 'Double', dim: '72x48', label: '72" × 48"' };
      case 'Queen':
        return { size: 'Queen', dim: '78x60', label: '78" × 60"' };
      case 'King':
        return { size: 'King', dim: '78x72', label: '78" × 72"' };
      case 'Super King':
        return { size: 'King', dim: '84x72', label: '84" × 72"' };
    }
  })();

  const trimmed = (customDim || '').trim();
  if (!trimmed) return defaults;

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
