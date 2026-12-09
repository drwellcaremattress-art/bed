import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Armchair, ArrowRight, BedDouble, Sparkles } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { normalizeBedCollection, type WoodBedProduct } from '../types/inventory.ts';
import { ProductCard } from './ProductCard.tsx';
import { ResilientImage } from './ResilientImage.tsx';

interface UpholsteryCategoriesSectionProps {
  products: WoodBedProduct[];
  wishlistIds: string[];
  onSelectProduct: (product: WoodBedProduct) => void;
  onToggleWishlist: (productId: string) => void;
  onEnquire?: () => void;
}

const UPHOLSTERY_COT_IMAGES = [
  '/images/un/WhatsApp%20Image%202026-12-08%20at%204.49.45%20PM.jpeg',
  '/images/un/WhatsApp%20Image%202026-12-08%20at%204.48.53%20PM.jpeg',
];

const UPHOLSTERY_SOFA_IMAGES = [
  '/images/sofa/WhatsApp%20Image%202026-12-08%20at%204.45.15%20PM.jpeg',
];

interface ParallaxStageProps {
  scrollY?: MotionValue<number>;
  reducedMotion: boolean;
  children: (tilt: { rotateX: number; rotateY: number; imgX: number; imgY: number }) => ReactNode;
}

function ParallaxCardStage({ scrollY, reducedMotion, children }: ParallaxStageProps) {
  const [tilt, setTilt] = useState({
    rotateX: 0,
    rotateY: 0,
    imgX: 0,
    imgY: 0,
    glowX: 50,
    glowY: 50,
  });

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - ny) * 10,
      rotateY: (nx - 0.5) * 12,
      imgX: (0.5 - nx) * 14,
      imgY: (0.5 - ny) * 14,
      glowX: nx * 100,
      glowY: ny * 100,
    });
  };

  const resetTilt = () =>
    setTilt({ rotateX: 0, rotateY: 0, imgX: 0, imgY: 0, glowX: 50, glowY: 50 });

  return (
    <motion.div
      style={{ perspective: '1200px', ...(scrollY && !reducedMotion ? { y: scrollY } : {}) }}
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
    >
      <motion.article
        animate={
          reducedMotion
            ? {}
            : {
                rotateX: tilt.rotateX,
                rotateY: tilt.rotateY,
              }
        }
        transition={{ type: 'spring', stiffness: 190, damping: 20 }}
        style={{ transformStyle: 'preserve-3d' }}
        className="group relative rounded-3xl border border-[#E2CFA8] bg-white shadow-[0_22px_50px_-20px_rgba(20,51,38,0.22)] hover:shadow-[0_32px_65px_-22px_rgba(20,51,38,0.32)] overflow-hidden flex flex-col"
      >
        {/* Dynamic cursor specular glow overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300 opacity-0 group-hover:opacity-100"
          style={{
            background: `radial-gradient(420px circle at ${tilt.glowX}% ${tilt.glowY}%, rgba(245, 197, 107, 0.16), transparent 60%)`,
          }}
        />
        {children(tilt)}
      </motion.article>
    </motion.div>
  );
}

export function UpholsteryCategoriesSection({
  products,
  wishlistIds,
  onSelectProduct,
  onToggleWishlist,
  onEnquire,
}: UpholsteryCategoriesSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [cotImgIdx, setCotImgIdx] = useState(0);
  const [activeFilter, setActiveFilter] = useState<'All' | 'Upholstery Cot' | 'Upholstery Sofa'>(
    'All'
  );

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const cotScrollY = useTransform(scrollYProgress, [0, 1], [18, -18]);
  const sofaScrollY = useTransform(scrollYProgress, [0, 1], [-14, 18]);

  const upholsteryCotProducts = products.filter(
    (p) => normalizeBedCollection(p.collection) === 'Upholstery Cot'
  );
  const upholsterySofaProducts = products.filter(
    (p) => normalizeBedCollection(p.collection) === 'Upholstery Sofa'
  );
  const visibleCards =
    activeFilter === 'Upholstery Cot'
      ? upholsteryCotProducts
      : activeFilter === 'Upholstery Sofa'
        ? upholsterySofaProducts
        : [...upholsteryCotProducts, ...upholsterySofaProducts];

  return (
    <section
      ref={sectionRef}
      id="upholstery-categories"
      aria-label="Upholstery Cot and Upholstery Sofa Categories"
      className="relative overflow-hidden bg-gradient-to-b from-[#FBF8F2] via-white to-[#FAF6EE] border-b border-[#E6DFD3]"
    >
      {/* Subtle 3D atmospheric parallax orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#D4A14A]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#143326]/8 blur-3xl"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
        {/* Heading + Individual Filter Pills */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-mono tracking-[0.2em] text-[#EA580C] uppercase mb-2">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Individual Categories · 3D Depth</span>
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#143326] leading-tight">
              Upholstery Cot &amp; Upholstery Sofa
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['All', 'Upholstery Cot', 'Upholstery Sofa'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveFilter(tab)}
                className={`h-9 px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  activeFilter === tab
                    ? 'bg-[#143326] text-white shadow-xs'
                    : 'bg-white border border-[#E2CFA8] text-[#143326] hover:bg-[#FAF6EE]'
                }`}
              >
                {tab === 'All' ? 'All Upholstery' : tab}
              </button>
            ))}
          </div>
        </div>

        {/* Two Individual 3D Parallax Category Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7 sm:gap-8">
          {/* Category 1: Upholstery Cot */}
          <ParallaxCardStage scrollY={cotScrollY} reducedMotion={shouldReduceMotion}>
            {(tilt) => (
              <>
                <div className="relative aspect-[16/11] w-full bg-[#FAF6EE] overflow-hidden">
                  <motion.div
                    animate={
                      shouldReduceMotion
                        ? {}
                        : { x: tilt.imgX, y: tilt.imgY, scale: 1.06 }
                    }
                    transition={{ type: 'spring', stiffness: 160, damping: 22 }}
                    className="w-full h-full"
                  >
                    <ResilientImage
                      src={UPHOLSTERY_COT_IMAGES[cotImgIdx]}
                      alt={`Upholstery Cot design ${cotImgIdx + 1}`}
                      className="w-full h-full object-cover object-center"
                    />
                  </motion.div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 via-black/10 to-transparent"
                  />

                  <span
                    style={{ transform: 'translateZ(38px)' }}
                    className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#143326]/95 text-[#F5C56B] text-[11px] font-bold border border-[#D4A14A]/65 shadow-md"
                  >
                    <BedDouble className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upholstery Cot</span>
                  </span>

                  <div
                    style={{ transform: 'translateZ(42px)' }}
                    className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-[#E2CFA8] shadow-md"
                  >
                    {UPHOLSTERY_COT_IMAGES.map((src, idx) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setCotImgIdx(idx)}
                        aria-label={`View Upholstery Cot style ${idx + 1}`}
                        className={`w-12 h-9 rounded-lg overflow-hidden border transition-all cursor-pointer ${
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
                </div>

                <div
                  style={{ transform: 'translateZ(22px)' }}
                  className="p-6 flex flex-col flex-1 justify-between gap-4 bg-[#FAF6EE]/85 border-t border-[#E6DFD3]"
                >
                  <div>
                    <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#143326]">
                      Upholstery Cot
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-[#4B4237] leading-relaxed">
                      Plush wingback and channel-tufted cots upholstered in breathable textured
                      fabric over a seasoned solid hardwood inner structure.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveFilter('Upholstery Cot')}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#143326] hover:bg-[#1E4735] text-white text-xs font-semibold border border-[#D4A14A]/60 transition-colors cursor-pointer"
                    >
                      <span>View Cot Models ({upholsteryCotProducts.length})</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#F5C56B]" aria-hidden="true" />
                    </button>
                    {onEnquire && (
                      <button
                        type="button"
                        onClick={onEnquire}
                        className="text-xs font-semibold text-[#A6752A] hover:underline cursor-pointer"
                      >
                        Custom Fabric Enquiry
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </ParallaxCardStage>

          {/* Category 2: Upholstery Sofa */}
          <ParallaxCardStage scrollY={sofaScrollY} reducedMotion={shouldReduceMotion}>
            {(tilt) => (
              <>
                <div className="relative aspect-[16/11] w-full bg-[#FAF6EE] overflow-hidden">
                  <motion.div
                    animate={
                      shouldReduceMotion
                        ? {}
                        : { x: tilt.imgX, y: tilt.imgY, scale: 1.06 }
                    }
                    transition={{ type: 'spring', stiffness: 160, damping: 22 }}
                    className="w-full h-full"
                  >
                    <ResilientImage
                      src={UPHOLSTERY_SOFA_IMAGES[0]}
                      alt="Upholstery Sofa with fluted backrest and solid wood base"
                      className="w-full h-full object-cover object-bottom"
                    />
                  </motion.div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 via-black/10 to-transparent"
                  />

                  <span
                    style={{ transform: 'translateZ(38px)' }}
                    className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EA580C] text-white text-[11px] font-bold shadow-md"
                  >
                    <Armchair className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upholstery Sofa</span>
                  </span>
                </div>

                <div
                  style={{ transform: 'translateZ(22px)' }}
                  className="p-6 flex flex-col flex-1 justify-between gap-4 bg-[#FAF6EE]/85 border-t border-[#E6DFD3]"
                >
                  <div>
                    <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#143326]">
                      Upholstery Sofa
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-[#4B4237] leading-relaxed">
                      Signature channel-stitched velvet sofa seating anchored on solid hardwood
                      underframes and tapered timber legs.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveFilter('Upholstery Sofa')}
                      className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#143326] hover:bg-[#1E4735] text-white text-xs font-semibold border border-[#D4A14A]/60 transition-colors cursor-pointer"
                    >
                      <span>View Sofa Models ({upholsterySofaProducts.length})</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#F5C56B]" aria-hidden="true" />
                    </button>
                    {onEnquire && (
                      <button
                        type="button"
                        onClick={onEnquire}
                        className="text-xs font-semibold text-[#A6752A] hover:underline cursor-pointer"
                      >
                        Custom Sofa Order
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </ParallaxCardStage>
        </div>

        {/* Live Product Cards for Upholstery Cot & Upholstery Sofa */}
        {visibleCards.length > 0 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {visibleCards.map((product, i) => (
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
        )}
      </div>
    </section>
  );
}
