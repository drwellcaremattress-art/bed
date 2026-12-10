import { useState } from 'react';
import { Armchair, ArrowRight, CheckCircle2, Gauge, Layers, Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { normalizeBedCollection, type WoodBedProduct } from '../types/inventory.ts';
import { ProductCard } from './ProductCard.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface ReclinerSectionProps {
  products?: WoodBedProduct[];
  wishlistIds?: string[];
  onSelectProduct?: (product: WoodBedProduct) => void;
  onToggleWishlist?: (productId: string) => void;
  onEnquire?: () => void;
}

const RECLINER_VARIANTS = [
  {
    id: 'single',
    code: '01',
    title: 'Single',
    subtitle: 'Solo Lounge Power Recliner',
    dimensions: '38" W × 37" D × 41" H',
    reclineAngle: '90° – 160° Smooth Power Recline',
    image: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM.jpeg',
    description:
      'Personal sanctuary lounge chair with triple-segmented lumbar bolsters, pillow-top track arms, and a side-mounted touch recline console.',
    features: [
      'Compact 1-seater footprint for bedrooms or reading corners',
      '160° zero-gravity footrest extension',
      'Heavy-duty steel mechanism on solid wood rails',
    ],
  },
  {
    id: 'double',
    code: '02',
    title: 'Double',
    subtitle: 'Dual-Recline Home Cinema Pair',
    dimensions: '64" W × 37" D × 41" H',
    reclineAngle: 'Dual Independent Touch Controls',
    image: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM(1).jpeg',
    description:
      'Balanced dual-recline silhouette engineered so both outer lounge seats glide back smoothly with deep saddle-stitched pocketed comfort.',
    features: [
      'Dual side-arm electric recline switches',
      'Plush saddle-brown leatherette with contrast topstitch',
      'Whisper-quiet motorized extension',
    ],
  },
  {
    id: 'triple',
    code: '03',
    title: 'Triple',
    subtitle: '3-Seater Living Room Centerpiece',
    dimensions: '84" W × 37" D × 41" H',
    reclineAngle: 'Full 3-Seat Ensemble (Outer Power Recline)',
    image: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM(2).jpeg',
    description:
      'Grand three-seater statement lounge combining an effortless center sofa cushion with flanking full-extension power recliners.',
    features: [
      'Generous 3-person living room & theater width',
      'High-resilience layered foam + pocket coil seat core',
      'Reinforced kiln-dried hardwood chassis',
    ],
  },
] as const;

export function ReclinerSection({
  products = [],
  wishlistIds = [],
  onSelectProduct,
  onToggleWishlist,
  onEnquire,
}: ReclinerSectionProps) {
  const [selectedId, setSelectedId] = useState<'single' | 'double' | 'triple'>('single');
  const shouldReduceMotion = Boolean(useReducedMotion());

  const active =
    RECLINER_VARIANTS.find((v) => v.id === selectedId) || RECLINER_VARIANTS[0];

  const reclinerProducts = products.filter(
    (p) => normalizeBedCollection(p.collection) === 'Recliner'
  );
  const matchingReclinerProduct =
    reclinerProducts.find((p) => p.id.includes(active.id) || p.name.toLowerCase().includes(active.id)) ||
    reclinerProducts[0];

  return (
    <section
      id="recliner-collection"
      aria-label="Signature Recliner Collection"
      className="relative overflow-hidden bg-gradient-to-br from-[#17100C] via-[#221710] to-[#110C09] text-white border-y border-[#C98A4B]/35"
    >
      {/* Subtle architectural warm copper glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-0 w-[480px] h-[480px] rounded-full bg-[#C98A4B]/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-[#EA580C]/10 blur-3xl"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        {/* Distinct Premium Header Row */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-mono tracking-[0.24em] text-[#E8AE68] uppercase mb-2.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Signature Lounge Series</span>
            </p>
            <h2 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-none">
              The <span className="italic text-[#F2BA78]">Recliner</span> Edit
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-white/70 max-w-md leading-relaxed border-l border-[#C98A4B]/45 pl-4">
            Saddle-stitched luxury lounge recliners built on seasoned solid wood frames — available
            across Single, Double, and Triple configurations.
          </p>
        </div>

        {/* Main Asymmetric Studio Stage + Variant Picker */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-stretch">
          {/* LEFT: Illuminated Studio Frame */}
          <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl bg-white/[0.04] border border-[#C98A4B]/35 p-4 sm:p-5 backdrop-blur-xs shadow-[0_28px_70px_-20px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-white/10">
              <div className="inline-flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#E8AE68]/15 border border-[#E8AE68]/45 font-mono text-[11px] font-bold text-[#F2BA78]">
                  {active.code} · {active.title.toUpperCase()}
                </span>
                <span className="text-xs font-medium text-white/80 truncate">{active.subtitle}</span>
              </div>
              <span className="hidden sm:inline-block font-mono text-[11px] text-[#E8AE68]">
                {active.dimensions}
              </span>
            </div>

            <motion.div
              key={active.id}
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: 'easeOut' as import('motion/react').Easing }}
              className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-white border border-[#C98A4B]/30 shadow-inner"
            >
              <ResilientImage
                src={active.image}
                alt={`${active.title} Recliner — ${active.subtitle}`}
                className="w-full h-full object-contain"
              />
            </motion.div>

            {/* Bottom Technical Spec Pill Bar */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-black/35 border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5">
                <Gauge className="w-4 h-4 text-[#E8AE68] shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-white/55">Motion Mechanism</p>
                  <p className="font-semibold text-white">{active.reclineAngle}</p>
                </div>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 px-3.5 py-2.5 flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-[#E8AE68] shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-white/55">Dimensions</p>
                  <p className="font-mono font-semibold text-white">{active.dimensions}</p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: 3 Tactile Variant Cards (Single / Double / Triple) + CTA */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E8AE68]">
                Select Seating Configuration
              </p>

              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                {RECLINER_VARIANTS.map((variant) => {
                  const isActive = variant.id === active.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedId(variant.id)}
                      className={`group rounded-2xl border p-2.5 sm:p-3 text-left transition-all cursor-pointer ${
                        isActive
                          ? 'border-[#F2BA78] bg-gradient-to-b from-[#332216] to-[#23160E] shadow-[0_12px_30px_-10px_rgba(232,174,104,0.35)]'
                          : 'border-white/12 bg-white/[0.03] hover:border-[#C98A4B]/50 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span
                        className={`block font-mono text-[10px] font-bold ${
                          isActive ? 'text-[#F2BA78]' : 'text-white/45'
                        }`}
                      >
                        {variant.code}
                      </span>
                      <p className="font-serif text-base sm:text-xl font-bold text-white mt-0.5 leading-tight">
                        {variant.title}
                      </p>
                      <p className="text-[10px] text-white/60 mt-1 line-clamp-1">
                        {variant.id === 'single'
                          ? '1 Seater'
                          : variant.id === 'double'
                            ? '2 Seater'
                            : '3 Seater'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Variant Editorial Card */}
            <div className="rounded-3xl bg-white/[0.05] border border-[#C98A4B]/30 p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-white">
                      {active.title} Recliner
                    </h3>
                    <p className="text-xs font-medium text-[#E8AE68] mt-0.5">{active.subtitle}</p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-[#E8AE68]/15 border border-[#E8AE68]/40 text-[#F2BA78] flex items-center justify-center shrink-0">
                    <Armchair className="w-5 h-5" aria-hidden="true" />
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                  {active.description}
                </p>

                <ul className="space-y-2 pt-1">
                  {active.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-white/90">
                      <CheckCircle2
                        className="w-4 h-4 text-[#F2BA78] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {RECLINER_VARIANTS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedId(v.id)}
                      aria-label={`Select ${v.title} Recliner`}
                      className={`w-12 h-9 rounded-lg overflow-hidden border transition-all cursor-pointer bg-white ${
                        v.id === active.id
                          ? 'border-[#F2BA78] ring-2 ring-[#F2BA78]/40'
                          : 'border-white/20 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <ResilientImage
                        src={v.image}
                        alt={v.title}
                        className="w-full h-full object-contain"
                      />
                    </button>
                  ))}
                </div>

                {matchingReclinerProduct && onSelectProduct ? (
                  <button
                    type="button"
                    onClick={() => onSelectProduct(matchingReclinerProduct)}
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-gradient-to-r from-[#E8AE68] to-[#D48A3E] hover:from-[#F2BA78] hover:to-[#E0984B] text-[#17100C] text-xs sm:text-sm font-bold shadow-lg cursor-pointer transition-all"
                  >
                    <span>View {active.title} Product Page</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  onEnquire && (
                    <button
                      type="button"
                      onClick={onEnquire}
                      className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-gradient-to-r from-[#E8AE68] to-[#D48A3E] hover:from-[#F2BA78] hover:to-[#E0984B] text-[#17100C] text-xs sm:text-sm font-bold shadow-lg cursor-pointer transition-all"
                    >
                      <span>Enquire {active.title}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Live Recliner Product Cards Grid */}
        {reclinerProducts.length > 0 && onSelectProduct && (
          <div className="mt-12 pt-10 border-t border-[#C98A4B]/25">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {reclinerProducts.map((product, i) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={i}
                  isWished={wishlistIds.includes(product.id)}
                  onSelect={onSelectProduct}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
