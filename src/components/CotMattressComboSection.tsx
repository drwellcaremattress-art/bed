import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  Check,
  Crown,
  Layers,
  Leaf,
  ShoppingCart,
  Tag,
  Waves,
  X,
} from 'lucide-react';
import {
  LOCAL_MATTRESS_CATALOG,
  MATTRESS_CATEGORIES,
  matchMattressVariant,
} from '../lib/mattresses.ts';
import { formatCurrency } from '../lib/storeApi.ts';
import {
  computeProductVariantPriceCents,
  computeWoodPlatformPriceCents,
  defaultWoodForProduct,
} from '../lib/woodPricing.ts';
import {
  normalizeBedCollection,
  type BedCollection,
  type BedSize,
  type BedVariant,
  type MattressProduct,
  type MattressVariant,
  type WoodBedProduct,
} from '../types/inventory.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface CotMattressComboSectionProps {
  products: WoodBedProduct[];
  mattresses?: MattressProduct[];
  defaultName?: string;
  defaultPhone?: string;
  onAddComboToCart?: (params: {
    product: WoodBedProduct;
    variant: BedVariant;
    mattress: MattressProduct;
    mattressVariant: MattressVariant;
    size: BedSize;
  }) => void;
}

const COT_TYPE_CARDS: Array<{ id: BedCollection; label: string; image: string }> = [
  { id: 'Hybrid', label: 'Hybrid Wood Cot', image: '/images/hybrid-wood.jpg' },
  { id: 'Solid', label: 'Solid Wood Cot', image: '/images/solid-wood.jpg' },
];

const SIZE_CHOICES: Array<{ id: BedSize; label: string; dim: string }> = [
  { id: 'Single', label: 'Single', dim: '72" × 36"' },
  { id: 'Diwan', label: 'Double', dim: '72" × 48"' },
  { id: 'Queen', label: 'Queen', dim: '78" × 60"' },
  { id: 'King', label: 'King', dim: '78" × 72"' },
];

function getMattressCategoryIcon(cat: (typeof MATTRESS_CATEGORIES)[number]) {
  switch (cat) {
    case 'Foam Mattress':
      return Waves;
    case 'Spring Mattress':
    case 'Pocket Spring Mattress':
      return Layers;
    case 'Latex Mattress':
      return Leaf;
  }
}

/** Pill step header matching the orange-number + deep-emerald capsule design. */
function StepBadgeHeader({ step, title }: { step: number; title: string }) {
  return (
    <div className="inline-flex items-stretch rounded-full overflow-hidden shadow-xs bg-[#143326] shrink-0">
      <span className="inline-flex items-center justify-center pl-3.5 pr-4 py-1.5 bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white font-sans text-sm font-extrabold [clip-path:polygon(0_0,100%_0,82%_100%,0_100%)]">
        {step}
      </span>
      <span className="inline-flex items-center pl-2 pr-4 py-1.5 font-serif text-base sm:text-[1.15rem] font-semibold text-white whitespace-nowrap">
        {title}
      </span>
    </div>
  );
}

export function CotMattressComboSection({
  products,
  mattresses = [],
  onAddComboToCart,
}: CotMattressComboSectionProps) {
  const catalogMattresses = useMemo(() => {
    const source = mattresses.length > 0 ? mattresses : LOCAL_MATTRESS_CATALOG;
    const filtered = source.filter((m) =>
      MATTRESS_CATEGORIES.includes(m.category as (typeof MATTRESS_CATEGORIES)[number])
    );
    return filtered.length > 0 ? filtered : LOCAL_MATTRESS_CATALOG;
  }, [mattresses]);

  const [selectedCotId, setSelectedCotId] = useState<string>('');
  const [selectedMattressSlug, setSelectedMattressSlug] = useState<string>('mona-softy');
  const [selectedSize, setSelectedSize] = useState<BedSize>('King');
  const [cotModalCollection, setCotModalCollection] = useState<BedCollection | null>(null);
  const [mattressModalCategory, setMattressModalCategory] = useState<
    (typeof MATTRESS_CATEGORIES)[number] | null
  >(null);

  useEffect(() => {
    if (!selectedCotId && products.length > 0) {
      setSelectedCotId(products[0].id);
    }
  }, [products, selectedCotId]);

  const activeCot = products.find((p) => p.id === selectedCotId) || products[0];
  const activeMattress =
    catalogMattresses.find((m) => m.slug === selectedMattressSlug) || catalogMattresses[0];

  if (!activeCot || !activeMattress) return null;

  const activeCotCollection = normalizeBedCollection(activeCot.collection);
  const preferredWood = defaultWoodForProduct(activeCot.woodSpecies);
  const matchingCotVariant =
    activeCot.variants.find(
      (v) => v.sizeLabel === selectedSize && (!v.woodChoice || v.woodChoice === preferredWood)
    ) ||
    activeCot.variants.find((v) => v.sizeLabel === selectedSize) ||
    activeCot.variants[0];

  const exactCotVariantMatch =
    activeCot.variants.find(
      (v) => v.sizeLabel === selectedSize && (!v.woodChoice || v.woodChoice === preferredWood)
    ) || activeCot.variants.find((v) => v.sizeLabel === selectedSize);

  const cotPriceCents = exactCotVariantMatch
    ? computeProductVariantPriceCents(
        activeCot,
        exactCotVariantMatch,
        exactCotVariantMatch.woodChoice ?? preferredWood,
        'Plywood Platform'
      )
    : computeWoodPlatformPriceCents(selectedSize, preferredWood, 'Plywood Platform');

  const mattressVariant =
    matchMattressVariant(activeMattress, selectedSize) || activeMattress.variants[0];
  const mattressPriceCents = mattressVariant ? Math.round(mattressVariant.priceRupees * 100) : 0;
  const comboPriceCents = cotPriceCents + mattressPriceCents;
  const mrpCents = Math.round((comboPriceCents * 1.15) / 10000) * 10000;
  const savingsCents = Math.max(0, mrpCents - comboPriceCents);

  const activeSizeMeta = SIZE_CHOICES.find((s) => s.id === selectedSize) || SIZE_CHOICES[3];

  const cotModalProducts = cotModalCollection
    ? products.filter((p) => normalizeBedCollection(p.collection) === cotModalCollection)
    : [];

  const mattressModalModels = mattressModalCategory
    ? catalogMattresses.filter((m) => m.category === mattressModalCategory)
    : [];

  return (
    <section
      id="combo-builder"
      aria-label="Cot and Mattress Combo Builder"
      className="bg-gradient-to-b from-[#FAF5EC] via-[#FDFBF7] to-[#FAF3E8] border-b border-[#E6DFD3]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-5">
        {/* Compact Section Heading */}
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-[11px] font-mono tracking-[0.2em] text-[#EA580C] uppercase mb-1.5">
            Custom Bedroom Combo Builder
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#143326] leading-tight">
            Pair Your Solid Wood Cot &amp; Mattress
          </h2>
        </div>

        {/* TOP BENTO ROW: Step 1 (4 cols) + Step 2 (8 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          {/* Card 1: Select Your Cot Model */}
          <div className="lg:col-span-4 rounded-3xl bg-white border border-[#E6DDD0] p-4 sm:p-5 shadow-[0_12px_32px_-16px_rgba(31,24,16,0.12)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <StepBadgeHeader step={1} title="Select Your Cot Model" />
                <span className="hidden sm:inline-block w-6 h-px bg-[#EA580C]/50" aria-hidden="true" />
              </div>

              <p className="mt-2.5 flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-[#18181B]">
                <BedDouble className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span className="truncate">{activeCot.name}</span>
              </p>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-3">
              {COT_TYPE_CARDS.map((card) => {
                const isActive = activeCotCollection === card.id;
                const count = products.filter(
                  (p) => normalizeBedCollection(p.collection) === card.id
                ).length;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setCotModalCollection(card.id)}
                    className={`group relative rounded-2xl border p-2.5 text-center transition-all cursor-pointer flex flex-col justify-between ${
                      isActive
                        ? 'border-[#EA580C] ring-2 ring-[#EA580C]/20 bg-[#FFFBF6] shadow-[0_8px_20px_-8px_rgba(234,88,12,0.28)]'
                        : 'border-[#E6DFD3] bg-[#FAFAF8] hover:border-[#C9924A] hover:bg-white'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 -right-2 z-10 w-5 h-5 rounded-full bg-[#EA580C] border-2 border-white text-white flex items-center justify-center shadow-sm"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-white">
                      <ResilientImage
                        src={isActive ? activeCot.imageUrl : card.image}
                        alt={card.label}
                        className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="mt-2">
                      <p className="text-xs font-bold text-[#18181B] leading-tight">{card.label}</p>
                      <p
                        className={`mt-0.5 inline-flex items-center justify-center gap-1 text-[11px] font-medium ${
                          isActive ? 'text-[#EA580C]' : 'text-[#57534E]'
                        }`}
                      >
                        <span>
                          {count} {count === 1 ? 'model' : 'models'}
                        </span>
                        <ArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2: Select Your Mattress */}
          <div className="lg:col-span-8 relative overflow-hidden rounded-3xl bg-white border border-[#E6DDD0] p-4 sm:p-5 shadow-[0_12px_32px_-16px_rgba(31,24,16,0.12)] flex flex-col justify-between">
            {/* Soft Warm Peach Decorative Glow matching reference */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 left-1/3 w-72 h-28 rounded-full bg-[#FDBA74]/20 blur-2xl"
            />

            <div className="relative flex flex-wrap items-center justify-between gap-2">
              <StepBadgeHeader step={2} title="Select Your Mattress" />
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18181B]">
                <Layers className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span>
                  {activeMattress.name} · {activeMattress.category}
                </span>
              </div>
            </div>

            <div className="relative mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 items-stretch">
              {MATTRESS_CATEGORIES.map((category) => {
                const models = catalogMattresses.filter((m) => m.category === category);
                const leadModel = models[0];
                const isSelectedCategory = activeMattress.category === category;
                const displayModel = isSelectedCategory ? activeMattress : leadModel;
                const shortTitle = category.replace(' Mattress', '');
                const CatIcon = getMattressCategoryIcon(category);

                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setMattressModalCategory(category)}
                    className={`group relative rounded-2xl border p-2.5 text-center transition-all cursor-pointer flex flex-col justify-between ${
                      isSelectedCategory
                        ? 'border-[#EA580C] ring-2 ring-[#EA580C]/20 bg-[#FFFBF6] shadow-[0_8px_20px_-8px_rgba(234,88,12,0.28)]'
                        : 'border-[#E6DFD3] bg-[#FAFAF8] hover:border-[#C9924A] hover:bg-white'
                    }`}
                  >
                    {isSelectedCategory && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 -right-2 z-10 w-5 h-5 rounded-full bg-[#EA580C] border-2 border-white text-white flex items-center justify-center shadow-sm"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-white">
                      <ResilientImage
                        src={displayModel?.imageUrl || '/logo.png'}
                        alt={category}
                        className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="mt-2">
                      <p className="inline-flex items-center justify-center gap-1 text-xs font-bold text-[#18181B]">
                        <CatIcon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelectedCategory ? 'text-[#EA580C]' : 'text-[#57534E]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{shortTitle}</span>
                      </p>
                      <p
                        className={`mt-0.5 text-[11px] truncate ${
                          isSelectedCategory
                            ? 'font-semibold text-[#C2410C]'
                            : 'text-[#57534E]'
                        }`}
                      >
                        {isSelectedCategory
                          ? activeMattress.name
                          : `${models.length} ${models.length === 1 ? 'option' : 'options'}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* BOTTOM BENTO ROW: Step 3 (4 cols) + Your Combo Details (8 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          {/* Card 3: Select Size */}
          <div className="lg:col-span-4 relative overflow-hidden rounded-3xl bg-white border border-[#E6DDD0] p-4 sm:p-5 shadow-[0_12px_32px_-16px_rgba(31,24,16,0.12)] flex flex-col justify-between">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-8 right-6 w-40 h-20 rounded-full bg-[#FDBA74]/20 blur-2xl"
            />
            <div className="relative">
              <StepBadgeHeader step={3} title="Select Size" />
            </div>

            <div className="relative mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SIZE_CHOICES.map((sz) => {
                const active = selectedSize === sz.id;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => setSelectedSize(sz.id)}
                    className={`relative rounded-xl border py-2.5 px-1.5 text-center transition-all cursor-pointer ${
                      active
                        ? 'border-[#EA580C] ring-2 ring-[#EA580C]/20 bg-[#FFFBF6]'
                        : 'border-[#E6DFD3] bg-[#FAFAF8] hover:border-[#C9924A] hover:bg-white'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 -right-1.5 w-4 h-4 rounded-full bg-[#EA580C] border border-white text-white flex items-center justify-center shadow-xs"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    <p
                      className={`inline-flex items-center justify-center gap-1 text-xs font-bold ${
                        active ? 'text-[#C2410C]' : 'text-[#18181B]'
                      }`}
                    >
                      {active && (
                        <Crown
                          className="w-3 h-3 fill-[#EA580C] text-[#EA580C]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{sz.label}</span>
                    </p>
                    <p className="text-[10px] font-mono text-[#57534E] mt-0.5">{sz.dim}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 4: Your Combo Details */}
          <div className="lg:col-span-8 rounded-3xl bg-white border border-[#E6DDD0] shadow-[0_12px_32px_-16px_rgba(31,24,16,0.12)] overflow-hidden flex flex-col justify-between">
            {/* Vibrant Burnt-Orange Header Strip */}
            <div className="bg-gradient-to-r from-[#C84308] via-[#EA580C] to-[#F97316] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 text-white">
              <div className="inline-flex items-center gap-2">
                <Tag className="w-4 h-4 text-white/95" aria-hidden="true" />
                <h3 className="font-serif text-base sm:text-lg font-semibold tracking-tight">
                  Your Combo Details
                </h3>
              </div>
              <div className="hidden sm:flex items-center gap-3">
                <span className="w-12 h-px bg-white/40" aria-hidden="true" />
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/95">
                  Instant Workshop Bundle
                </span>
              </div>
            </div>

            {/* White Body Row: Thumbnails + Details + Orange Combo Price + Emerald Button */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 flex-1 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="w-16 h-12 rounded-xl border border-[#E6DFD3] bg-white overflow-hidden">
                    <ResilientImage
                      src={activeCot.imageUrl}
                      alt={activeCot.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-sm font-extrabold text-[#EA580C]">+</span>
                  <div className="w-16 h-12 rounded-xl border border-[#E6DFD3] bg-white overflow-hidden">
                    <ResilientImage
                      src={activeMattress.imageUrl}
                      alt={activeMattress.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>

                <div className="min-w-0 text-xs space-y-0.5 sm:pr-4 sm:border-r sm:border-[#E6DFD3]">
                  <p className="text-[#18181B] truncate">
                    <span className="text-[#57534E]">Cot:</span>{' '}
                    <strong className="font-semibold">{activeCot.name}</strong>
                  </p>
                  <p className="text-[#18181B] truncate">
                    <span className="text-[#57534E]">Mattress:</span>{' '}
                    <strong className="font-semibold">{activeMattress.name}</strong>
                  </p>
                  <p className="text-[#18181B]">
                    <span className="text-[#57534E]">Size:</span>{' '}
                    <strong className="font-semibold">
                      {activeSizeMeta.label} ({activeSizeMeta.dim})
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-4 shrink-0">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#57534E]">
                    Combo Price
                  </p>
                  <p className="font-sans text-2xl sm:text-[1.85rem] font-extrabold text-[#EA580C] tabular-nums leading-none mt-0.5">
                    {formatCurrency(comboPriceCents)}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    {savingsCents > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#EA580C] to-[#F97316] text-white text-[10px] font-bold whitespace-nowrap">
                        Save {formatCurrency(savingsCents)}
                      </span>
                    )}
                    <span className="text-[11px] font-mono text-[#78716C] line-through tabular-nums">
                      {formatCurrency(mrpCents)}
                    </span>
                  </div>
                </div>

                {onAddComboToCart && matchingCotVariant && mattressVariant && (
                  <button
                    type="button"
                    onClick={() =>
                      onAddComboToCart({
                        product: activeCot,
                        variant: matchingCotVariant,
                        mattress: activeMattress,
                        mattressVariant,
                        size: selectedSize,
                      })
                    }
                    className="h-11 px-5 rounded-xl bg-[#143326] hover:bg-[#1E4735] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <ShoppingCart className="w-4 h-4 text-[#F5C56B]" aria-hidden="true" />
                    <span>Add to Cart</span>
                    <ArrowRight className="w-4 h-4 text-[#F5C56B]" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* COT MODEL PICKER POPUP */}
      {cotModalCollection && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Select ${cotModalCollection} Wood Cot`}
          onClick={() => setCotModalCollection(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] rounded-3xl bg-[#FAF6EE] border border-[#D4A14A]/60 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#143326] text-white flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#F5C56B]">
                  {cotModalCollection} Wood Collection
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold">
                  Choose Your {cotModalCollection} Cot Model
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close cot popup"
                onClick={() => setCotModalCollection(null)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {cotModalProducts.length === 0 ? (
                <p className="col-span-full text-center text-sm text-[#57534E] py-8">
                  No {cotModalCollection} cots available right now.
                </p>
              ) : (
                cotModalProducts.map((cot) => {
                  const selected = cot.id === activeCot.id;
                  const minPrice = Math.min(...cot.variants.map((v) => v.priceCents));
                  return (
                    <button
                      key={cot.id}
                      type="button"
                      onClick={() => {
                        setSelectedCotId(cot.id);
                        setCotModalCollection(null);
                      }}
                      className={`group rounded-2xl border p-3 text-left transition-all cursor-pointer flex flex-col bg-white ${
                        selected
                          ? 'border-[#EA580C] ring-2 ring-[#EA580C]/30'
                          : 'border-[#E2CFA8] hover:border-[#143326] hover:shadow-md'
                      }`}
                    >
                      <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-white mb-2.5">
                        <ResilientImage
                          src={cot.imageUrl}
                          alt={cot.name}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <p className="font-serif text-base font-bold text-[#143326] leading-tight">
                        {cot.name}
                      </p>
                      <p className="text-[11px] text-[#57534E] mt-0.5 truncate">{cot.woodSpecies}</p>
                      <div className="mt-2 pt-2 border-t border-[#E6DFD3] flex items-center justify-between">
                        <span className="text-xs font-bold text-[#143326] tabular-nums">
                          From {formatCurrency(minPrice)}
                        </span>
                        <span className="text-[11px] font-semibold text-[#EA580C]">
                          {selected ? 'Selected' : 'Select →'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MATTRESS MODEL PICKER POPUP */}
      {mattressModalCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Select ${mattressModalCategory}`}
          onClick={() => setMattressModalCategory(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] rounded-3xl bg-[#FAF6EE] border border-[#D4A14A]/60 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#143326] text-white flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#F5C56B]">
                  {mattressModalCategory}
                </p>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold">
                  Choose Your Mattress Model ({activeSizeMeta.label})
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close mattress popup"
                onClick={() => setMattressModalCategory(null)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
              {mattressModalModels.map((m) => {
                const selected = m.slug === activeMattress.slug;
                const v = matchMattressVariant(m, selectedSize) || m.variants[0];
                const priceCents = v ? Math.round(v.priceRupees * 100) : 0;
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => {
                      setSelectedMattressSlug(m.slug);
                      setMattressModalCategory(null);
                    }}
                    className={`group rounded-2xl border p-3.5 text-left transition-all cursor-pointer flex flex-col bg-white ${
                      selected
                        ? 'border-[#EA580C] ring-2 ring-[#EA580C]/30'
                        : 'border-[#E2CFA8] hover:border-[#143326] hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-20 h-16 rounded-xl overflow-hidden bg-white border border-[#E6DFD3] shrink-0">
                        <ResilientImage
                          src={m.imageUrl}
                          alt={m.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-lg font-bold text-[#143326] leading-tight">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-[#57534E] mt-0.5">
                          {m.thicknessLabel} · {m.warrantyYears}-Yr Warranty
                        </p>
                        <p className="text-xs font-extrabold text-[#143326] mt-1 tabular-nums">
                          {formatCurrency(priceCents)} ({activeSizeMeta.label})
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#57534E] mt-2.5 line-clamp-2">{m.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
