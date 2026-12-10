import { useState } from 'react';
import { ArrowRight, Layers, ShieldCheck, TreePine } from 'lucide-react';
import { OrangeRibbonBackdrop } from './OrangeRibbonBackdrop.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface WoodTypeAccordionSectionProps {
  onExploreCollection: () => void;
}

const WOOD_CARDS = [
  {
    id: 'hybrid',
    title: 'Hybrid Wood',
    subtitle: 'Solid Hardwood Frame + 18 mm BWR Plywood Deck',
    badge: 'Value & Stability',
    image: '/images/hybrid-wood.jpg',
    summary:
      'Built with 100% solid Teak or Mahogany outer rails, headboard, and legs paired with a calibrated 18 mm BWR marine-grade plywood mattress deck.',
    highlights: [
      'Solid hardwood legs, side rails & headboard',
      '18 mm boiling-water-resistant plywood base',
      'Lighter weight with zero squeak & value pricing',
    ],
    icon: Layers,
  },
  {
    id: 'solid',
    title: 'Solid Wood',
    subtitle: '100% Full Solid Timber Frame & Plank Deck',
    badge: 'Heirloom Grade',
    image: '/images/solid-wood.jpg',
    summary:
      'Pure solid seasoned Teak or Mahogany from top to bottom — solid timber slats and deck planks replace plywood for maximum generational strength.',
    highlights: [
      '100% solid heartwood — zero plywood anywhere',
      '400 kg static load-tested mortise & tenon joints',
      '10-year structural warranty & heirloom finish',
    ],
    icon: TreePine,
  },
] as const;

export function WoodTypeAccordionSection({ onExploreCollection }: WoodTypeAccordionSectionProps) {
  const [activeId, setActiveId] = useState<'hybrid' | 'solid'>('hybrid');

  return (
    <section
      id="wood-craft-accordion"
      aria-label="Hybrid Wood vs Solid Wood"
      className="relative overflow-hidden bg-white border-b border-[#F3E5D4]"
    >
      <OrangeRibbonBackdrop variant="flipped" />
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-mono tracking-[0.2em] text-[#A6752A] uppercase mb-2">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Two Signature Constructions</span>
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#143326] leading-tight">
              Hybrid Wood &amp; Solid Wood
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#57534E] max-w-md">
            Hover or tap either card to expand and compare our two structural timber builds.
          </p>
        </div>

        {/* Single-row 2-card interactive image accordion */}
        <div className="flex flex-col md:flex-row gap-4 sm:gap-6 items-stretch">
          {WOOD_CARDS.map((card) => {
            const isActive = activeId === card.id;
            const Icon = card.icon;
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
                    ? 'md:flex-[1.55] border-[#D4A14A] bg-[#143326] text-white shadow-[0_24px_60px_-18px_rgba(20,51,38,0.45)]'
                    : 'md:flex-[0.9] border-[#E2CFA8] bg-white text-[#143326] hover:border-[#C9924A] shadow-sm'
                }`}
              >
                {/* Image Stage */}
                <div className="relative h-56 sm:h-72 w-full overflow-hidden bg-white">
                  <ResilientImage
                    src={card.image}
                    alt={`${card.title} cot construction`}
                    className={`w-full h-full object-contain p-2 transition-transform duration-700 ${
                      isActive ? 'scale-[1.03]' : 'scale-100'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t ${
                      isActive
                        ? 'from-[#143326] via-[#143326]/45 to-transparent'
                        : 'from-white via-white/30 to-transparent'
                    }`}
                  />
                  <span
                    className={`absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border shadow-2xs ${
                      isActive
                        ? 'bg-[#143326]/95 border-[#F5C56B]/70 text-[#F5C56B]'
                        : 'bg-[#FAF6EE]/95 border-[#E2CFA8] text-[#143326]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{card.badge}</span>
                  </span>
                </div>

                {/* Accordion Content */}
                <div className="p-5 sm:p-7 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <h3
                      className={`font-serif text-2xl sm:text-3xl font-bold leading-tight ${
                        isActive ? 'text-white' : 'text-[#143326]'
                      }`}
                    >
                      {card.title}
                    </h3>
                    <p
                      className={`text-xs font-semibold mt-1 ${
                        isActive ? 'text-[#F5C56B]' : 'text-[#A6752A]'
                      }`}
                    >
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-current/10">
                    <span
                      className={`text-[11px] font-mono uppercase tracking-wider ${
                        isActive ? 'text-[#F5C56B]' : 'text-[#57534E]'
                      }`}
                    >
                      {isActive ? 'Active Selection' : 'Click to Expand'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onExploreCollection();
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#F5C56B] text-[#143326] hover:bg-[#F9E39E]'
                          : 'bg-[#143326] text-white hover:bg-[#1E4735]'
                      }`}
                    >
                      <span>Explore Frames</span>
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
