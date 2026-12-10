import { useState } from 'react';
import { Armchair, ArrowRight, BedDouble, Layers, ShieldCheck, TreePine } from 'lucide-react';
import { normalizeBedCollection, type BedCollection, type WoodBedProduct } from '../types/inventory.ts';
import { OrangeRibbonBackdrop } from './OrangeRibbonBackdrop.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface WoodTypeAccordionSectionProps {
  products?: WoodBedProduct[];
  onExploreCollection: (collection?: BedCollection) => void;
}

const UPHOLSTERY_COT_IMAGES = [
  '/images/un/WhatsApp%20Image%202026-12-08%20at%204.49.45%20PM.jpeg',
  '/images/un/WhatsApp%20Image%202026-12-08%20at%204.48.53%20PM.jpeg',
];

const SHOWCASE_CATEGORIES: Array<{
  id: 'hybrid' | 'solid' | 'upholstery-cot' | 'upholstery-sofa';
  collection: BedCollection;
  title: string;
  subtitle: string;
  badge: string;
  ctaLabel: string;
  image: string;
  imageClass: string;
  icon: typeof Layers;
}> = [
  {
    id: 'hybrid',
    collection: 'Hybrid',
    title: 'Hybrid Wood',
    subtitle: 'Solid Frame + 18 mm BWR Plywood Deck',
    badge: 'Value & Stability',
    ctaLabel: 'Explore Frames',
    image: '/images/hybrid-wood.jpg',
    imageClass: 'object-contain p-2 bg-white',
    icon: Layers,
  },
  {
    id: 'solid',
    collection: 'Solid',
    title: 'Solid Wood',
    subtitle: '100% Full Solid Timber Frame & Planks',
    badge: 'Heirloom Grade',
    ctaLabel: 'Explore Frames',
    image: '/images/solid-wood.jpg',
    imageClass: 'object-contain p-2 bg-white',
    icon: TreePine,
  },
  {
    id: 'upholstery-cot',
    collection: 'Upholstery Cot',
    title: 'Upholstery Cot',
    subtitle: 'Wingback & Fluted Velvet Hardwood Cots',
    badge: 'Upholstery Cot',
    ctaLabel: 'View Cot Models',
    image: UPHOLSTERY_COT_IMAGES[0],
    imageClass: 'object-cover object-center bg-[#FAF6EE]',
    icon: BedDouble,
  },
  {
    id: 'upholstery-sofa',
    collection: 'Upholstery Sofa',
    title: 'Upholstery Sofa',
    subtitle: 'Channel-Stitched Seating on Timber Legs',
    badge: 'Upholstery Sofa',
    ctaLabel: 'View Sofa Models',
    image: '/images/sofa/WhatsApp%20Image%202026-12-08%20at%204.45.15%20PM.jpeg',
    imageClass: 'object-cover object-bottom bg-[#FAF6EE]',
    icon: Armchair,
  },
];

export function WoodTypeAccordionSection({
  products = [],
  onExploreCollection,
}: WoodTypeAccordionSectionProps) {
  const [activeId, setActiveId] = useState<(typeof SHOWCASE_CATEGORIES)[number]['id']>('hybrid');
  const [cotImgIdx, setCotImgIdx] = useState(0);

  return (
    <section
      id="wood-craft-accordion"
      aria-label="Hybrid Wood, Solid Wood, Upholstery Cot and Upholstery Sofa"
      className="relative overflow-hidden bg-white border-b border-[#F3E5D4]"
    >
      <OrangeRibbonBackdrop variant="flipped" />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-mono tracking-[0.2em] text-[#A6752A] uppercase mb-2">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Four Signature Collections</span>
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#143326] leading-tight">
              Hybrid, Solid Wood &amp; Upholstery
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#57534E] max-w-md">
            Hover or tap any card to spotlight it and explore Hybrid, Solid Wood, Upholstery Cots, or Sofas.
          </p>
        </div>

        {/* Single-row 4-card interactive accordion */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-row gap-4 items-stretch">
          {SHOWCASE_CATEGORIES.map((card) => {
            const isActive = activeId === card.id;
            const Icon = card.icon;
            const count = products.filter(
              (p) => normalizeBedCollection(p.collection) === card.collection
            ).length;
            const imgSrc =
              card.id === 'upholstery-cot' ? UPHOLSTERY_COT_IMAGES[cotImgIdx] : card.image;

            return (
              <div
                key={card.id}
                role="button"
                tabIndex={0}
                aria-expanded={isActive}
                onMouseEnter={() => setActiveId(card.id)}
                onClick={() => setActiveId(card.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveId(card.id);
                  }
                }}
                className={`group relative rounded-3xl overflow-hidden border transition-all duration-500 ease-out cursor-pointer flex flex-col justify-between ${
                  isActive
                    ? 'lg:flex-[1.35] border-[#D4A14A] bg-[#143326] text-white shadow-[0_24px_60px_-18px_rgba(20,51,38,0.45)]'
                    : 'lg:flex-[0.9] border-[#E2CFA8] bg-white text-[#143326] hover:border-[#C9924A] shadow-sm'
                }`}
              >
                {/* Image Stage */}
                <div className="relative h-52 sm:h-56 w-full overflow-hidden bg-white">
                  <ResilientImage
                    src={imgSrc}
                    alt={`${card.title} collection`}
                    className={`w-full h-full ${card.imageClass} transition-transform duration-700 ${
                      isActive ? 'scale-[1.03]' : 'scale-100'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t ${
                      isActive
                        ? 'from-[#143326] via-[#143326]/40 to-transparent'
                        : 'from-white via-white/25 to-transparent'
                    }`}
                  />
                  <span
                    className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-2xs ${
                      isActive
                        ? 'bg-[#143326]/95 border-[#F5C56B]/70 text-[#F5C56B]'
                        : 'bg-[#FAF6EE]/95 border-[#E2CFA8] text-[#143326]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{card.badge}</span>
                  </span>

                  {card.id === 'upholstery-cot' && (
                    <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-[#E2CFA8] shadow-md">
                      {UPHOLSTERY_COT_IMAGES.map((src, idx) => (
                        <button
                          key={src}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCotImgIdx(idx);
                          }}
                          aria-label={`View Upholstery Cot style ${idx + 1}`}
                          className={`w-10 h-7 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                            cotImgIdx === idx
                              ? 'border-[#EA580C] ring-2 ring-[#EA580C]/30'
                              : 'border-[#E6DFD3] opacity-75 hover:opacity-100'
                          }`}
                        >
                          <ResilientImage
                            src={src}
                            alt={`Upholstery Cot thumb ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Content */}
                <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-3.5">
                  <div>
                    <h3
                      className={`font-serif text-xl sm:text-2xl font-bold leading-tight ${
                        isActive ? 'text-white' : 'text-[#143326]'
                      }`}
                    >
                      {card.title}
                    </h3>
                    <p
                      className={`text-xs font-medium mt-1 leading-snug ${
                        isActive ? 'text-[#F5C56B]' : 'text-[#A6752A]'
                      }`}
                    >
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-current/10">
                    <span
                      className={`text-[10px] font-mono uppercase tracking-wider ${
                        isActive ? 'text-[#F5C56B]' : 'text-[#57534E]'
                      }`}
                    >
                      {count > 0 ? `${count} ${count === 1 ? 'Model' : 'Models'}` : 'Explore'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onExploreCollection(card.collection);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#F5C56B] text-[#143326] hover:bg-[#F9E39E]'
                          : 'bg-[#143326] text-white hover:bg-[#1E4735]'
                      }`}
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
