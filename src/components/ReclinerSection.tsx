import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Layers,
  Maximize2,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { normalizeBedCollection, type WoodBedProduct } from '../types/inventory.ts';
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
    seater: '1 Seater',
    subtitle: 'Solo Motor Power Recliner for Quiet Relaxation',
    dimensions: 'W 38" × D 37" × H 41"',
    image: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM.jpeg',
  },
  {
    id: 'double',
    code: '02',
    title: 'Double',
    seater: '2 Seater',
    subtitle: 'Dual Motor Power Recliner for Ultimate Relaxation',
    dimensions: 'W 64" × D 37" × H 41"',
    image: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM(1).jpeg',
  },
  {
    id: 'triple',
    code: '03',
    title: 'Triple',
    seater: '3 Seater',
    subtitle: 'Grand 3-Seater Lounge for Family Home Theatres',
    dimensions: 'W 84" × D 37" × H 41"',
    image: '/images/recliner/WhatsApp%20Image%202026-12-08%20at%205.28.10%20PM(2).jpeg',
  },
] as const;

const UPHOLSTERY_SWATCHES = [
  { id: 'cognac', label: 'Saddle Cognac', gradient: 'linear-gradient(135deg, #8B4A24 0%, #4A210D 100%)' },
  { id: 'ivory', label: 'Warm Pearl', gradient: 'linear-gradient(135deg, #F5EFE6 0%, #CFC3B2 100%)' },
  { id: 'ash', label: 'Slate Ash', gradient: 'linear-gradient(135deg, #6E6B68 0%, #3A3836 100%)' },
  { id: 'obsidian', label: 'Espresso Noir', gradient: 'linear-gradient(135deg, #2B2827 0%, #0E0D0C 100%)' },
] as const;

const VIEW_MODES = [
  { id: 'front', label: 'Front View' },
  { id: 'side', label: 'Side View' },
  { id: 'reclined', label: 'Reclined View' },
] as const;

function SeaterOutlineIcon({ seats, compact = false }: { seats: 1 | 2 | 3; compact?: boolean }) {
  if (seats === 1) {
    return (
      <svg viewBox="0 0 32 24" className={compact ? 'w-4 h-3.5' : 'w-7 h-5'} fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="7" y="4" width="18" height="10" rx="2.5" />
        <path d="M5 11v7a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2v-7" strokeLinecap="round" />
        <path d="M8 14h16" strokeLinecap="round" />
      </svg>
    );
  }
  if (seats === 2) {
    return (
      <svg viewBox="0 0 40 24" className={compact ? 'w-5 h-3.5' : 'w-8 h-5'} fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="6" y="4" width="13.5" height="10" rx="2" />
        <rect x="20.5" y="4" width="13.5" height="10" rx="2" />
        <path d="M4 11v7a2 2 0 0 0 2 2h28a2 2 0 0 0 2-2v-7" strokeLinecap="round" />
        <path d="M7 14h26" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 24" className={compact ? 'w-5 h-3.5' : 'w-9 h-5'} fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="6" y="4" width="11.5" height="10" rx="2" />
      <rect x="18.25" y="4" width="11.5" height="10" rx="2" />
      <rect x="30.5" y="4" width="11.5" height="10" rx="2" />
      <path d="M4 11v7a2 2 0 0 0 2 2h36a2 2 0 0 0 2-2v-7" strokeLinecap="round" />
      <path d="M7 14h34" strokeLinecap="round" />
    </svg>
  );
}

export function ReclinerSection({
  products = [],
  onSelectProduct,
  onEnquire,
}: ReclinerSectionProps) {
  const [selectedId, setSelectedId] = useState<'single' | 'double' | 'triple'>('double');
  const [swatchId, setSwatchId] = useState<string>('cognac');
  const [viewMode, setViewMode] = useState<'front' | 'side' | 'reclined'>('front');
  const shouldReduceMotion = Boolean(useReducedMotion());

  const active =
    RECLINER_VARIANTS.find((v) => v.id === selectedId) || RECLINER_VARIANTS[1];

  const reclinerProducts = products.filter(
    (p) => normalizeBedCollection(p.collection) === 'Recliner'
  );
  const matchingReclinerProduct =
    reclinerProducts.find((p) => p.id.includes(active.id) || p.name.toLowerCase().includes(active.id)) ||
    reclinerProducts[0];

  const stageTransformClass =
    viewMode === 'side'
      ? 'scale-[1.12] -translate-x-4 sm:-translate-x-6'
      : viewMode === 'reclined'
        ? 'scale-[1.08] translate-x-2 sm:translate-x-4'
        : 'scale-100';

  return (
    <section
      id="recliner-collection"
      aria-label="Signature Recliner Collection"
      className="relative overflow-hidden bg-gradient-to-br from-[#140C08] via-[#1C120C] to-[#0D0805] text-white border-y border-[#C98A4B]/30"
    >
      {/* Top-right warm wooden slat spotlight accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden sm:block absolute top-0 right-0 w-72 h-72 opacity-50"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to right, rgba(217, 119, 6, 0.28) 0px, rgba(217, 119, 6, 0.28) 4px, transparent 4px, transparent 14px)',
          maskImage: 'radial-gradient(circle at 100% 0%, black 15%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(circle at 100% 0%, black 15%, transparent 72%)',
        }}
      />
      {/* Bottom-left diagonal warm copper light streak */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-2 -left-10 w-80 h-20 -rotate-12 bg-gradient-to-r from-[#EA580C]/45 via-[#F97316]/15 to-transparent blur-xl"
      />
      {/* Soft center-right ambient glow behind stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-8 -translate-y-1/2 w-[520px] h-[420px] rounded-full bg-[#EA580C]/16 blur-3xl"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-18">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-center">
          {/* LEFT COLUMN: Title, 3 Seating Tabs, Compact Detail Card */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <div className="inline-flex items-center gap-3 text-[11px] font-mono tracking-[0.26em] text-white/80 uppercase mb-2">
                <span>Signature Lounge Series</span>
                <span className="w-16 h-px bg-gradient-to-r from-[#F97316] to-transparent" aria-hidden="true" />
              </div>
              <h2 className="font-serif text-4xl sm:text-[3.1rem] font-semibold tracking-tight leading-none text-white">
                The <span className="italic text-[#F97316]">Recliner</span> Edit
              </h2>
              <p className="mt-2.5 text-[11px] font-mono tracking-[0.32em] text-white/70 uppercase">
                Relax · Recline · Unwind
              </p>
            </div>

            {/* 3 Seating Selector Tiles with Glowing Active Orange Border & Check */}
            <div className="grid grid-cols-3 gap-2.5">
              {RECLINER_VARIANTS.map((variant, idx) => {
                const isActive = variant.id === active.id;
                const seats = (idx + 1) as 1 | 2 | 3;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(variant.id);
                      setViewMode('front');
                    }}
                    className={`relative rounded-2xl border px-2.5 py-3.5 text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                      isActive
                        ? 'border-[#F97316] bg-gradient-to-b from-[#452410]/95 to-[#241309]/95 shadow-[0_0_24px_-4px_rgba(249,115,22,0.55)]'
                        : 'border-white/15 bg-white/[0.03] hover:border-[#F97316]/50 hover:bg-white/[0.06]'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 right-0 w-5 h-5 rounded-bl-lg rounded-tr-xl bg-[#F97316] text-white flex items-center justify-center"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    <span className={isActive ? 'text-white' : 'text-white/75'}>
                      <SeaterOutlineIcon seats={seats} />
                    </span>
                    <p className="font-serif text-base sm:text-lg font-semibold text-white mt-1.5 leading-tight">
                      {variant.title}
                    </p>
                    <p className="text-[10px] text-white/65 mt-0.5">{variant.seater}</p>
                  </button>
                );
              })}
            </div>

            {/* Active Variant Card */}
            <div className="rounded-2xl bg-gradient-to-br from-[#28180F]/95 to-[#160D08]/95 border border-[#EA580C]/30 p-5 space-y-4 shadow-[0_18px_45px_-16px_rgba(0,0,0,0.75)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-serif text-2xl sm:text-[1.75rem] font-semibold text-white leading-tight">
                    {active.title} Recliner
                  </h3>
                  <p className="text-xs text-white/75 mt-1 leading-snug">
                    {active.subtitle}
                  </p>
                </div>
                <span className="w-11 h-11 rounded-xl border border-[#EA580C]/45 bg-[#EA580C]/10 text-[#FB923C] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 28 24" className="w-6 h-5" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M5 10l4-6h6l-2 8h8l3 4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M5 13h9l4 5H6a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2Z" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </div>

              {/* Spec Chips: Upholstery > and W x D x H */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-white/[0.04] border border-white/12 px-3 py-2.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-white/90 font-medium">
                    <Layers className="w-3.5 h-3.5 text-[#FB923C] shrink-0" aria-hidden="true" />
                    <span>Upholstery</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-white/55 shrink-0" aria-hidden="true" />
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/12 px-3 py-2.5 flex items-center gap-2">
                  <Maximize2 className="w-3.5 h-3.5 text-[#FB923C] shrink-0" aria-hidden="true" />
                  <span className="font-mono text-[11px] font-medium text-white/90 truncate">
                    {active.dimensions}
                  </span>
                </div>
              </div>

              {/* Bottom Row: Available Colours Swatches + Orange Pill CTA */}
              <div className="pt-1 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-white/75 mb-2">Available Colours</p>
                  <div className="flex items-center gap-2">
                    {UPHOLSTERY_SWATCHES.map((sw) => {
                      const activeSw = swatchId === sw.id;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setSwatchId(sw.id)}
                          aria-label={sw.label}
                          title={sw.label}
                          style={{ background: sw.gradient }}
                          className={`w-8 h-8 rounded-lg transition-all cursor-pointer border ${
                            activeSw
                              ? 'border-[#F97316] ring-2 ring-[#F97316]/60 scale-105'
                              : 'border-white/25 opacity-85 hover:opacity-100'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {matchingReclinerProduct && onSelectProduct ? (
                  <button
                    type="button"
                    onClick={() => onSelectProduct(matchingReclinerProduct)}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-gradient-to-b from-[#F97316] to-[#EA580C] hover:from-[#FB923C] hover:to-[#C2410C] text-white text-xs sm:text-sm font-semibold shadow-[0_8px_22px_-4px_rgba(234,88,12,0.65)] cursor-pointer transition-all hover:-translate-y-0.5 whitespace-nowrap"
                  >
                    <span>Explore {active.title}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  onEnquire && (
                    <button
                      type="button"
                      onClick={onEnquire}
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-gradient-to-b from-[#F97316] to-[#EA580C] hover:from-[#FB923C] hover:to-[#C2410C] text-white text-xs sm:text-sm font-semibold shadow-[0_8px_22px_-4px_rgba(234,88,12,0.65)] cursor-pointer transition-all hover:-translate-y-0.5 whitespace-nowrap"
                    >
                      <span>Explore {active.title}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Framed White Pearl Arch Showcase Card */}
          <div className="lg:col-span-7">
            <div className="relative rounded-[26px] sm:rounded-[30px] p-1.5 sm:p-2 bg-gradient-to-br from-[#5A3822] via-[#26170E] to-[#422817] border border-[#F59E0B]/45 shadow-[0_28px_75px_-18px_rgba(0,0,0,0.85),0_0_40px_-14px_rgba(249,115,22,0.4)]">
              <div className="relative rounded-[20px] sm:rounded-[24px] bg-gradient-to-b from-white via-[#FFFDF9] to-[#FAF3EB] overflow-hidden text-[#18181B]">
                {/* Top View Switcher Pills */}
                <div className="pt-4 px-4 flex justify-center">
                  <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-full bg-[#F5EFE7] border border-[#E6DDD0]">
                    {VIEW_MODES.map((vm) => {
                      const activeView = viewMode === vm.id;
                      return (
                        <button
                          key={vm.id}
                          type="button"
                          onClick={() => setViewMode(vm.id)}
                          className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
                            activeView
                              ? 'bg-gradient-to-b from-[#F97316] to-[#EA580C] text-white shadow-sm'
                              : 'text-[#4B4237] hover:text-[#18181B]'
                          }`}
                        >
                          <SeaterOutlineIcon compact seats={active.id === 'single' ? 1 : active.id === 'triple' ? 3 : 2} />
                          <span>{vm.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Clean Illuminated Studio Image Stage */}
                <div className="px-4 sm:px-8 pt-3 pb-2 overflow-hidden">
                  <motion.div
                    key={`${active.id}-${viewMode}`}
                    initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, ease: 'easeOut' as import('motion/react').Easing }}
                    className="relative aspect-[16/9] w-full overflow-hidden flex items-center justify-center"
                  >
                    <ResilientImage
                      src={active.image}
                      alt={`${active.title} Recliner — ${active.subtitle}`}
                      className={`w-full h-full object-contain transition-transform duration-500 ${stageTransformClass}`}
                    />
                  </motion.div>
                </div>

                {/* Bottom 4-Column Feature Strip */}
                <div className="border-t border-[#ECE4D9] bg-gradient-to-b from-[#FAF5EE]/80 to-[#F3EAE0] px-4 py-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-0 sm:divide-x divide-[#E3D8C8] text-center">
                  {[
                    { icon: Smartphone, label: 'Power Recline' },
                    { icon: Layers, label: 'Plush Comfort' },
                    { icon: Sparkles, label: 'Premium Upholstery' },
                    { icon: ShieldCheck, label: 'Durable & Long Lasting' },
                  ].map((feat) => (
                    <div key={feat.label} className="flex flex-col items-center justify-center gap-1.5 px-2">
                      <feat.icon className="w-5 h-5 text-[#4B4237]" aria-hidden="true" />
                      <span className="text-[11px] font-medium text-[#18181B] leading-tight">
                        {feat.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
