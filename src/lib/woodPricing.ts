import {
  normalizeBedCollection,
  type BedSize,
  type BedVariant,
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
      Single: 3200000,
      Diwan: 3600000,
      Queen: 4000000,
      King: 4200000,
      'Super King': 4600000,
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
      Single: 2600000,
      Diwan: 2900000,
      Queen: 3300000,
      King: 3600000,
      'Super King': 3900000,
    },
  },
};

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
  Queen: 2,
  King: 3,
  'Super King': 4,
};

/** Display friendly size name (shows 'Double' for 'Diwan'). */
export function formatSizeDisplayLabel(size: BedSize): string {
  return size === 'Diwan' ? 'Double' : size;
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
    | 'galleryImages'
    | 'teakGalleryImages'
    | 'mahoganyGalleryImages'
  >
): string[] {
  const ordered = [
    product.imageUrl,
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
      return { feetLabel: '4 ft Bed', dimLabel: '75" × 48"', centerBarsText: 'No Center Bar' };
    case 'Queen':
      return { feetLabel: '5 ft Bed', dimLabel: '75" × 60"', centerBarsText: '1 Center Bar' };
    case 'King':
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
