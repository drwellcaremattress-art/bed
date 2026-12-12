import { useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  Crown,
  Heart,
  Layers,
  Maximize2,
  Minus,
  MoveDiagonal2,
  Play,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import {
  DEFAULT_SOFA_COLORS,
  normalizeBedCollection,
  type BedSize,
  type BedVariant,
  type HybridLegChoice,
  type MattressProduct,
  type MattressVariant,
  type PlatformChoice,
  type SofaColorChoice,
  type WoodBedProduct,
  type WoodChoice,
} from '../types/inventory.ts';
import { formatCurrency } from '../lib/storeApi.ts';
import {
  matchMattressVariant,
  recommendedMattressDimension,
  resolveSuggestedMattresses,
} from '../lib/mattresses.ts';
import { getProductRatingStats } from '../lib/reviews.ts';
import {
  computeHybridLegPriceCents,
  computeHybridLegPriceRangeText,
  computeProductVariantPriceCents,
  defaultWoodForProduct,
  formatSizeDisplayLabel,
  getFeetWidthGroup,
  getFullWoodExtraCents,
  getVariantOptionBadge,
  getVariantsForWood,
  HYBRID_LEG_OPTIONS,
  resolveHybridLegImageUrl,
  resolveSolidPlatformImageUrl,
  resolveWoodMedia,
  WOOD_OPTIONS,
} from '../lib/woodPricing.ts';
import { ResilientImage } from './ResilientImage.tsx';
import { ProductCard } from './ProductCard.tsx';
import { ProductReviewsSection } from './ProductReviewsSection.tsx';
import { Warranty10Year3D } from './Warranty10Year3D.tsx';
import sideBarImg from '../assets/images/section view/Teak Wood Rail with Measurement Arrow.png';
import plywoodImg from '../assets/images/section view/Layered Plywood Corner Close-Up.png';

interface ProductFullPageProps {
  product: WoodBedProduct;
  allProducts: WoodBedProduct[];
  wishlistIds: string[];
  cartQuantitiesByVariant: Record<string, number>;
  mattresses?: MattressProduct[];
  onBack: () => void;
  onSelectProduct: (product: WoodBedProduct) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (
    product: WoodBedProduct,
    variant: BedVariant,
    quantity: number,
    options?: {
      woodChoice?: WoodChoice;
      platformChoice?: PlatformChoice;
      legChoice?: HybridLegChoice;
      colorChoice?: SofaColorChoice;
    }
  ) => void;
  onAddMattressToCart?: (
    mattress: MattressProduct,
    variant: MattressVariant,
    cotSize: BedSize
  ) => void;
}

export function ProductFullPage({
  product,
  allProducts,
  wishlistIds,
  cartQuantitiesByVariant,
  mattresses = [],
  onBack,
  onSelectProduct,
  onToggleWishlist,
  onAddToCart,
  onAddMattressToCart,
}: ProductFullPageProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState<string>(product.imageUrl);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomLens, setZoomLens] = useState<{ xPct: number; yPct: number; px: number; py: number } | null>(null);
  const [selectedWood, setSelectedWood] = useState<WoodChoice>(() =>
    defaultWoodForProduct(product.woodSpecies)
  );
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformChoice>('Plywood Platform');
  const [selectedLeg, setSelectedLeg] = useState<HybridLegChoice>('4x4 Leg (PH Top)');
  const resolvedSofaColors =
    product.colorOptions && product.colorOptions.length > 0
      ? product.colorOptions
      : DEFAULT_SOFA_COLORS;
  const [selectedSofaColor, setSelectedSofaColor] = useState<SofaColorChoice>(
    () => resolvedSofaColors[0]?.name || 'White'
  );

  useEffect(() => {
    const initialWood = defaultWoodForProduct(product.woodSpecies);
    const woodVars = getVariantsForWood(product, initialWood);
    const firstInStock =
      woodVars.find((v) => v.stockQuantity > 0) || woodVars[0] || product.variants[0];
    setSelectedVariantId(firstInStock?.id || '');
    setQuantity(1);
    setSelectedWood(initialWood);
    const col = normalizeBedCollection(product.collection);
    const initialColors =
      product.colorOptions && product.colorOptions.length > 0
        ? product.colorOptions
        : DEFAULT_SOFA_COLORS;
    setActiveImage(
      firstInStock?.imageUrl ||
        (col === 'Hybrid'
          ? resolveHybridLegImageUrl(product, '4x4 Leg (PH Top)')
          : col === 'Solid'
            ? resolveSolidPlatformImageUrl(product, 'Plywood Platform')
            : resolveWoodMedia(product, initialWood).mainImage)
    );
    setLightboxOpen(false);
    setSelectedPlatform('Plywood Platform');
    setSelectedLeg('4x4 Leg (PH Top)');
    setSelectedSofaColor(initialColors[0]?.name || 'White');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product]);

  const woodVariants = getVariantsForWood(product, selectedWood);
  const selectedVariant =
    woodVariants.find((v) => v.id === selectedVariantId) || woodVariants[0] || product.variants[0];

  const relatedProducts = useMemo(() => {
    const pool = allProducts.filter((p) => p.id !== product.id);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 3);
  }, [allProducts, product.id]);

  if (!selectedVariant) return null;

  const widthRule = getFeetWidthGroup(selectedVariant.sizeLabel);
  const alreadyInBag = cartQuantitiesByVariant[selectedVariant.id] || 0;
  const remainingAvailable = Math.max(0, selectedVariant.stockQuantity - alreadyInBag);
  const isOutOfStock = selectedVariant.stockQuantity === 0;
  const isMaxedInBag = !isOutOfStock && remainingAvailable === 0;
  const isWished = wishlistIds.includes(product.id);
  const woodSpec = WOOD_OPTIONS[selectedWood];
  const isTeak = selectedWood === 'Teak Wood';
  const woodMedia = resolveWoodMedia(product, selectedWood);
  const suggestedMattresses = resolveSuggestedMattresses(product, mattresses, 3);
  const recMattressDim = recommendedMattressDimension(
    selectedVariant.sizeLabel,
    selectedVariant.suggestedMattressDim
  );
  const colNormalized = normalizeBedCollection(product.collection);
  const isSolidWood = colNormalized === 'Solid';
  const isHybridWood = colNormalized === 'Hybrid';
  const isReclinerModel = colNormalized === 'Recliner';
  const isSofaModel = colNormalized === 'Upholstery Sofa';
  const isSeatingModel = isReclinerModel || isSofaModel;
  const isCotModel =
    colNormalized === 'Solid' ||
    colNormalized === 'Hybrid' ||
    colNormalized === 'Upholstery Cot';
  const woodImageUrl = woodMedia.mainImage;
  const fullWoodExtraCents = getFullWoodExtraCents(product, selectedWood);
  const activePriceCents = isSolidWood
    ? computeProductVariantPriceCents(
        product,
        selectedVariant,
        selectedWood,
        selectedPlatform
      )
    : isHybridWood
      ? computeHybridLegPriceCents(
          selectedVariant.sizeLabel,
          selectedLeg,
          selectedVariant.priceCents,
          product
        )
      : selectedVariant.priceCents;
  const ratingStats = getProductRatingStats(product.id);

  // Subtle compare-at workshop MRP (+12% rounded to nearest 1000 rupees)
  const compareAtCents = Math.round((activePriceCents * 1.125) / 100000) * 100000;
  const savingsCents = Math.max(0, compareAtCents - activePriceCents);

  const seenGallery = new Set<string>([woodImageUrl].filter(Boolean));
  const extraVariantPhotos = [
    ...product.variants.map((v) => v.imageUrl || ''),
    ...(product.colorOptions?.map((c) => c.imageUrl || '') || []),
    product.hybrid4x4ImageUrl || '',
    product.hybrid4x3ImageUrl || '',
    product.plywoodPlatformImageUrl || '',
    product.fullSolidWoodImageUrl || '',
  ].filter(Boolean);
  const uniqueGalleryImages = [...woodMedia.galleryImages, ...extraVariantPhotos].filter((gUrl) => {
    const clean = (gUrl || '').trim();
    if (!clean || seenGallery.has(clean)) return false;
    seenGallery.add(clean);
    return true;
  });

  const galleryThumbs = [
    { src: woodImageUrl, label: product.name, isVideo: false },
    ...uniqueGalleryImages.map((gUrl, idx) => ({
      src: gUrl,
      label: `${product.name} View ${idx + 2}`,
      isVideo: false,
    })),
    ...(woodMedia.videoUrl
      ? [{ src: woodMedia.videoUrl, label: `${product.name} Video`, isVideo: true }]
      : []),
  ];

  const isVideoActive = Boolean(woodMedia.videoUrl && activeImage === woodMedia.videoUrl);
  const toYoutubeEmbed = (raw: string): string | null => {
    const m = raw.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
    return m ? `https://www.youtube.com/embed/${m[1]}` : null;
  };

  const handleConfirmAdd = () => {
    if (remainingAvailable <= 0) return;
    onAddToCart(
      product,
      selectedVariant,
      Math.min(quantity, remainingAvailable),
      isSolidWood
        ? {
            woodChoice: selectedWood,
            platformChoice: selectedPlatform,
          }
        : isHybridWood
          ? {
              legChoice: selectedLeg,
            }
          : isSofaModel
            ? {
                colorChoice: selectedSofaColor,
              }
            : undefined
    );
  };

  return (
    <div className="bg-[#FAF6EE] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F3A2E] hover:text-[#C9924A] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Collection</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${isWished
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
              : 'border-[#E2CFA8] bg-white text-[#18181B] hover:bg-[#F3ECE1]'
              }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-current' : ''}`} aria-hidden="true" />
            <span>{isWished ? 'Saved' : 'Save'}</span>
          </button>
        </div>

        {/* Main 2-Column Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* LEFT COLUMN: Properly Aligned Gallery + Dimensions Bar */}
          <div className="lg:col-span-7 space-y-4">
            {/* Main Large Viewport with Cursor Magnifying Loupe or Video Player */}
            <div
              onMouseMove={(e) => {
                if (isVideoActive) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const px = e.clientX - rect.left;
                const py = e.clientY - rect.top;
                const xPct = Math.min(100, Math.max(0, (px / rect.width) * 100));
                const yPct = Math.min(100, Math.max(0, (py / rect.height) * 100));
                setZoomLens({ xPct, yPct, px, py });
              }}
              onMouseLeave={() => setZoomLens(null)}
              className={`relative w-full rounded-3xl overflow-hidden border border-[#E2CFA8] bg-white shadow-[0_18px_45px_-15px_rgba(31,24,16,0.14)] ${isVideoActive ? '' : 'cursor-crosshair'
                }`}
            >
              <div className="aspect-[4/3] sm:aspect-[16/11] w-full overflow-hidden bg-white p-2 sm:p-4">
                {isVideoActive ? (
                  (() => {
                    const yt = toYoutubeEmbed(activeImage);
                    return yt ? (
                      <iframe
                        src={yt}
                        title={`${product.name} Video`}
                        className="w-full h-full rounded-2xl border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        src={activeImage}
                        controls
                        playsInline
                        className="w-full h-full rounded-2xl object-contain bg-black"
                      />
                    );
                  })()
                ) : (
                  <ResilientImage
                    src={activeImage}
                    alt={product.name}
                    className="w-full h-full object-contain"
                  />
                )}
              </div>

              {/* Cursor-Following Rounded Square Magnifier Loupe */}
              {!isVideoActive && zoomLens && (
                <div
                  aria-hidden="true"
                  className="hidden sm:flex items-center justify-center pointer-events-none absolute z-20 w-48 h-48 rounded-2xl border-2 border-white shadow-[0_20px_50px_rgba(0,0,0,0.35)] bg-no-repeat"
                  style={{
                    left: `${zoomLens.px}px`,
                    top: `${zoomLens.py}px`,
                    transform: 'translate(-50%, -50%)',
                    backgroundImage: `url("${activeImage}")`,
                    backgroundSize: '240%',
                    backgroundPosition: `${zoomLens.xPct}% ${zoomLens.yPct}%`,
                  }}
                >
                  <span className="w-3 h-3 rounded-full border border-white/90 bg-white/25 shadow-xs" />
                </div>
              )}

              {/* Expand Button */}
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Expand image"
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-[#E6DFD3] text-[#18181B] flex items-center justify-center shadow-xs hover:bg-white cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Clean Aligned Horizontal Gallery Thumbnails */}
            {galleryThumbs.length > 1 && (
              <div className="flex flex-wrap items-center gap-2.5">
                {galleryThumbs.map((thumb) => {
                  const active = activeImage === thumb.src;
                  return (
                    <button
                      key={thumb.label}
                      type="button"
                      onClick={() => setActiveImage(thumb.src)}
                      aria-label={`View ${thumb.label}`}
                      className={`w-20 h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-white p-0.5 shadow-2xs shrink-0 ${active
                          ? 'border-[#143326] ring-2 ring-[#D4A14A]/50'
                          : 'border-[#E6DFD3] hover:border-[#C9924A]'
                        }`}
                    >
                      {thumb.isVideo ? (
                        <div className="w-full h-full rounded-lg bg-[#143326] text-[#F5C56B] flex flex-col items-center justify-center gap-0.5">
                          <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                          <span className="text-[9px] font-bold uppercase tracking-wider">Video</span>
                        </div>
                      ) : (
                        <ResilientImage
                          src={thumb.src}
                          alt={thumb.label}
                          className="w-full h-full object-contain rounded-lg"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Royal Luxury Buy Box */}
          <div className="lg:col-span-5 space-y-4">
            {/* Gold Pill Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#F9E7BA] via-[#F2D794] to-[#E9C46A]/85 border border-[#D4A14A]/70 text-[11px] font-bold text-[#4A3310] shadow-2xs">
              <Crown className="w-3.5 h-3.5 text-[#8A5A14]" aria-hidden="true" />
              <span>
                {isReclinerModel
                  ? 'Signature Recliner Collection'
                  : isSofaModel
                    ? 'Upholstery Sofa Collection'
                    : isHybridWood
                      ? 'Hybrid Wood · 5-Year Warranty'
                      : `Premium ${isTeak ? 'Teak' : 'Mahogany'} Collection`}
              </span>
            </div>

            <div>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-bold text-[#143326] leading-[1.08] tracking-tight">
                {product.name}
              </h1>

              {/* Rating & IN STOCK Pill Row */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <a
                  href="#product-reviews"
                  className="inline-flex items-center gap-2 text-xs text-[#18181B] hover:underline"
                >
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${i < Math.round(ratingStats.average)
                          ? 'fill-[#D4A14A] text-[#D4A14A]'
                          : 'text-[#D6D3CE]'
                          }`}
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                  <span className="font-bold text-[#143326]">{ratingStats.average.toFixed(1)}</span>
                  <span className="text-[#57534E]">({ratingStats.count} Reviews)</span>
                </a>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shadow-2xs ${isOutOfStock
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-gradient-to-r from-[#143326] to-[#1D4A37] text-white border border-[#D4A14A]/50'
                    }`}
                >
                  <Check className="w-3 h-3 text-[#F5C56B]" aria-hidden="true" />
                  {isOutOfStock ? 'Out of Stock' : 'In Stock'}
                </span>
              </div>

              {/* Signature Emerald Price Pill Row */}
              <div className="mt-3.5 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center px-5 py-2 rounded-xl bg-gradient-to-r from-[#0F2A1F] via-[#143326] to-[#1D4836] border border-[#D4A14A]/70 shadow-md font-sans text-2xl sm:text-3xl font-extrabold text-[#F5C56B] tabular-nums">
                  {formatCurrency(activePriceCents)}
                </span>
                <span className="text-base text-[#78716C] line-through tabular-nums font-medium">
                  {formatCurrency(compareAtCents)}
                </span>
                {savingsCents > 0 && (
                  <span className="px-3.5 py-1 rounded-full bg-gradient-to-r from-[#F9E7BA] to-[#EED18C] border border-[#D4A14A]/70 text-[#5C3D0E] text-xs font-bold tabular-nums shadow-2xs">
                    Save {formatCurrency(savingsCents)}
                  </span>
                )}
              </div>
            </div>

            {isSolidWood && (
              <>
                {/* Step 1: Select Wood Species */}
                <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                  <Layers className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                  1. Select Wood Species
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['Teak Wood', 'Mahogany Wood'] as WoodChoice[]).map((wc) => {
                  const opt = WOOD_OPTIONS[wc];
                  const active = selectedWood === wc;
                  return (
                    <button
                      key={wc}
                      type="button"
                      onClick={() => {
                        setSelectedWood(wc);
                        const nextVars = getVariantsForWood(product, wc);
                        const sameSize =
                          nextVars.find((v) => v.sizeLabel === selectedVariant.sizeLabel) ||
                          nextVars[0];
                        if (sameSize) setSelectedVariantId(sameSize.id);
                      }}
                      className={`relative text-left px-3.5 py-2.5 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2.5 ${active
                        ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-md'
                        : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                        }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-3.5 h-3.5 rounded-full shrink-0 border ${wc === 'Teak Wood'
                            ? 'bg-[#C48B3B] border-[#F5C56B]/60'
                            : 'bg-[#6E3422] border-[#E2CFA8]/60'
                          }`}
                      />
                      <span className="text-xs font-bold flex-1 truncate">{opt.label}</span>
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
            <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2.5 shadow-2xs">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                <BedDouble className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                2. Select Platform Base
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['Plywood Platform', 'Full Solid Wood'] as PlatformChoice[]).map((pc) => {
                  const active = selectedPlatform === pc;
                  const extraText =
                    pc === 'Full Solid Wood'
                      ? `+${formatCurrency(fullWoodExtraCents)} extra`
                      : 'Standard Included';
                  const deckImg =
                    pc === 'Full Solid Wood'
                      ? (product.fullSolidWoodImageUrl?.trim() || sideBarImg)
                      : (product.plywoodPlatformImageUrl?.trim() || plywoodImg);
                  return (
                    <button
                      key={pc}
                      type="button"
                      onClick={() => {
                        setSelectedPlatform(pc);
                        const nextImg = resolveSolidPlatformImageUrl(product, pc);
                        if (nextImg) setActiveImage(nextImg);
                      }}
                      className={`relative text-left p-2 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2.5 ${active
                        ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-md'
                        : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                        }`}
                    >
                      <img
                        src={deckImg}
                        alt={pc}
                        className="w-11 h-8 rounded-lg object-cover bg-white border border-[#E2CFA8] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold leading-tight truncate">{pc}</p>
                        <p
                          className={`text-[10px] font-semibold mt-0.5 ${active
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

            {isHybridWood && (
              <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2.5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                    <Layers className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                    1. Select Leg &amp; Build
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#143326] text-[#F5C56B] text-[10px] font-semibold">
                    5-Year Warranty
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['4x4 Leg (PH Top)', '4x3 Leg'] as HybridLegChoice[]).map((leg) => {
                    const opt = HYBRID_LEG_OPTIONS[leg];
                    const active = selectedLeg === leg;
                    const rangeText = computeHybridLegPriceRangeText(product, leg);
                    return (
                      <button
                        key={leg}
                        type="button"
                        onClick={() => {
                          setSelectedLeg(leg);
                          const nextImg = resolveHybridLegImageUrl(product, leg);
                          if (nextImg) setActiveImage(nextImg);
                        }}
                        className={`relative text-left px-3.5 py-2.5 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2.5 ${active
                          ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-md'
                          : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                          }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold leading-tight truncate">{opt.label}</p>
                          <p
                            className={`text-[10px] font-semibold mt-0.5 ${active ? 'text-[#F5C56B]' : 'text-[#57534E]'
                              }`}
                          >
                            {rangeText} · 5-Yr Warranty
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

            {/* Step 3: Select Cot Size / Seating */}
            <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                  {isSeatingModel ? (
                    <Armchair className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                  ) : (
                    <BedDouble className="w-3.5 h-3.5 text-[#A6752A]" aria-hidden="true" />
                  )}
                  {isSolidWood
                    ? '3. Select Cot Size'
                    : isHybridWood
                      ? '2. Select Cot Size'
                      : isSeatingModel
                        ? 'Select Seating'
                        : 'Select Size'}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF6EE] border border-[#E2CFA8] text-[10px] font-semibold text-[#5A421C]">
                  {isSeatingModel ? (
                    <Armchair className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <BedDouble className="w-3 h-3" aria-hidden="true" />
                  )}
                  {isCotModel
                    ? `${widthRule.dimLabel} · ${widthRule.feetLabel}`
                    : getVariantOptionBadge(selectedVariant.sizeLabel, colNormalized)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {woodVariants.map((variant) => {
                  const selected = variant.id === selectedVariant.id;
                  const vSizeRule = getFeetWidthGroup(variant.sizeLabel);
                  const optionSubLabel = isCotModel
                    ? vSizeRule.dimLabel
                    : getVariantOptionBadge(variant.sizeLabel, colNormalized);
                  const variantDynamicPrice = isSolidWood
                    ? computeProductVariantPriceCents(
                        product,
                        variant,
                        selectedWood,
                        selectedPlatform
                      )
                    : isHybridWood
                      ? computeHybridLegPriceCents(
                          variant.sizeLabel,
                          selectedLeg,
                          variant.priceCents,
                          product
                        )
                      : variant.priceCents;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                        if (variant.imageUrl) {
                          setActiveImage(variant.imageUrl);
                        }
                      }}
                      className={`relative text-left p-3 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2.5 ${selected
                        ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-md'
                        : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                        }`}
                    >
                      {isSeatingModel ? (
                        <Armchair
                          className={`w-5 h-5 shrink-0 ${selected ? 'text-[#F5C56B]' : 'text-[#143326]'}`}
                          aria-hidden="true"
                        />
                      ) : (
                        <BedDouble
                          className={`w-5 h-5 shrink-0 ${selected ? 'text-[#F5C56B]' : 'text-[#143326]'}`}
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold leading-tight">
                          {formatSizeDisplayLabel(variant.sizeLabel, colNormalized)}{' '}
                          <span className={`font-normal ${selected ? 'text-white/75' : 'text-[#57534E]'}`}>
                            {optionSubLabel}
                          </span>
                        </p>
                        <p
                          className={`text-sm font-extrabold tabular-nums mt-0.5 ${selected ? 'text-[#F5C56B]' : 'text-[#143326]'
                            }`}
                        >
                          {formatCurrency(variantDynamicPrice)}
                        </p>
                        <p className={`text-[10px] mt-0.5 ${selected ? 'text-white/75' : 'text-[#57534E]'}`}>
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

            {isSofaModel && resolvedSofaColors.length > 0 && (
              <div className="rounded-2xl border border-[#E2CFA8] bg-white p-3.5 space-y-2.5 shadow-2xs">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#143326] uppercase tracking-wider">
                    Select Colour
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#143326] text-[#F5C56B] text-[10px] font-semibold">
                    {selectedSofaColor}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {resolvedSofaColors.map((clr) => {
                    const active = selectedSofaColor === clr.name;
                    return (
                      <button
                        key={clr.name}
                        type="button"
                        onClick={() => {
                          setSelectedSofaColor(clr.name);
                          if (clr.imageUrl) setActiveImage(clr.imageUrl);
                        }}
                        className={`relative text-left px-3 py-2.5 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-2 ${
                          active
                            ? 'border-[#143326] bg-gradient-to-r from-[#0F2A1F] to-[#1A4332] text-white shadow-md'
                            : 'border-[#E2CFA8] bg-[#FAF6EE] text-[#18181B] hover:border-[#C9924A]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: clr.hex || '#CBD5E1' }}
                          className="w-4 h-4 rounded-full shrink-0 border border-[#CBD5E1]"
                        />
                        <span className="text-xs font-bold flex-1 truncate">{clr.name}</span>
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

            {/* Primary Action Row: Quantity + Pill ADD TO CART + SAVE */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className="inline-flex items-center rounded-full border border-[#E2CFA8] bg-white h-12 px-1.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-8 h-8 flex items-center justify-center text-[#18181B] hover:bg-[#FAF6EE] rounded-full cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span className="w-7 text-center text-sm font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, remainingAvailable), q + 1))}
                  aria-label="Increase quantity"
                  className="w-8 h-8 flex items-center justify-center text-[#18181B] hover:bg-[#FAF6EE] rounded-full cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock || isMaxedInBag}
                onClick={handleConfirmAdd}
                className="flex-1 min-w-[140px] px-4 h-12 rounded-full bg-gradient-to-r from-[#0F2A1F] via-[#143326] to-[#1D4836] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 border border-[#D4A14A]/70 shadow-md hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4 text-[#F5C56B]" aria-hidden="true" />
                <span>
                  {isOutOfStock
                    ? 'Out of Stock'
                    : isMaxedInBag
                      ? 'Max in Bag'
                      : `Add to Cart · ${formatCurrency(activePriceCents * quantity)}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                className={`h-12 px-5 rounded-full border text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer ${isWished
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#E2CFA8] bg-white text-[#143326] hover:bg-[#FAF6EE]'
                  }`}
              >
                <Heart className={`w-4 h-4 ${isWished ? 'fill-current' : ''}`} aria-hidden="true" />
                <span>{isWished ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Structural Warranty Interactive 3D Motion Graphic */}
        <Warranty10Year3D
          productName={product.name}
          woodSpecies={isSolidWood ? selectedWood : product.woodSpecies}
          warrantyYears={isHybridWood ? 5 : 10}
        />

        {/* Recommended Paired Mattresses (hidden for Sofa / Recliner) */}
        {normalizeBedCollection(product.collection) !== 'Upholstery Sofa' &&
          normalizeBedCollection(product.collection) !== 'Recliner' &&
          suggestedMattresses.length > 0 && (
            <section className="mt-14 pt-10 border-t border-[#E6DFD3]">
              <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-mono tracking-[0.2em] uppercase text-[#7A6348] mb-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#D4A14A]" aria-hidden="true" />
                    Best Fit: {recMattressDim.size} ({recMattressDim.label}) Mattress for {formatSizeDisplayLabel(selectedVariant.sizeLabel)} Cot
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#18181B]">
                    Recommended Paired Mattresses
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[#143326] bg-[#FAF6EE] border border-[#E2CFA8] px-3 py-1 rounded-full">
                  Queen &amp; King Fit Ready
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {suggestedMattresses.map((mattress) => {
                  const matched = matchMattressVariant(mattress, selectedVariant.sizeLabel);
                  const variant = matched || mattress.variants[0];
                  if (!variant) return null;
                  const priceCents = Math.round(variant.priceRupees * 100);
                  const mrpCents = variant.mrpRupees ? Math.round(variant.mrpRupees * 100) : 0;
                  const inBagQty = cartQuantitiesByVariant[`dwc-${mattress.slug}-${variant.sku}`] || 0;
                  const thicknessInches = mattress.thicknessLabel
                    ? `${mattress.thicknessLabel.replace(/\s*inch(es)?/i, '"')}`
                    : `${Math.max(4, Math.round(variant.thicknessCm / 2.54))}"`;
                  const rating = mattress.ratingAvg ?? 4.8;
                  const reviewCount = mattress.ratingCount ?? 1200;
                  const warrantyYears = mattress.warrantyYears ?? 5;

                  return (
                    <article
                      key={mattress.slug}
                      className="rounded-[26px] border border-[#E5E7EB] bg-white p-4 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.14)] hover:shadow-[0_18px_38px_-14px_rgba(15,23,42,0.2)] transition-shadow flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3.5">
                        {/* Rounded Photo Container */}
                        <div className="relative aspect-[4/3] rounded-2xl bg-[#F8FAFC] overflow-hidden border border-[#F1F5F9]">
                          {mattress.imageUrl && (
                            <img
                              src={mattress.imageUrl}
                              alt={mattress.name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          )}
                          {onAddMattressToCart && (
                            <button
                              type="button"
                              onClick={() =>
                                onAddMattressToCart(mattress, variant, selectedVariant.sizeLabel)
                              }
                              title={`Quick add ${mattress.name} (${variant.size}) to bag`}
                              aria-label={`Add ${mattress.name} (${variant.size}) to bag`}
                              className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full shadow-md flex items-center justify-center transition-colors cursor-pointer ${inBagQty > 0
                                  ? 'bg-[#143326] text-white'
                                  : 'bg-white/95 text-[#334155] hover:bg-[#0077D7] hover:text-white'
                                }`}
                            >
                              {inBagQty > 0 ? (
                                <span className="text-[11px] font-bold font-mono">{inBagQty}</span>
                              ) : (
                                <Plus className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </div>

                        {/* Title + Size Tag + MRP / Price Row */}
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3">
                          <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-bold text-[#0077D7] leading-tight">
                              {mattress.name}
                            </h3>
                            <p className="text-[11px] font-semibold text-[#0369A1] mt-1">
                              Recommended Size: {recMattressDim.size} ({recMattressDim.label})
                            </p>
                            <div className="w-8 h-[2px] bg-[#0077D7] mt-1.5 rounded-full" />
                          </div>
                          <div className="text-left sm:text-right shrink-0">
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#0284C7] text-[10px] font-bold uppercase tracking-wider mb-1">
                              {recMattressDim.size} · {recMattressDim.label}
                            </span>
                            <div className="flex items-baseline justify-end gap-1.5">
                              {mrpCents > priceCents && (
                                <span className="text-xs text-[#9CA3AF] line-through tabular-nums">
                                  {formatCurrency(mrpCents)}
                                </span>
                              )}
                              <span className="text-[22px] font-extrabold text-[#0F172A] leading-none tabular-nums">
                                {formatCurrency(priceCents)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 3-Column Spec Box (Rating / Thickness / Warranty) */}
                        <div className="rounded-2xl border border-[#F1F5F9] bg-[#F8FAFC]/70 py-2.5 px-2 grid grid-cols-3 divide-x divide-[#E2E8F0]">
                          <div className="flex items-center justify-center gap-1.5 px-1">
                            <Star
                              className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B] shrink-0"
                              aria-hidden="true"
                            />
                            <div className="leading-tight text-left">
                              <p className="text-xs font-bold text-[#0F172A] tabular-nums">
                                {rating.toFixed(1)}
                              </p>
                              <p className="text-[10px] text-[#64748B] tabular-nums">
                                ({reviewCount.toLocaleString('en-IN')})
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-center gap-1.5 px-1">
                            <MoveDiagonal2
                              className="w-3.5 h-3.5 text-[#0077D7] shrink-0"
                              aria-hidden="true"
                            />
                            <div className="leading-tight text-left">
                              <p className="text-xs font-bold text-[#0F172A]">{thicknessInches}</p>
                              <p className="text-[10px] text-[#64748B]">Thickness</p>
                            </div>
                          </div>

                          <div className="flex items-center justify-center gap-1.5 px-1">
                            <ShieldCheck
                              className="w-3.5 h-3.5 text-[#0F766E] shrink-0"
                              aria-hidden="true"
                            />
                            <div className="leading-tight text-left">
                              <p className="text-xs font-bold text-[#0F766E]">{warrantyYears}-Yr</p>
                              <p className="text-[10px] text-[#0F766E]">Warranty</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Direct On-Site Add / Pair Button (stays on site) */}
                      {onAddMattressToCart && (
                        <button
                          type="button"
                          onClick={() =>
                            onAddMattressToCart(mattress, variant, selectedVariant.sizeLabel)
                          }
                          className="w-full h-11 px-4 rounded-full bg-[#143326] hover:bg-[#1E4735] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-colors"
                        >
                          <Plus className="w-4 h-4 text-[#F5C56B] shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {inBagQty > 0
                              ? `Added ${recMattressDim.size} (${inBagQty} in Bag)`
                              : `Add ${recMattressDim.size} (${recMattressDim.label}) Mattress`}
                          </span>
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

        {/* Product Customer Review System */}
        <ProductReviewsSection productId={product.id} productName={product.name} />

        {/* Related Frames (Matching Home & Collection ProductCards) */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 pt-12 border-t border-[#E6DFD3]">
            <div className="mb-8">
              <p className="text-xs font-mono tracking-[0.2em] text-[#7A6348] uppercase mb-1.5">
                More From Our Guild
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#18181B]">
                Explore More From Our Collection
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {relatedProducts.map((rel, idx) => (
                <ProductCard
                  key={rel.id}
                  product={rel}
                  index={idx}
                  isWished={wishlistIds.includes(rel.id)}
                  onSelect={onSelectProduct}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Simple Lightbox Modal */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close image preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white text-[#18181B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={activeImage}
            alt={product.name}
            className="max-w-4xl max-h-[85vh] rounded-2xl object-contain bg-white"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
