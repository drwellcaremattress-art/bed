import type {
  BedSize,
  MattressProduct,
  MattressVariant,
  OrderItem,
  WoodBedProduct,
} from '../types/inventory.ts';

export const DR_WELL_CARE_BASE_URL = 'https://www.drwellcaremattress.com';

const DEFAULT_RECOMMENDED_SLUGS = ['luxoria', 'ecolatex-6', 'memory-dump-8'];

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

export function mattressExternalUrl(slug: string): string {
  return `${DR_WELL_CARE_BASE_URL}/products/${encodeURIComponent(slug)}`;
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
    if (item.woodChoice === 'Magakani Wood' && cotMatch.magakaniImageUrl) {
      return cotMatch.magakaniImageUrl;
    }
    return cotMatch.teakImageUrl || cotMatch.imageUrl;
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
