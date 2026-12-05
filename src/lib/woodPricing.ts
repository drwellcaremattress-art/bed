import type { BedSize, BedVariant, PlatformChoice, WoodBedProduct, WoodChoice } from '../types/inventory.ts';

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
  'Magakani Wood': {
    label: 'Magakani Wood',
    speciesTitle: 'Magakani Wood (Seasoned Mahogany)',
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
  if (lower.includes('mahogany') || lower.includes('magakani')) {
    return 'Magakani Wood';
  }
  return 'Teak Wood';
}

export function normalizeWoodChoice(raw: unknown, fallbackSpecies = ''): WoodChoice {
  if (raw === 'Teak Wood' || raw === 'Magakani Wood') return raw;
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
  product: Pick<WoodBedProduct, 'teakFullWoodExtraCents' | 'magakaniFullWoodExtraCents'>,
  woodChoice: WoodChoice
): number {
  if (woodChoice === 'Teak Wood') {
    return typeof product.teakFullWoodExtraCents === 'number'
      ? product.teakFullWoodExtraCents
      : WOOD_OPTIONS['Teak Wood'].fullWoodExtraCents;
  }
  return typeof product.magakaniFullWoodExtraCents === 'number'
    ? product.magakaniFullWoodExtraCents
    : WOOD_OPTIONS['Magakani Wood'].fullWoodExtraCents;
}

export function getVariantsForWood(product: WoodBedProduct, woodChoice: WoodChoice): BedVariant[] {
  const matched = product.variants.filter((v) => v.woodChoice === woodChoice);
  if (matched.length > 0) return matched;
  return product.variants.filter((v) => !v.woodChoice);
}

export function computeProductVariantPriceCents(
  product: Pick<WoodBedProduct, 'teakFullWoodExtraCents' | 'magakaniFullWoodExtraCents'>,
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
  product: Pick<WoodBedProduct, 'imageUrl' | 'teakImageUrl' | 'magakaniImageUrl'>,
  woodChoice: WoodChoice
): string {
  if (woodChoice === 'Teak Wood') {
    return product.teakImageUrl || product.imageUrl;
  }
  return product.magakaniImageUrl || product.imageUrl;
}

export function resolveWoodMedia(
  product: Pick<
    WoodBedProduct,
    | 'imageUrl'
    | 'teakImageUrl'
    | 'teakGalleryImages'
    | 'teakVideoUrl'
    | 'magakaniImageUrl'
    | 'magakaniGalleryImages'
    | 'magakaniVideoUrl'
    | 'galleryImages'
    | 'videoUrl'
  >,
  woodChoice: WoodChoice
): { mainImage: string; galleryImages: string[]; videoUrl?: string } {
  if (woodChoice === 'Teak Wood') {
    return {
      mainImage: product.teakImageUrl || product.imageUrl,
      galleryImages: product.teakGalleryImages ?? product.galleryImages ?? [],
      videoUrl: product.teakVideoUrl ?? product.videoUrl,
    };
  }
  return {
    mainImage: product.magakaniImageUrl || product.imageUrl,
    galleryImages: product.magakaniGalleryImages ?? product.galleryImages ?? [],
    videoUrl: product.magakaniVideoUrl ?? product.videoUrl,
  };
}
