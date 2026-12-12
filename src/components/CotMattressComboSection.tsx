import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Hammer,
  Layers,
  Leaf,
  Maximize2,
  Ruler,
  ShieldCheck,
  ShoppingCart,
  Star,
  Tag,
  Waves,
  X,
} from 'lucide-react';
import {
  LOCAL_MATTRESS_CATALOG,
  matchMattressVariant,
} from '../lib/mattresses.ts';
import { getProductRatingStats } from '../lib/reviews.ts';
import { formatCurrency } from '../lib/storeApi.ts';
import {
  collectProductPhotos,
  computeHybridLegPriceCents,
  computeHybridLegPriceRangeText,
  computeProductVariantPriceCents,
  computeWoodPlatformPriceCents,
  defaultWoodForProduct,
  formatSizeDisplayLabel,
  getFeetWidthGroup,
  getFullWoodExtraCents,
  getVariantsForWood,
  HYBRID_LEG_OPTIONS,
  resolveHybridLegImageUrl,
  resolveSolidPlatformImageUrl,
  WOOD_OPTIONS,
} from '../lib/woodPricing.ts';
import {
  normalizeBedCollection,
  type BedCollection,
  type BedSize,
  type BedVariant,
  type HybridLegChoice,
  type MattressProduct,
  type MattressVariant,
  type PlatformChoice,
  type WoodBedProduct,
  type WoodChoice,
} from '../types/inventory.ts';
import { OrangeRibbonBackdrop } from './OrangeRibbonBackdrop.tsx';
import { ResilientImage } from './ResilientImage.tsx';
import sideBarImg from '../assets/images/section view/Teak Wood Rail with Measurement Arrow.png';
import plywoodImg from '../assets/images/section view/Layered Plywood Corner Close-Up.png';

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
    woodChoice?: WoodChoice;
    platformChoice?: PlatformChoice;
    legChoice?: HybridLegChoice;
  }) => void;
}

const COT_TYPE_CARDS: Array<{ id: BedCollection; label: string; image: string }> = [
  { id: 'Hybrid', label: 'Hybrid Wood', image: '/images/hybrid-wood.jpg' },
  { id: 'Solid', label: 'Solid Wood', image: '/images/solid-wood.jpg' },
  {
    id: 'Upholstery Cot',
    label: 'Upholstery Cot',
    image: '/images/un/WhatsApp%20Image%202026-12-08%20at%204.49.45%20PM.jpeg',
  },
];

const SIZE_CHOICES: Array<{ id: BedSize; label: string; dim: string }> = [
  { id: 'Single', label: 'Single', dim: '75" × 36"' },
  { id: 'Diwan', label: 'Double', dim: '75" × 48"' },
  { id: 'Queen', label: 'Queen', dim: '75" × 60"' },
  { id: 'King', label: 'King', dim: '75" × 72"' },
];

function getMattressCategoryIcon(cat: string) {
  switch (cat) {
    case 'Foam Mattress':
      return Waves;
    case 'Spring Mattress':
    case 'Pocket Spring':
      return Layers;
    case 'Natural Latex Mattress':
      return Leaf;
    case 'Ortho Mattress':
      return ShieldCheck;
    default:
      return Layers;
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
  const catalogMattresses = useMemo(
    () => (mattresses.length > 0 ? mattresses : LOCAL_MATTRESS_CATALOG),
    [mattresses]
  );
  const mattressCategories = useMemo(
    () => Array.from(new Set(catalogMattresses.map((m) => m.category))),
    [catalogMattresses]
  );

  const [selectedCotId, setSelectedCotId] = useState<string>('');
  const [selectedWood, setSelectedWood] = useState<WoodChoice | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformChoice>('Plywood Platform');
  const [selectedLeg, setSelectedLeg] = useState<HybridLegChoice>('4x4 Leg (PH Top)');
  const [selectedMattressSlug, setSelectedMattressSlug] = useState<string>('foam-5');
  const [selectedSize, setSelectedSize] = useState<BedSize>('King');
  const [cotModalCollection, setCotModalCollection] = useState<BedCollection | null>(null);
  const [inspectedCot, setInspectedCot] = useState<WoodBedProduct | null>(null);
  const [inspectedPhotoIdx, setInspectedPhotoIdx] = useState(0);
  const [draftWood, setDraftWood] = useState<WoodChoice>('Teak Wood');
  const [draftPlatform, setDraftPlatform] = useState<PlatformChoice>('Plywood Platform');
  const [draftLeg, setDraftLeg] = useState<HybridLegChoice>('4x4 Leg (PH Top)');
  const [draftVariantId, setDraftVariantId] = useState<string>('');
  const [mattressModalCategory, setMattressModalCategory] = useState<string | null>(null);
  const [draftMattressSlug, setDraftMattressSlug] = useState<string>('');
  const [draftMattressSize, setDraftMattressSize] = useState<BedSize>('King');
  const [draftFabricColor, setDraftFabricColor] = useState<'Pure White' | 'Royal Blue' | 'Slate Gray'>('Pure White');
  const [mattressZoomLens, setMattressZoomLens] = useState<{ xPct: number; yPct: number; px: number; py: number } | null>(null);

  const openMattressInspector = (category: string) => {
    const models = catalogMattresses.filter((m) => m.category === category);
    const activeInCat = models.find((m) => m.slug === selectedMattressSlug);
    const initial = activeInCat || models.find((m) => m.imageUrl.includes('/dwc-')) || models[0];
    setDraftMattressSlug(initial?.slug || '');
    setDraftMattressSize(selectedSize);
    setDraftFabricColor('Pure White');
    setMattressZoomLens(null);
    setMattressModalCategory(category);
  };

  useEffect(() => {
    if (!selectedCotId && products.length > 0) {
      const firstWoodCot =
        products.find((p) => {
          const col = normalizeBedCollection(p.collection);
          return col === 'Hybrid' || col === 'Solid';
        }) || products[0];
      setSelectedCotId(firstWoodCot.id);
    }
  }, [products, selectedCotId]);

  const activeCot = products.find((p) => p.id === selectedCotId) || products[0];
  const activeMattress =
    catalogMattresses.find((m) => m.slug === selectedMattressSlug) || catalogMattresses[0];

  if (!activeCot || !activeMattress) return null;

  const activeCotCollection = normalizeBedCollection(activeCot.collection);
  const isSolidActiveCot = activeCotCollection === 'Solid';
  const isHybridActiveCot = activeCotCollection === 'Hybrid';
  const preferredWood = selectedWood ?? defaultWoodForProduct(activeCot.woodSpecies);

  const openCotInspector = (cot: WoodBedProduct) => {
    const initWood =
      cot.id === activeCot.id ? preferredWood : defaultWoodForProduct(cot.woodSpecies);
    const woodVars = getVariantsForWood(cot, initWood);
    const fallbackVars = woodVars.length > 0 ? woodVars : cot.variants;
    const matchedVar =
      fallbackVars.find((v) => v.sizeLabel === selectedSize) ||
      fallbackVars.find((v) => v.stockQuantity > 0) ||
      fallbackVars[0];
    const initPlatform = cot.id === activeCot.id ? selectedPlatform : 'Plywood Platform';
    const initLeg = cot.id === activeCot.id ? selectedLeg : '4x4 Leg (PH Top)';
    const photos = collectProductPhotos(cot);
    const initCol = normalizeBedCollection(cot.collection);
    const preferredImg =
      initCol === 'Hybrid'
        ? resolveHybridLegImageUrl(cot, initLeg)
        : initCol === 'Solid'
          ? resolveSolidPlatformImageUrl(cot, initPlatform)
          : cot.imageUrl;
    const initPhotoIdx = photos.indexOf(preferredImg);
    setInspectedCot(cot);
    setInspectedPhotoIdx(initPhotoIdx >= 0 ? initPhotoIdx : 0);
    setDraftWood(initWood);
    setDraftPlatform(initPlatform);
    setDraftLeg(initLeg);
    setDraftVariantId(matchedVar?.id || '');
  };
  const activeCotDisplayImage = isHybridActiveCot
    ? resolveHybridLegImageUrl(activeCot, selectedLeg)
    : isSolidActiveCot
      ? resolveSolidPlatformImageUrl(activeCot, selectedPlatform)
      : activeCot.imageUrl;
  const exactCotVariantMatch =
    (isSolidActiveCot
      ? activeCot.variants.find(
          (v) => v.sizeLabel === selectedSize && (!v.woodChoice || v.woodChoice === preferredWood)
        )
      : undefined) || activeCot.variants.find((v) => v.sizeLabel === selectedSize);
  const matchingCotVariant = exactCotVariantMatch || activeCot.variants[0];

  const cotPriceCents = isHybridActiveCot
    ? computeHybridLegPriceCents(
        selectedSize,
        selectedLeg,
        exactCotVariantMatch?.priceCents,
        activeCot
      )
    : exactCotVariantMatch
      ? isSolidActiveCot
        ? computeProductVariantPriceCents(
            activeCot,
            exactCotVariantMatch,
            preferredWood,
            selectedPlatform
          )
        : exactCotVariantMatch.priceCents
      : computeWoodPlatformPriceCents(selectedSize, preferredWood, selectedPlatform);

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
      className="relative overflow-hidden bg-white border-b border-[#F3E5D4]"
    >
      <OrangeRibbonBackdrop variant="default" />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-5">
        {/* Compact Section Heading */}
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-[11px] font-mono tracking-[0.2em] text-[#EA580C] uppercase mb-1.5">
            Custom Bedroom Combo Builder
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#143326] leading-tight">
            Pair Your Solid Wood Cot &amp; Mattress
          </h2>
        </div>

        {/* STEP 1 ROW: Select Your Cot Model (Hybrid Wood, Solid Wood, Upholstery Cot) */}
        <div className="rounded-3xl bg-white border border-[#E6DDD0] p-4 sm:p-6 shadow-[0_12px_32px_-16px_rgba(31,24,16,0.12)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StepBadgeHeader step={1} title="Select Your Cot Model" />
            <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#18181B] bg-[#FAF6EE] border border-[#E6DFD3] px-3 py-1 rounded-full">
              <BedDouble className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
              <span className="truncate">{activeCot.name}</span>
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 items-stretch">
            {COT_TYPE_CARDS.map((card) => {
              const isActive = activeCotCollection === card.id;
              const count = products.filter(
                (p) => normalizeBedCollection(p.collection) === card.id
              ).length;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    setInspectedCot(null);
                    setInspectedPhotoIdx(0);
                    setCotModalCollection(card.id);
                  }}
                  className={`group relative rounded-2xl border p-2.5 text-center transition-all cursor-pointer flex flex-col justify-between ${
                    isActive
                      ? 'border-[#EA580C] ring-2 ring-[#EA580C]/20 bg-[#FFFBF6] shadow-[0_10px_24px_-10px_rgba(234,88,12,0.3)]'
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
                  <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#F7F2E8]">
                    <ResilientImage
                      src={isActive ? activeCotDisplayImage : card.image}
                      alt={card.label}
                      className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="mt-2.5">
                    <p className="text-xs sm:text-sm font-bold text-[#18181B] leading-tight">{card.label}</p>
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

        {/* STEP 2 ROW: Select Your Mattress (6 categories with clean studio photos & thickness badges) */}
        <div className="relative overflow-hidden rounded-3xl bg-white border border-[#E6DDD0] p-4 sm:p-6 shadow-[0_12px_32px_-16px_rgba(31,24,16,0.12)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 right-12 w-80 h-28 rounded-full bg-[#FDBA74]/18 blur-2xl"
          />

          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <StepBadgeHeader step={2} title="Select Your Mattress" />
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#18181B] bg-[#FAF6EE] border border-[#E6DFD3] px-3 py-1 rounded-full">
              <Layers className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
              <span>{activeMattress.name}</span>
              <span className="font-mono text-xs font-bold text-[#143326] tabular-nums">
                · {formatCurrency(mattressPriceCents)}
              </span>
            </div>
          </div>

          <div className="relative mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 items-stretch">
            {mattressCategories.map((category) => {
              const models = catalogMattresses.filter((m) => m.category === category);
              const leadModel = models.find((m) => m.imageUrl.includes('/dwc-')) || models[0];
              const isSelectedCategory = activeMattress.category === category;
              const displayModel = isSelectedCategory ? activeMattress : leadModel;
              const shortTitle = category.replace(/\s*Mattress$/i, '');
              const CatIcon = getMattressCategoryIcon(category);
              const displayImgUrl = displayModel?.imageUrl || '/logo.png';
              const isDwcGraphic = displayImgUrl.includes('/dwc-');

              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => openMattressInspector(category)}
                  className={`group relative rounded-2xl border p-2.5 text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isSelectedCategory
                      ? 'border-[#EA580C] ring-2 ring-[#EA580C]/20 bg-[#FFFBF6] shadow-[0_10px_24px_-10px_rgba(234,88,12,0.3)]'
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

                  <div>
                    <div
                      className={`relative w-full aspect-[3/2] rounded-xl overflow-hidden border border-[#EAE2D3] ${
                        isDwcGraphic ? 'bg-white' : 'bg-[#F5EFE4]'
                      }`}
                    >
                      <ResilientImage
                        src={displayImgUrl}
                        alt={category}
                        className={`w-full h-full ${
                          isDwcGraphic ? 'object-contain' : 'object-cover'
                        } group-hover:scale-[1.03] transition-transform duration-300`}
                      />
                    </div>

                    <div className="mt-2.5 flex items-center gap-1.5">
                      <CatIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelectedCategory ? 'text-[#EA580C]' : 'text-[#143326]'
                        }`}
                        aria-hidden="true"
                      />
                      <p className="text-xs sm:text-[13px] font-bold text-[#18181B] leading-tight line-clamp-1">
                        {shortTitle}
                      </p>
                    </div>
                  </div>

                  {/* Interactive Thickness Preview Pills */}
                  <div className="mt-2 pt-2 border-t border-[#EAE3D7] flex items-center justify-between gap-1">
                    <div className="flex flex-wrap gap-1">
                      {models.map((m) => {
                        const isActiveThickness =
                          isSelectedCategory && activeMattress.slug === m.slug;
                        return (
                          <span
                            key={m.slug}
                            className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold leading-none ${
                              isActiveThickness
                                ? 'bg-[#EA580C] text-white'
                                : 'bg-[#EFE9DF] text-[#4B4237]'
                            }`}
                          >
                            {m.thicknessLabel}
                          </span>
                        );
                      })}
                    </div>
                    <ArrowRight
                      className={`w-3 h-3 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                        isSelectedCategory ? 'text-[#EA580C]' : 'text-[#78716C]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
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
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="w-16 h-12 rounded-xl border border-[#E6DFD3] bg-white overflow-hidden">
                    <ResilientImage
                      src={activeCotDisplayImage}
                      alt={activeCot.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="text-sm font-extrabold text-[#EA580C]">+</span>
                  <div
                    className={`w-16 h-12 rounded-xl border border-[#E6DFD3] overflow-hidden ${
                      activeMattress.imageUrl.includes('/dwc-') ? 'bg-white' : 'bg-[#F5EFE4]'
                    }`}
                  >
                    <ResilientImage
                      src={activeMattress.imageUrl}
                      alt={activeMattress.name}
                      className={`w-full h-full ${
                        activeMattress.imageUrl.includes('/dwc-') ? 'object-contain' : 'object-cover'
                      }`}
                    />
                  </div>
                </div>

                <div className="min-w-0 text-xs space-y-1 sm:pr-4 sm:border-r sm:border-[#E6DFD3]">
                  <p className="text-[#18181B] break-words leading-snug">
                    <span className="text-[#57534E]">Cot:</span>{' '}
                    <strong className="font-semibold">{activeCot.name}</strong>{' '}
                    {isSolidActiveCot && (
                      <span className="text-[11px] text-[#57534E]">
                        ({preferredWood} · {selectedPlatform})
                      </span>
                    )}
                    {isHybridActiveCot && (
                      <span className="text-[11px] text-[#57534E]">
                        ({HYBRID_LEG_OPTIONS[selectedLeg].label} · 5-Yr Warranty)
                      </span>
                    )}
                  </p>
                  {isHybridActiveCot && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {(['4x4 Leg (PH Top)', '4x3 Leg'] as HybridLegChoice[]).map((leg) => {
                        const active = selectedLeg === leg;
                        return (
                          <button
                            key={leg}
                            type="button"
                            onClick={() => setSelectedLeg(leg)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#143326] text-[#F5C56B] border-[#143326]'
                                : 'bg-[#FAF6EE] text-[#57534E] border-[#E2CFA8] hover:border-[#EA580C]'
                            }`}
                          >
                            {HYBRID_LEG_OPTIONS[leg].label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <p className="text-[#18181B] break-words leading-snug">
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
                        ...(isSolidActiveCot
                          ? { woodChoice: preferredWood, platformChoice: selectedPlatform }
                          : isHybridActiveCot
                            ? { legChoice: selectedLeg }
                            : {}),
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

      {/* COT MODEL PICKER POPUP (Grid -> Full Product Details -> Select) */}
      {cotModalCollection && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Select ${cotModalCollection} Wood Cot`}
          onClick={() => {
            setInspectedCot(null);
            setCotModalCollection(null);
          }}
        >
          <div
            className={`w-full ${
              inspectedCot ? 'max-w-5xl' : 'max-w-3xl'
            } max-h-[90vh] rounded-3xl bg-[#FAF6EE] border border-[#D4A14A]/60 shadow-2xl flex flex-col overflow-hidden`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#143326] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {inspectedCot && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedCot(null);
                      setInspectedPhotoIdx(0);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>All Models</span>
                  </button>
                )}
                <div className="min-w-0">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-[#F5C56B]">
                    {cotModalCollection} Wood Collection
                  </p>
                  <h3 className="font-serif text-xl sm:text-2xl font-semibold truncate">
                    {inspectedCot ? inspectedCot.name : `Choose Your ${cotModalCollection} Cot Model`}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close cot popup"
                onClick={() => {
                  setInspectedCot(null);
                  setCotModalCollection(null);
                }}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectedCot ? (
              (() => {
                const photos = collectProductPhotos(inspectedCot);
                const mainPhoto = photos[inspectedPhotoIdx] || inspectedCot.imageUrl;
                const specs = inspectedCot.specs || {
                  headSideHeightIn: '40"',
                  legSideHeightIn: '20"',
                  sideBarSize: '5" × 2"',
                  legThickness: '4" × 4"',
                  baseSpec: '18 mm Solid Timber Slats / Deck Base',
                  crossBarsCount: 4,
                };
                const inspectedCol = normalizeBedCollection(inspectedCot.collection);
                const isDraftSolid = inspectedCol === 'Solid';
                const isDraftHybrid = inspectedCol === 'Hybrid';
                const woodVariantsRaw = getVariantsForWood(inspectedCot, draftWood);
                const draftVariants =
                  woodVariantsRaw.length > 0 ? woodVariantsRaw : inspectedCot.variants;
                const draftVariant =
                  draftVariants.find((v) => v.id === draftVariantId) || draftVariants[0];
                const draftWoodSpec = WOOD_OPTIONS[draftWood];
                const fullWoodExtraCents = getFullWoodExtraCents(inspectedCot, draftWood);
                const draftPriceCents = isDraftHybrid
                  ? computeHybridLegPriceCents(
                      draftVariant?.sizeLabel || selectedSize,
                      draftLeg,
                      draftVariant?.priceCents,
                      inspectedCot
                    )
                  : draftVariant
                    ? isDraftSolid
                      ? computeProductVariantPriceCents(
                          inspectedCot,
                          draftVariant,
                          draftWood,
                          draftPlatform
                        )
                      : draftVariant.priceCents
                    : computeWoodPlatformPriceCents(selectedSize, draftWood, draftPlatform);
                const compareAtCents = Math.round((draftPriceCents * 1.125) / 100000) * 100000;
                const draftSavingsCents = Math.max(0, compareAtCents - draftPriceCents);
                const ratingStats = getProductRatingStats(inspectedCot.id);
                const draftOutOfStock = !draftVariant || draftVariant.stockQuantity === 0;
                const widthRule = getFeetWidthGroup(draftVariant?.sizeLabel || selectedSize);

                return (
                  <div className="p-5 sm:p-6 overflow-y-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      {/* LEFT COLUMN: Gallery + Joinery + Structural Specs */}
                      <div className="lg:col-span-5 space-y-3.5">
                        <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-white border border-[#E2CFA8]">
                          <ResilientImage
                            src={mainPhoto}
                            alt={inspectedCot.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        {photos.length > 1 && (
                          <div className="flex flex-wrap gap-2">
                            {photos.map((url, idx) => (
                              <button
                                key={url}
                                type="button"
                                onClick={() => setInspectedPhotoIdx(idx)}
                                className={`w-16 h-12 rounded-xl overflow-hidden border-2 bg-white cursor-pointer ${
                                  inspectedPhotoIdx === idx
                                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25'
                                    : 'border-[#E6DFD3]'
                                }`}
                              >
                                <ResilientImage
                                  src={url}
                                  alt={`${inspectedCot.name} view ${idx + 1}`}
                                  className="w-full h-full object-contain"
                                />
                              </button>
                            ))}
                          </div>
                        )}

                        <p className="text-xs sm:text-sm text-[#4B4237] leading-relaxed">
                          {inspectedCot.description}
                        </p>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-xl bg-white border border-[#E6DFD3] p-2.5 flex items-start gap-2">
                            <Hammer className="w-3.5 h-3.5 text-[#A6752A] shrink-0 mt-0.5" aria-hidden="true" />
                            <div>
                              <p className="text-[10px] text-[#57534E]">Joinery</p>
                              <p className="font-semibold text-[#18181B]">{inspectedCot.joineryMethod}</p>
                            </div>
                          </div>
                          <div className="rounded-xl bg-white border border-[#E6DFD3] p-2.5 flex items-start gap-2">
                            <Clock className="w-3.5 h-3.5 text-[#A6752A] shrink-0 mt-0.5" aria-hidden="true" />
                            <div>
                              <p className="text-[10px] text-[#57534E]">Lead Time</p>
                              <p className="font-semibold text-[#18181B]">{inspectedCot.leadTimeDays} days</p>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl bg-white border border-[#E6DFD3] p-3 space-y-1.5">
                          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326]">
                            <Ruler className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                            <span>Structural Specs</span>
                          </p>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#57534E]">
                            <span>Headboard: <strong className="text-[#18181B]">{specs.headSideHeightIn}</strong></span>
                            <span>Foot/Leg: <strong className="text-[#18181B]">{specs.legSideHeightIn}</strong></span>
                            <span>Side Rail: <strong className="text-[#18181B]">{specs.sideBarSize}</strong></span>
                            <span>Post Size: <strong className="text-[#18181B]">{specs.legThickness}</strong></span>
                          </div>
                        </div>
                      </div>

                      {/* RIGHT COLUMN: Full Product Page Configurator */}
                      <div className="lg:col-span-7 space-y-3.5">
                        <div>
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#143326] text-[#F5C56B] text-[10px] font-bold uppercase tracking-wider mb-1.5">
                            {normalizeBedCollection(inspectedCot.collection)} Wood
                          </span>
                          <h4 className="font-serif text-2xl sm:text-3xl font-bold text-[#143326] leading-tight">
                            {inspectedCot.name}
                          </h4>

                          {/* Rating & Stock Badge Row matching ProductFullPage */}
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-1.5 text-xs">
                              <span className="inline-flex items-center gap-0.5">
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`w-3.5 h-3.5 ${
                                      i < Math.round(ratingStats.average)
                                        ? 'fill-[#D4A14A] text-[#D4A14A]'
                                        : 'text-[#D6D3CE]'
                                    }`}
                                    aria-hidden="true"
                                  />
                                ))}
                              </span>
                              <span className="font-bold text-[#143326]">
                                {ratingStats.average.toFixed(1)}
                              </span>
                              <span className="text-[#57534E]">({ratingStats.count} Reviews)</span>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                draftOutOfStock
                                  ? 'bg-[#B91C1C] text-white'
                                  : 'bg-gradient-to-r from-[#143326] to-[#1D4A37] text-white border border-[#D4A14A]/50'
                              }`}
                            >
                              <Check className="w-3 h-3 text-[#F5C56B]" aria-hidden="true" />
                              {draftOutOfStock ? 'Out of Stock' : 'In Stock'}
                            </span>
                          </div>

                          {/* Signature Emerald Price Pill Row */}
                          <div className="mt-3 flex flex-wrap items-center gap-2.5">
                            <span className="inline-flex items-center px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#0F2A1F] via-[#143326] to-[#1D4836] border border-[#D4A14A]/70 shadow-sm font-sans text-xl sm:text-2xl font-extrabold text-[#F5C56B] tabular-nums">
                              {formatCurrency(draftPriceCents)}
                            </span>
                            {compareAtCents > draftPriceCents && (
                              <span className="text-sm text-[#78716C] line-through tabular-nums font-medium">
                                {formatCurrency(compareAtCents)}
                              </span>
                            )}
                            {draftSavingsCents > 0 && (
                              <span className="px-3 py-1 rounded-full bg-gradient-to-r from-[#F9E7BA] to-[#EED18C] border border-[#D4A14A]/70 text-[#5C3D0E] text-xs font-bold tabular-nums">
                                Save {formatCurrency(draftSavingsCents)}
                              </span>
                            )}
                          </div>
                        </div>

                        {isDraftSolid && (
                          <>
                        {/* Step 1: Select Wood Species */}
                        <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                              <Layers className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                              1. Select Wood Species
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(['Teak Wood', 'Mahogany Wood'] as WoodChoice[]).map((wc) => {
                              const active = draftWood === wc;
                              return (
                                <button
                                  key={wc}
                                  type="button"
                                  onClick={() => {
                                    setDraftWood(wc);
                                    const nextVars = getVariantsForWood(inspectedCot, wc);
                                    const list = nextVars.length > 0 ? nextVars : inspectedCot.variants;
                                    const sameSize =
                                      list.find((v) => v.sizeLabel === draftVariant?.sizeLabel) ||
                                      list[0];
                                    if (sameSize) setDraftVariantId(sameSize.id);
                                  }}
                                  className={`relative text-left px-3 py-2 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2 ${
                                    active
                                      ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-sm'
                                      : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                                  }`}
                                >
                                  <span
                                    aria-hidden="true"
                                    className={`w-3.5 h-3.5 rounded-full shrink-0 border ${
                                      wc === 'Teak Wood'
                                        ? 'bg-[#C48B3B] border-[#F5C56B]/60'
                                        : 'bg-[#6E3422] border-[#E2CFA8]/60'
                                    }`}
                                  />
                                  <span className="text-xs font-bold flex-1 truncate">{wc}</span>
                                  {active && (
                                    <span className="w-4 h-4 rounded-full bg-[#D4A14A] text-[#143326] flex items-center justify-center shrink-0">
                                      <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Step 2: Select Platform Base */}
                        <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                            <BedDouble className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                            2. Select Platform Base
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(['Plywood Platform', 'Full Solid Wood'] as PlatformChoice[]).map((pc) => {
                              const active = draftPlatform === pc;
                              const extraText =
                                pc === 'Full Solid Wood'
                                  ? `+${formatCurrency(fullWoodExtraCents)} extra`
                                  : 'Standard Included';
                              const deckImg =
                                pc === 'Full Solid Wood'
                                  ? (inspectedCot.fullSolidWoodImageUrl?.trim() || sideBarImg)
                                  : (inspectedCot.plywoodPlatformImageUrl?.trim() || plywoodImg);
                              return (
                                <button
                                  key={pc}
                                  type="button"
                                  onClick={() => {
                                    setDraftPlatform(pc);
                                    const targetUrl = resolveSolidPlatformImageUrl(inspectedCot, pc);
                                    const idx = photos.indexOf(targetUrl);
                                    setInspectedPhotoIdx(idx >= 0 ? idx : 0);
                                  }}
                                  className={`relative text-left p-2 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2.5 ${
                                    active
                                      ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-sm'
                                      : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                                  }`}
                                >
                                  <img
                                    src={deckImg}
                                    alt={pc}
                                    className="w-10 h-8 rounded-lg object-cover bg-white border border-[#E2CFA8] shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold leading-tight truncate">{pc}</p>
                                    <p
                                      className={`text-[10px] font-semibold mt-0.5 ${
                                        active
                                          ? 'text-[#F5C56B]'
                                          : pc === 'Full Solid Wood'
                                            ? 'text-[#B45309]'
                                            : 'text-[#15803D]'
                                      }`}
                                    >
                                      {extraText}
                                    </p>
                                  </div>
                                  {active && (
                                    <span className="w-4 h-4 rounded-full bg-[#D4A14A] text-[#143326] flex items-center justify-center shrink-0">
                                      <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                          </>
                        )}

                        {isDraftHybrid && (
                          <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                                <Layers className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                                1. Select Leg &amp; Build
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full bg-[#143326] text-[#F5C56B] text-[10px] font-semibold">
                                5-Year Warranty
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(['4x4 Leg (PH Top)', '4x3 Leg'] as HybridLegChoice[]).map((leg) => {
                                const active = draftLeg === leg;
                                return (
                                  <button
                                    key={leg}
                                    type="button"
                                    onClick={() => {
                                      setDraftLeg(leg);
                                      const targetUrl = resolveHybridLegImageUrl(inspectedCot, leg);
                                      const idx = photos.indexOf(targetUrl);
                                      setInspectedPhotoIdx(idx >= 0 ? idx : 0);
                                    }}
                                    className={`relative text-left px-3 py-2 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2 ${
                                      active
                                        ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-sm'
                                        : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs font-bold leading-tight truncate">
                                        {HYBRID_LEG_OPTIONS[leg].label}
                                      </p>
                                      <p
                                        className={`text-[10px] font-semibold mt-0.5 ${
                                          active ? 'text-[#F5C56B]' : 'text-[#57534E]'
                                        }`}
                                      >
                                        {computeHybridLegPriceRangeText(inspectedCot, leg)}
                                      </p>
                                    </div>
                                    {active && (
                                      <span className="w-4 h-4 rounded-full bg-[#D4A14A] text-[#143326] flex items-center justify-center shrink-0">
                                        <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Step 3: Select Cot Size */}
                        <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                              <BedDouble className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                              {isDraftSolid
                                ? '3. Select Cot Size'
                                : isDraftHybrid
                                  ? '2. Select Cot Size'
                                  : 'Select Size'}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF6EE] border border-[#E2CFA8] text-[10px] font-semibold text-[#5A421C]">
                              <BedDouble className="w-3 h-3" aria-hidden="true" />
                              {widthRule.dimLabel} · {widthRule.feetLabel}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {draftVariants.map((variant) => {
                              const selected = variant.id === draftVariant?.id;
                              const vSizeRule = getFeetWidthGroup(variant.sizeLabel);
                              const variantDynamicPrice = isDraftHybrid
                                ? computeHybridLegPriceCents(
                                    variant.sizeLabel,
                                    draftLeg,
                                    variant.priceCents,
                                    inspectedCot
                                  )
                                : isDraftSolid
                                  ? computeProductVariantPriceCents(
                                      inspectedCot,
                                      variant,
                                      draftWood,
                                      draftPlatform
                                    )
                                  : variant.priceCents;
                              return (
                                <button
                                  key={variant.id}
                                  type="button"
                                  onClick={() => setDraftVariantId(variant.id)}
                                  className={`relative text-left p-2.5 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2 ${
                                    selected
                                      ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-sm'
                                      : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                                  }`}
                                >
                                  <BedDouble
                                    className={`w-4.5 h-4.5 shrink-0 ${
                                      selected ? 'text-[#F5C56B]' : 'text-[#143326]'
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold leading-tight">
                                      {formatSizeDisplayLabel(variant.sizeLabel)}{' '}
                                      <span
                                        className={`font-normal ${
                                          selected ? 'text-white/75' : 'text-[#57534E]'
                                        }`}
                                      >
                                        {vSizeRule.dimLabel}
                                      </span>
                                    </p>
                                    <p
                                      className={`text-sm font-extrabold tabular-nums mt-0.5 ${
                                        selected ? 'text-[#F5C56B]' : 'text-[#143326]'
                                      }`}
                                    >
                                      {formatCurrency(variantDynamicPrice)}
                                    </p>
                                    <p
                                      className={`text-[10px] mt-0.5 ${
                                        selected ? 'text-white/75' : 'text-[#57534E]'
                                      }`}
                                    >
                                      {variant.stockQuantity} in stock
                                    </p>
                                  </div>
                                  {selected && (
                                    <span className="w-4 h-4 rounded-full bg-[#D4A14A] text-[#143326] flex items-center justify-center shrink-0">
                                      <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="pt-1 flex items-center gap-3">
                          <button
                            type="button"
                            disabled={draftOutOfStock}
                            onClick={() => {
                              setSelectedCotId(inspectedCot.id);
                              if (isDraftSolid) {
                                setSelectedWood(draftWood);
                                setSelectedPlatform(draftPlatform);
                              }
                              if (isDraftHybrid) {
                                setSelectedLeg(draftLeg);
                              }
                              if (
                                draftVariant &&
                                (draftVariant.sizeLabel === 'Single' ||
                                  draftVariant.sizeLabel === 'Diwan' ||
                                  draftVariant.sizeLabel === 'Queen' ||
                                  draftVariant.sizeLabel === 'King')
                              ) {
                                setSelectedSize(draftVariant.sizeLabel);
                              }
                              setInspectedCot(null);
                              setCotModalCollection(null);
                            }}
                            className="flex-1 h-11 px-5 rounded-xl bg-[#143326] hover:bg-[#1E4735] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                          >
                            <Check className="w-4 h-4 text-[#F5C56B]" aria-hidden="true" />
                            <span>
                              {draftOutOfStock
                                ? 'Currently Out of Stock'
                                : isDraftSolid
                                  ? `Select ${draftWood} · ${draftPlatform} for Combo`
                                  : isDraftHybrid
                                    ? `Select ${HYBRID_LEG_OPTIONS[draftLeg].label} (5-Yr) for Combo`
                                    : `Select ${inspectedCot.name} for Combo`}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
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
                        onClick={() => openCotInspector(cot)}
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
                            {selected ? 'Selected · Details →' : 'View Details →'}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DR. WELL CARE STYLE FULL MATTRESS CONFIGURATOR POPUP */}
      {mattressModalCategory && (() => {
        const draftMattress =
          mattressModalModels.find((m) => m.slug === draftMattressSlug) || mattressModalModels[0];
        if (!draftMattress) return null;

        const draftIdx = Math.max(0, mattressModalModels.findIndex((m) => m.slug === draftMattress.slug));
        const matchedVariant = matchMattressVariant(draftMattress, draftMattressSize) || draftMattress.variants[0];
        if (!matchedVariant) return null;

        const priceRupees = matchedVariant.priceRupees;
        const mrpRupees = matchedVariant.mrpRupees || Math.round(priceRupees * 1.25);
        const saveRupees = Math.max(0, mrpRupees - priceRupees);
        const savePct = mrpRupees > 0 ? Math.round((saveRupees / mrpRupees) * 100) : 0;
        const dimNums = matchedVariant.dimensions.match(/\d+/g);
        const sqFt =
          dimNums && dimNums.length >= 2
            ? Math.round((Number(dimNums[0]) * Number(dimNums[1])) / 144)
            : 18;
        const ratePerSqFt = sqFt > 0 ? Math.round(priceRupees / sqFt) : priceRupees;

        const cleanTitle = draftMattress.name
          .replace(/\s*\(Foam\)\s*/i, ' ')
          .replace(/\s*—\s*\d+["”]\s*$/, '')
          .trim();
        const titleWords = cleanTitle.split(/\s+/);
        const leadWord = titleWords[0] || cleanTitle;
        const tailWords = titleWords.slice(1).join(' ');

        const cycleModel = (dir: -1 | 1) => {
          if (mattressModalModels.length <= 1) return;
          const next = (draftIdx + dir + mattressModalModels.length) % mattressModalModels.length;
          setDraftMattressSlug(mattressModalModels[next].slug);
          setMattressZoomLens(null);
        };

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label={`${cleanTitle} details and size configuration`}
            onClick={() => setMattressModalCategory(null)}
          >
            <div
              className="w-full max-w-5xl max-h-[92vh] rounded-3xl bg-white border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Crisp Header Bar */}
              <div className="px-5 py-3.5 bg-[#0B172A] text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#65B32E]/20 border border-[#65B32E]/50 text-[#86EFAC] font-mono text-[10px] font-bold uppercase tracking-wider shrink-0">
                    Dr. Well Care
                  </span>
                  <p className="text-xs sm:text-sm font-medium text-white/90 truncate">
                    {mattressModalCategory} · {draftMattress.thicknessLabel} Profile
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close mattress configurator"
                  onClick={() => setMattressModalCategory(null)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Main 2-Column Dr. Well Care Product Layout */}
              <div className="p-4 sm:p-7 overflow-y-auto bg-white">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                  {/* LEFT COLUMN: Studio Viewport with Zoom Loupe + Arrows + Thumbnails */}
                  <div className="lg:col-span-6 space-y-3">
                    <div
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const px = e.clientX - rect.left;
                        const py = e.clientY - rect.top;
                        setMattressZoomLens({
                          xPct: Math.min(100, Math.max(0, (px / rect.width) * 100)),
                          yPct: Math.min(100, Math.max(0, (py / rect.height) * 100)),
                          px,
                          py,
                        });
                      }}
                      onMouseLeave={() => setMattressZoomLens(null)}
                      className="relative aspect-[4/3] w-full rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-xs cursor-crosshair"
                    >
                      <ResilientImage
                        src={draftMattress.imageUrl}
                        alt={draftMattress.name}
                        className="w-full h-full object-contain p-2"
                      />

                      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0F172A]/85 text-white text-[10px] font-bold uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#65B32E]" />
                        Luxury
                      </span>

                      <span className="hidden sm:flex absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 border border-[#E5E7EB] text-[#475569] items-center justify-center shadow-2xs pointer-events-none">
                        <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>

                      {mattressZoomLens && (
                        <div
                          aria-hidden="true"
                          className="hidden sm:block pointer-events-none absolute z-20 w-40 h-40 rounded-2xl border-2 border-white shadow-[0_18px_45px_rgba(0,0,0,0.3)] bg-white bg-no-repeat"
                          style={{
                            left: `${mattressZoomLens.px}px`,
                            top: `${mattressZoomLens.py}px`,
                            transform: 'translate(-50%, -50%)',
                            backgroundImage: `url("${draftMattress.imageUrl}")`,
                            backgroundSize: '230%',
                            backgroundPosition: `${mattressZoomLens.xPct}% ${mattressZoomLens.yPct}%`,
                          }}
                        />
                      )}

                      {mattressModalModels.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cycleModel(-1);
                            }}
                            aria-label="Previous thickness model"
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/95 border border-[#E2E8F0] text-[#0F172A] shadow-sm flex items-center justify-center hover:bg-white cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cycleModel(1);
                            }}
                            aria-label="Next thickness model"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-white/95 border border-[#E2E8F0] text-[#0F172A] shadow-sm flex items-center justify-center hover:bg-white cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>

                    {/* Thickness Photo Thumbnails */}
                    <div className="flex flex-wrap items-center gap-2">
                      {mattressModalModels.map((m) => {
                        const activeThumb = m.slug === draftMattress.slug;
                        return (
                          <button
                            key={m.slug}
                            type="button"
                            onClick={() => {
                              setDraftMattressSlug(m.slug);
                              setMattressZoomLens(null);
                            }}
                            className={`relative w-18 h-14 rounded-xl overflow-hidden border-2 bg-white cursor-pointer transition-all ${
                              activeThumb
                                ? 'border-[#0284C7] ring-2 ring-[#0284C7]/25'
                                : 'border-[#E2E8F0] opacity-75 hover:opacity-100'
                            }`}
                          >
                            <ResilientImage
                              src={m.imageUrl}
                              alt={m.name}
                              className="w-full h-full object-contain p-0.5"
                            />
                            <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded bg-[#0B172A]/85 text-white font-mono text-[9px] font-bold">
                              {m.thicknessLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-xs text-[#475569] leading-relaxed">
                      {draftMattress.description}
                    </p>

                    {draftMattress.benefits && draftMattress.benefits.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {draftMattress.benefits.map((b) => (
                          <span
                            key={b}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-medium text-[#0F172A]"
                          >
                            <Check className="w-3 h-3 text-[#65B32E]" aria-hidden="true" />
                            <span>{b}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* RIGHT COLUMN: Dr. Well Care Configurator & Warranty Shield */}
                  <div className="lg:col-span-6 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#0F172A] text-white font-bold uppercase tracking-wider text-[10px]">
                            Best Seller
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF9C3] text-[#854D0E] font-semibold">
                            <Star className="w-3 h-3 fill-[#EAB308] text-[#EAB308]" aria-hidden="true" />
                            {(draftMattress.ratingAvg ?? 4.8).toFixed(1)} ({draftMattress.ratingCount ?? 740} reviews)
                          </span>
                        </div>

                        <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-[#0F172A]">
                          <span>{leadWord}</span>
                          {tailWords && (
                            <>
                              {' '}
                              <span className="bg-gradient-to-r from-[#0284C7] to-[#16A34A] bg-clip-text text-transparent">
                                {tailWords}
                              </span>
                            </>
                          )}{' '}
                          <span className="text-base sm:text-lg font-bold text-[#64748B]">
                            ({draftMattress.thicknessLabel})
                          </span>
                        </h3>

                        <div className="flex flex-wrap items-baseline gap-2.5 pt-0.5">
                          <span className="text-2xl sm:text-3xl font-extrabold text-[#16A34A] tabular-nums">
                            {formatCurrency(Math.round(priceRupees * 100))}
                          </span>
                          {mrpRupees > priceRupees && (
                            <span className="text-sm text-[#94A3B8] line-through tabular-nums">
                              {formatCurrency(Math.round(mrpRupees * 100))}
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-[#475569] font-medium">
                          Size: <strong className="text-[#0F172A]">{matchedVariant.dimensions}</strong> ({sqFt} sq.ft)
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {saveRupees > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] text-[11px] font-bold">
                              You save {formatCurrency(Math.round(saveRupees * 100))} ({savePct}% OFF)
                            </span>
                          )}
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#0369A1] text-[11px] font-semibold">
                            Rate: ₹{ratePerSqFt}/Sq.Ft
                          </span>
                        </div>
                      </div>

                      {/* Vertical Official Warranty Shield Card */}
                      <div className="rounded-2xl bg-[#0B172A] text-white px-3.5 py-3 text-center shrink-0 border border-[#1E293B] shadow-md min-w-[78px]">
                        <ShieldCheck className="w-4 h-4 text-[#86EFAC] mx-auto mb-1" aria-hidden="true" />
                        <p className="text-xl font-extrabold leading-none tabular-nums">
                          {draftMattress.warrantyYears}
                        </p>
                        <p className="text-[9px] font-bold tracking-widest text-white/80 uppercase mt-0.5">
                          Year
                        </p>
                        <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-[#65B32E] text-[#0B172A] text-[9px] font-extrabold uppercase tracking-wider">
                          Warranty
                        </span>
                      </div>
                    </div>

                    {/* Select Size (Single / Double / Queen / King) */}
                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-bold text-[#0F172A]">Select Size</p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {SIZE_CHOICES.map((sz) => {
                          const mv = matchMattressVariant(draftMattress, sz.id) || draftMattress.variants[0];
                          const isSz = draftMattressSize === sz.id;
                          return (
                            <button
                              key={sz.id}
                              type="button"
                              onClick={() => setDraftMattressSize(sz.id)}
                              className={`relative rounded-xl border p-2.5 text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                isSz
                                  ? 'border-2 border-[#0F172A] bg-white shadow-xs'
                                  : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#94A3B8]'
                              }`}
                            >
                              <div>
                                <p className="text-xs font-bold text-[#0F172A]">{sz.label}</p>
                                <p className="text-[11px] font-mono text-[#64748B]">
                                  {mv?.dimensions || sz.dim}
                                </p>
                              </div>
                              {isSz && (
                                <Check className="w-4 h-4 text-[#0F172A] shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Select Thickness (Dynamic Category Thicknesses) */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-[#0F172A]">Select Thickness</p>
                        <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold uppercase tracking-wider">
                          3D Engineered Profile
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {mattressModalModels.map((m) => {
                          const isThick = m.slug === draftMattress.slug;
                          const inchNum = (m.thicknessLabel || '').replace(/[^0-9.]/g, '') || m.thicknessLabel || '6';
                          return (
                            <button
                              key={m.slug}
                              type="button"
                              onClick={() => {
                                setDraftMattressSlug(m.slug);
                                setMattressZoomLens(null);
                              }}
                              className={`relative rounded-xl border p-3 text-left transition-all cursor-pointer ${
                                isThick
                                  ? 'border-[#0284C7] bg-gradient-to-br from-[#0B172A] via-[#0E2439] to-[#0F2A2E] text-white shadow-md'
                                  : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#94A3B8]'
                              }`}
                            >
                              {isThick && (
                                <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#65B32E] text-[#0B172A] flex items-center justify-center">
                                  <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                                </span>
                              )}
                              <div className="flex items-baseline gap-1 mt-1">
                                <span className="text-lg font-extrabold leading-none">{inchNum}</span>
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-wider ${
                                    isThick ? 'text-[#86EFAC]' : 'text-[#64748B]'
                                  }`}
                                >
                                  Inch
                                </span>
                              </div>
                              <p
                                className={`text-[10px] mt-1 truncate ${
                                  isThick ? 'text-white/75' : 'text-[#64748B]'
                                }`}
                              >
                                {m.name.replace(/\s*\(Foam\)\s*/i, ' ')}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Select Fabric Color */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#475569]">
                          Select Fabric Color: <strong className="text-[#0F172A]">{draftFabricColor}</strong>
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {([
                          { id: 'Pure White', dot: 'bg-white border border-[#CBD5E1]' },
                          { id: 'Royal Blue', dot: 'bg-[#2563EB]' },
                          { id: 'Slate Gray', dot: 'bg-[#64748B]' },
                        ] as const).map((fc) => {
                          const activeColor = draftFabricColor === fc.id;
                          return (
                            <button
                              key={fc.id}
                              type="button"
                              onClick={() => setDraftFabricColor(fc.id)}
                              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
                                activeColor
                                  ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                                  : 'bg-white text-[#334155] border-[#E2E8F0] hover:border-[#94A3B8]'
                              }`}
                            >
                              <span className={`w-3 h-3 rounded-full ${fc.dot}`} aria-hidden="true" />
                              <span>{fc.id}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Primary Green Combo Selection CTA */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMattressSlug(draftMattress.slug);
                        setSelectedSize(draftMattressSize);
                        setMattressModalCategory(null);
                      }}
                      className="w-full h-12 rounded-xl bg-[#65B32E] hover:bg-[#579E25] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>
                        Select {cleanTitle} ({draftMattress.thicknessLabel}) — {formatCurrency(Math.round(priceRupees * 100))}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
}
