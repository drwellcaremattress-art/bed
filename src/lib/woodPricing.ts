import {
  normalizeBedCollection,
  type BedSize,
  type BedVariant,
  type HybridLegChoice,
  type PlatformChoice,
  type WoodBedProduct,
  type WoodChoice,
} from '../types/inventory.ts';

export interface WoodSpecInfo {
  label: WoodChoice;
  speciesTitle: string;
  origin: string;
  finish: string;
  grainNote: string;
  fullWoodExtraCents: number;
  basePricesCents: Record<BedSize, number>;
}

export const WOOD_OPTIONS: Record<WoodChoice, WoodSpecInfo> = {
  'Teak Wood': {
    label: 'Teak Wood',
    speciesTitle: 'Teak Wood (Burma Thekku)',
    origin: 'Pollachi & Burma-Grade Seasoned Timber',
    finish: 'Natural Hand-Rubbed Teak Oil & Beeswax',
    grainNote: 'High natural silica & oil content; naturally termite-resistant with warm golden grain.',
    fullWoodExtraCents: 1200000, // +₹12,000 extra
    basePricesCents: {
      Single: 1400000,
      Diwan: 1900000,
      Double: 1900000,
      Triple: 2100000,
      Queen: 2100000,
      King: 2400000,
      'Five Seater': 2400000,
      'Super King': 2800000,
    },
  },
  'Mahogany Wood': {
    label: 'Mahogany Wood',
    speciesTitle: 'Mahogany Wood (Seasoned South Indian)',
    origin: 'South Indian Kiln-Seasoned Mahogany',
    finish: 'Deep Satin Walnut-Mahogany Lacquer',
    grainNote: 'Dense straight-to-interlocked grain with rich reddish-brown sheen and crisp carving hold.',
    fullWoodExtraCents: 1000000, // +₹10,000 extra
    basePricesCents: {
      Single: 1400000,
      Diwan: 1900000,
      Double: 1900000,
      Triple: 2100000,
      Queen: 2100000,
      King: 2400000,
      'Five Seater': 2400000,
      'Super King': 2800000,
    },
  },
};

export interface HybridLegOptionInfo {
  id: HybridLegChoice;
  label: string;
  shortSpec: string;
  warrantyYears: number;
  pricesCents: Record<'Single' | 'Diwan' | 'Double' | 'Queen' | 'King', number>;
}

export const HYBRID_LEG_OPTIONS: Record<HybridLegChoice, HybridLegOptionInfo> = {
  '4x4 Leg (PH Top)': {
    id: '4x4 Leg (PH Top)',
    label: '4" × 4" Leg (PH Top)',
    shortSpec: '5-Yr Warranty · Heavy 4×4 Post with PH Top',
    warrantyYears: 5,
    pricesCents: {
      Single: 1550000,
      Diwan: 1850000,
      Double: 1850000,
      Queen: 1950000,
      King: 2200000,
    },
  },
  '4x3 Leg': {
    id: '4x3 Leg',
    label: '4" × 3" Leg',
    shortSpec: '5-Yr Warranty · Classic 4×3 Post Frame',
    warrantyYears: 5,
    pricesCents: {
      Single: 1300000,
      Diwan: 1600000,
      Double: 1600000,
      Queen: 1750000,
      King: 2100000,
    },
  },
};

export function normalizeHybridLegChoice(raw?: string): HybridLegChoice {
  return raw === '4x3 Leg' ? '4x3 Leg' : '4x4 Leg (PH Top)';
}

export function computeHybridLegPriceCents(
  sizeLabel: BedSize,
  legChoice: HybridLegChoice,
  fallbackCents = 1300000,
  product?: Pick<WoodBedProduct, 'hybrid4x4PricesCents' | 'hybrid4x3PricesCents'>
): number {
  const normalized = normalizeHybridLegChoice(legChoice);
  const customMap =
    normalized === '4x4 Leg (PH Top)'
      ? product?.hybrid4x4PricesCents
      : product?.hybrid4x3PricesCents;
  if (customMap) {
    const direct = customMap[sizeLabel];
    if (typeof direct === 'number' && direct > 0) return direct;
    if (sizeLabel === 'Double' && typeof customMap.Diwan === 'number' && customMap.Diwan > 0) {
      return customMap.Diwan;
    }
    if (sizeLabel === 'Diwan' && typeof customMap.Double === 'number' && customMap.Double > 0) {
      return customMap.Double;
    }
  }
  const prices = HYBRID_LEG_OPTIONS[normalized].pricesCents as Partial<
    Record<BedSize, number>
  >;
  return prices[sizeLabel] ?? fallbackCents;
}

export function computeHybridLegPriceRangeText(
  product: Pick<WoodBedProduct, 'hybrid4x4PricesCents' | 'hybrid4x3PricesCents'> & {
    variants: Array<Pick<BedVariant, 'sizeLabel' | 'priceCents'>>;
  },
  legChoice: HybridLegChoice
): string {
  const sizes: BedSize[] =
    product.variants && product.variants.length > 0
      ? product.variants.map((v) => v.sizeLabel)
      : ['Single', 'Diwan', 'Queen', 'King'];
  const vals = sizes.map((sz, idx) =>
    computeHybridLegPriceCents(
      sz,
      legChoice,
      product.variants?.[idx]?.priceCents ?? 1300000,
      product
    )
  );
  const minCents = Math.min(...vals);
  const maxCents = Math.max(...vals);
  const fmt = (c: number) => `₹${Math.round(c / 100).toLocaleString('en-IN')}`;
  return minCents === maxCents ? fmt(minCents) : `${fmt(minCents)} – ${fmt(maxCents)}`;
}

export function defaultWoodForProduct(woodSpecies: string): WoodChoice {
  const lower = (woodSpecies || '').toLowerCase();
  if (lower.includes('mahogany') || lower.includes('magakani') || lower.includes('mahagani')) {
    return 'Mahogany Wood';
  }
  return 'Teak Wood';
}

export function normalizeWoodChoice(raw: unknown, fallbackSpecies = ''): WoodChoice {
  if (raw === 'Teak Wood' || raw === 'Mahogany Wood') return raw;
  if (typeof raw === 'string' && /magakani|mahagani|mahogany/i.test(raw)) return 'Mahogany Wood';
  return defaultWoodForProduct(fallbackSpecies);
}

export function normalizePlatformChoice(raw: unknown): PlatformChoice {
  return raw === 'Full Solid Wood' ? 'Full Solid Wood' : 'Plywood Platform';
}

export function computeWoodPlatformPriceCents(
  sizeLabel: BedSize,
  woodChoice: WoodChoice,
  platformChoice: PlatformChoice
): number {
  const spec = WOOD_OPTIONS[woodChoice];
  const base = spec.basePricesCents[sizeLabel] ?? spec.basePricesCents.Queen;
  return base + (platformChoice === 'Full Solid Wood' ? spec.fullWoodExtraCents : 0);
}

export function getFullWoodExtraCents(
  product: Pick<WoodBedProduct, 'teakFullWoodExtraCents' | 'mahoganyFullWoodExtraCents'>,
  woodChoice: WoodChoice
): number {
  if (woodChoice === 'Teak Wood') {
    return typeof product.teakFullWoodExtraCents === 'number'
      ? product.teakFullWoodExtraCents
      : WOOD_OPTIONS['Teak Wood'].fullWoodExtraCents;
  }
  return typeof product.mahoganyFullWoodExtraCents === 'number'
    ? product.mahoganyFullWoodExtraCents
    : WOOD_OPTIONS['Mahogany Wood'].fullWoodExtraCents;
}

const SIZE_SORT_ORDER: Record<BedSize, number> = {
  Single: 0,
  Diwan: 1,
  Double: 1,
  Queen: 2,
  Triple: 2,
  King: 3,
  'Five Seater': 3,
  'Super King': 4,
};

/** Display friendly size or seating name by collection ('Diwan' -> 'Double', Recliners show seating labels). */
export function formatSizeDisplayLabel(size: BedSize, collection?: string): string {
  if (collection && normalizeBedCollection(collection) === 'Recliner') {
    if (size === 'Single') return 'Single';
    if (size === 'Diwan' || size === 'Double') return 'Double';
    if (size === 'Queen' || size === 'Triple') return 'Triple';
    return 'Five Seater';
  }
  return size === 'Diwan' ? 'Double' : size;
}

/** Secondary subtitle shown next to variant option ('1-Seater' for Recliners, cot dims for cots). */
export function getVariantOptionBadge(size: BedSize, collection?: string): string {
  const col = collection ? normalizeBedCollection(collection) : undefined;
  if (col === 'Recliner') {
    if (size === 'Single') return '1-Seater';
    if (size === 'Diwan' || size === 'Double') return '2-Seater';
    if (size === 'Queen' || size === 'Triple') return '3-Seater';
    return '5-Seater';
  }
  if (col === 'Upholstery Sofa') {
    if (size === 'Diwan' || size === 'Double') return '2-Seater';
    if (size === 'Queen' || size === 'Triple') return '3-Seater';
  }
  return getFeetWidthGroup(size).dimLabel;
}

export function sortVariantsBySize(variants: BedVariant[]): BedVariant[] {
  return [...variants].sort(
    (a, b) => (SIZE_SORT_ORDER[a.sizeLabel] ?? 99) - (SIZE_SORT_ORDER[b.sizeLabel] ?? 99)
  );
}

export function getVariantsForWood(product: WoodBedProduct, woodChoice: WoodChoice): BedVariant[] {
  if (normalizeBedCollection(product.collection) !== 'Solid') {
    const bySize = new Map<BedSize, BedVariant>();
    for (const v of product.variants) {
      if (!bySize.has(v.sizeLabel)) {
        bySize.set(v.sizeLabel, v);
      }
    }
    return sortVariantsBySize(Array.from(bySize.values()));
  }
  const matched = product.variants.filter((v) => v.woodChoice === woodChoice);
  if (matched.length > 0) return sortVariantsBySize(matched);
  return sortVariantsBySize(product.variants.filter((v) => !v.woodChoice));
}

export function computeProductVariantPriceCents(
  product: Pick<WoodBedProduct, 'teakFullWoodExtraCents' | 'mahoganyFullWoodExtraCents'>,
  variant: Pick<BedVariant, 'sizeLabel' | 'woodChoice' | 'priceCents'>,
  woodChoice: WoodChoice,
  platformChoice: PlatformChoice
): number {
  const base =
    variant.woodChoice === woodChoice
      ? variant.priceCents
      : computeWoodPlatformPriceCents(variant.sizeLabel, woodChoice, 'Plywood Platform');
  const extra =
    platformChoice === 'Full Solid Wood' ? getFullWoodExtraCents(product, woodChoice) : 0;
  return base + extra;
}

export function resolveWoodImageUrl(
  product: Pick<WoodBedProduct, 'imageUrl' | 'teakImageUrl' | 'mahoganyImageUrl'>,
  _woodChoice?: WoodChoice
): string {
  return product.imageUrl || product.teakImageUrl || product.mahoganyImageUrl || '';
}

export function resolveHybridLegImageUrl(
  product: Pick<
    WoodBedProduct,
    'imageUrl' | 'hybrid4x4ImageUrl' | 'hybrid4x3ImageUrl' | 'galleryImages'
  >,
  legChoice: HybridLegChoice
): string {
  if (legChoice === '4x3 Leg') {
    return (
      product.hybrid4x3ImageUrl?.trim() ||
      product.galleryImages?.[0]?.trim() ||
      product.imageUrl ||
      ''
    );
  }
  return product.hybrid4x4ImageUrl?.trim() || product.imageUrl || '';
}

export function resolveSolidPlatformImageUrl(
  product: Pick<
    WoodBedProduct,
    'imageUrl' | 'plywoodPlatformImageUrl' | 'fullSolidWoodImageUrl' | 'galleryImages' | 'teakImageUrl'
  >,
  platformChoice: PlatformChoice
): string {
  if (platformChoice === 'Full Solid Wood') {
    return (
      product.fullSolidWoodImageUrl?.trim() ||
      product.galleryImages?.[0]?.trim() ||
      product.imageUrl ||
      product.teakImageUrl ||
      ''
    );
  }
  return (
    product.plywoodPlatformImageUrl?.trim() ||
    product.imageUrl ||
    product.teakImageUrl ||
    ''
  );
}

export function resolveWoodMedia(
  product: Pick<
    WoodBedProduct,
    | 'imageUrl'
    | 'teakImageUrl'
    | 'teakGalleryImages'
    | 'teakVideoUrl'
    | 'mahoganyImageUrl'
    | 'mahoganyGalleryImages'
    | 'mahoganyVideoUrl'
    | 'galleryImages'
    | 'videoUrl'
  >,
  _woodChoice?: WoodChoice
): { mainImage: string; galleryImages: string[]; videoUrl?: string } {
  return {
    mainImage: product.imageUrl || product.teakImageUrl || product.mahoganyImageUrl || '',
    galleryImages: (product.galleryImages?.length
      ? product.galleryImages
      : product.teakGalleryImages?.length
        ? product.teakGalleryImages
        : product.mahoganyGalleryImages) ?? [],
    videoUrl: product.videoUrl || product.teakVideoUrl || product.mahoganyVideoUrl,
  };
}

/** Collect all unique image URLs for a product, with the active primary image first. */
export function collectProductPhotos(
  product: Pick<
    WoodBedProduct,
    | 'imageUrl'
    | 'teakImageUrl'
    | 'mahoganyImageUrl'
    | 'hybrid4x4ImageUrl'
    | 'hybrid4x3ImageUrl'
    | 'plywoodPlatformImageUrl'
    | 'fullSolidWoodImageUrl'
    | 'galleryImages'
    | 'teakGalleryImages'
    | 'mahoganyGalleryImages'
  >
): string[] {
  const ordered = [
    product.imageUrl,
    product.hybrid4x4ImageUrl,
    product.hybrid4x3ImageUrl,
    product.plywoodPlatformImageUrl,
    product.fullSolidWoodImageUrl,
    product.teakImageUrl,
    product.mahoganyImageUrl,
    ...(product.galleryImages ?? []),
    ...(product.teakGalleryImages ?? []),
    ...(product.mahoganyGalleryImages ?? []),
  ];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of ordered) {
    const clean = (raw || '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }
  return result;
}

/** Map cot size label to display width group, cot dimensions, and center support bar count. */
export function getFeetWidthGroup(size: BedSize): {
  feetLabel: string;
  dimLabel: string;
  centerBarsText: string;
} {
  switch (size) {
    case 'Single':
      return { feetLabel: '3 ft Bed', dimLabel: '75" × 36"', centerBarsText: 'No Center Bar' };
    case 'Diwan':
    case 'Double':
      return { feetLabel: '4 ft Bed', dimLabel: '75" × 48"', centerBarsText: 'No Center Bar' };
    case 'Queen':
    case 'Triple':
      return { feetLabel: '5 ft Bed', dimLabel: '75" × 60"', centerBarsText: '1 Center Bar' };
    case 'King':
    case 'Five Seater':
    case 'Super King':
    default:
      return {
        feetLabel: size === 'Super King' ? '6.5 ft Bed' : '6 ft Bed',
        dimLabel: size === 'Super King' ? '84" × 78"' : '75" × 72"',
        centerBarsText: '2 Center Bars',
      };
  }
}

/** Promote nextPrimary to imageUrl while keeping the old primary cleanly in galleryImages. */
export function promotePrimaryImage(
  currentPrimary: string,
  currentGallery: string[],
  nextPrimary: string
): { imageUrl: string; galleryImages: string[] } {
  const cleanNext = nextPrimary.trim();
  const cleanPrev = currentPrimary.trim();
  if (!cleanNext || cleanNext === cleanPrev) {
    return {
      imageUrl: cleanPrev,
      galleryImages: currentGallery.filter((u) => u.trim() && u.trim() !== cleanPrev),
    };
  }
  const seen = new Set<string>([cleanNext]);
  const nextGallery: string[] = [];
  for (const candidate of [cleanPrev, ...currentGallery]) {
    const clean = candidate.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    nextGallery.push(clean);
  }
  return { imageUrl: cleanNext, galleryImages: nextGallery };
}
