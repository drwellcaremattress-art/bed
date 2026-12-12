import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Armchair,
  ArrowRight,
  BedDouble,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Gem,
  Layers,
  Leaf,
  ShieldCheck,
  Star,
  Truck,
  Wrench,
} from 'lucide-react';
import { HeroOfferCard } from './HeroOfferCard.tsx';
import { ResilientImage } from './ResilientImage.tsx';
import { CotMattressComboSection } from './CotMattressComboSection.tsx';
import { OrangeRibbonBackdrop } from './OrangeRibbonBackdrop.tsx';
import { ReclinerSection } from './ReclinerSection.tsx';
import { WoodTypeAccordionSection } from './WoodTypeAccordionSection.tsx';
import { ProductCard } from './ProductCard.tsx';
import { getHighlightReviews } from '../lib/reviews.ts';
import { storeApi } from '../lib/storeApi.ts';
import type {
  BedSize,
  BedVariant,
  MattressProduct,
  MattressVariant,
  SiteOffersConfig,
  WoodBedProduct,
} from '../types/inventory.ts';

interface HeroSlide {
  id: string;
  tabLabel: string;
  image: string;
  alt: string;
  eyebrow: string;
  titleTop: string;
  titleBottom: string;
  description: string;
  ctaLabel: string;
  offerSub: string;
  theme: 'mahogany' | 'emerald';
  topIcon: 'leaves' | 'bed' | 'armchair';
  features: Array<{ icon: 'leaf' | 'layers' | 'gem' | 'shield' | 'bed' | 'armchair'; label: string }>;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'royal-teak',
    tabLabel: 'Teak Wood Cots',
    image: '/images/hero-luxury-teak.jpg',
    alt: 'Handcrafted Royal Teak Wood Cot in a sunlit architectural bedroom',
    eyebrow: 'Premium Teak Wood Cots',
    titleTop: 'Royal Comfort',
    titleBottom: 'for Your Home',
    description: 'Handcrafted teak wood cots that blend strength, elegance and lasting comfort.',
    ctaLabel: 'Explore Cots',
    offerSub: 'On Bedroom Sets',
    theme: 'mahogany',
    topIcon: 'leaves',
    features: [
      { icon: 'leaf', label: '100% Teak Wood' },
      { icon: 'shield', label: 'Durable & Long Lasting' },
      { icon: 'bed', label: 'Elegant Designs' },
    ],
  },
  {
    id: 'upholstery-cot',
    tabLabel: 'Upholstery Cot',
    image: '/images/banners/upholstery-cot.png',
    alt: 'Emerald Velvet Upholstery Cot in warm architectural bedroom',
    eyebrow: 'Premium Bed Collection',
    titleTop: 'Upholstery Cot',
    titleBottom: 'Soft Luxury, Everyday Comfort',
    description:
      'Elegantly cushioned cots with premium upholstery, plush comfort and a modern look for your dream bedroom.',
    ctaLabel: 'Explore Upholstery Cots',
    offerSub: 'On Bedroom Sets',
    theme: 'emerald',
    topIcon: 'bed',
    features: [
      { icon: 'leaf', label: 'Plush Comfort' },
      { icon: 'layers', label: 'Premium Upholstery' },
      { icon: 'gem', label: 'Modern & Stylish' },
      { icon: 'shield', label: 'Durable & Long Lasting' },
    ],
  },
  {
    id: 'upholstery-sofa',
    tabLabel: 'Upholstery Sofa',
    image: '/images/banners/upholstery-sofa.png',
    alt: 'Fluted Emerald Velvet Upholstery Sofa in sunlit luxury interior',
    eyebrow: 'Signature Living Collection',
    titleTop: 'Upholstery Sofa',
    titleBottom: 'Tailored Velvet, Timeless Lounge',
    description:
      'Hand-tufted emerald velvet sofa silhouettes crafted over seasoned solid hardwood underframes.',
    ctaLabel: 'Explore Upholstery Sofas',
    offerSub: 'On Living Room Sets',
    theme: 'emerald',
    topIcon: 'armchair',
    features: [
      { icon: 'layers', label: 'Fluted Velvet' },
      { icon: 'shield', label: 'Solid Timber Base' },
      { icon: 'gem', label: '2 & 3 Seater' },
      { icon: 'leaf', label: 'Custom Fabrics' },
    ],
  },
  {
    id: 'recliner-retreat',
    tabLabel: 'Recliners',
    image: '/images/banners/recliner-retreat.png',
    alt: 'Luxury Leather Lounge Recliner in warm sunlit living retreat',
    eyebrow: 'Executive Lounge Series',
    titleTop: 'Signature Recliners',
    titleBottom: 'Zero-Gravity Relaxation',
    description:
      '160° effortless recline seating tailored in Single, Double, and Triple lounge configurations.',
    ctaLabel: 'Explore Recliners',
    offerSub: 'On Lounge Seating',
    theme: 'mahogany',
    topIcon: 'armchair',
    features: [
      { icon: 'armchair', label: '160° Smooth Recline' },
      { icon: 'layers', label: 'Single · Double · Triple' },
      { icon: 'shield', label: 'Heavy-Duty Frame' },
      { icon: 'gem', label: 'Plush Lumbar Fit' },
    ],
  },
];

function SlideFeatureIcon({ name }: { name: HeroSlide['features'][number]['icon'] }) {
  const cls = 'w-4 h-4 text-[#E5C185] shrink-0';
  switch (name) {
    case 'leaf':
      return <Leaf className={cls} aria-hidden="true" />;
    case 'layers':
      return <Layers className={cls} aria-hidden="true" />;
    case 'gem':
      return <Gem className={cls} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'bed':
      return <BedDouble className={cls} aria-hidden="true" />;
    case 'armchair':
      return <Armchair className={cls} aria-hidden="true" />;
  }
}

interface HomePageProps {
  products: WoodBedProduct[];
  mattresses?: MattressProduct[];
  loading: boolean;
  wishlistIds: string[];
  currentUserName?: string;
  currentUserPhone?: string;
  onToggleWishlist: (productId: string) => void;
  onNavigateProducts: () => void;
  onNavigateCollection?: (collection: import('../types/inventory.ts').BedCollection) => void;
  onNavigateAbout: () => void;
  onNavigateContact?: () => void;
  onSelectProduct: (product: WoodBedProduct) => void;
  onAddComboToCart?: (params: {
    product: WoodBedProduct;
    variant: BedVariant;
    mattress: MattressProduct;
    mattressVariant: MattressVariant;
    size: BedSize;
    woodChoice?: import('../types/inventory.ts').WoodChoice;
    platformChoice?: import('../types/inventory.ts').PlatformChoice;
    legChoice?: import('../types/inventory.ts').HybridLegChoice;
  }) => void;
}

const CRAFT_IMAGE = '/src/assets/images/craft_wood_joinery_1795071999133.jpg';

const TESTIMONIALS = [
  {
    quote: 'The Chettinad teak we ordered is extraordinary. Eleven years old and not one squeak.',
    author: 'Meenakshi Rajan',
    city: 'Chennai',
    stars: 5,
  },
  {
    quote: 'White glove delivery, immaculate joinery. This is what furniture should feel like.',
    author: 'Sanjay Krishnaswamy',
    city: 'Coimbatore',
    stars: 5,
  },
  {
    quote: 'The rosewood platform frame weighs 190 kg and still feels lighter than it looks.',
    author: 'Priya Venkataraman',
    city: 'Bangalore',
    stars: 5,
  },
];

export function HomePage({
  products,
  mattresses = [],
  loading,
  wishlistIds,
  currentUserName,
  currentUserPhone,
  onToggleWishlist,
  onNavigateProducts,
  onNavigateCollection,
  onNavigateAbout,
  onNavigateContact,
  onSelectProduct,
  onAddComboToCart,
}: HomePageProps) {
  const shouldReduceMotion = useReducedMotion();
  const showcaseProducts = products;
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [offers, setOffers] = useState<SiteOffersConfig | null>(null);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [mobileOfferExpanded, setMobileOfferExpanded] = useState(true);

  useEffect(() => {
    void storeApi.getOffers().then(setOffers);
  }, []);

  useEffect(() => {
    if (!mobileOfferExpanded) return;
    const timer = window.setTimeout(() => {
      setMobileOfferExpanded(false);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [mobileOfferExpanded]);

  useEffect(() => {
    if (shouldReduceMotion || heroPaused) return;
    const id = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [shouldReduceMotion, heroPaused]);

  const activeSlide = HERO_SLIDES[heroIdx];
  const isEmeraldSlide = activeSlide.theme === 'emerald';
  const prevSlide = () => setHeroIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const nextSlide = () => setHeroIdx((prev) => (prev + 1) % HERO_SLIDES.length);

  const fade = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.6, delay, ease: "easeOut" as import("motion/react").Easing } };

  return (
    <div className="bg-[#FAFAF8]">
      {/* ── ROYAL PANORAMIC HERO SLIDER (4 COLLECTIONS) ── */}
      <section
        aria-label="Featured Collections Slider"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          if (touchStartX === null) return;
          const deltaX = (e.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
          setTouchStartX(null);
          if (deltaX < -40) nextSlide();
          else if (deltaX > 40) prevSlide();
        }}
        className="relative w-full lg:h-[calc(100svh-4rem)] flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#FBF7F0] via-[#F4EBDC] to-[#EBDAC3] lg:bg-none lg:bg-[#19110C]"
      >
        {/* Desktop Full-Bleed Architectural Room Slides */}
        <div className="hidden lg:block absolute inset-0">
          {HERO_SLIDES.map((slide, idx) => (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                idx === heroIdx ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none -z-10'
              }`}
            >
              <ResilientImage
                src={slide.image}
                alt={slide.alt}
                className="w-full h-full object-cover object-center"
              />
            </div>
          ))}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#1A130F]/85 via-[#1A130F]/45 to-transparent z-[1]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/70 to-transparent z-[1]"
          />
        </div>

        {/* MOBILE SUNLIT CREAM WALL DECOR + WARM GLOW (BELOW LG ONLY) */}
        <div
          aria-hidden="true"
          className="lg:hidden pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          <div className="absolute -top-12 right-4 w-56 h-56 rounded-full bg-[#FDE68A]/35 blur-3xl" />
          <svg
            viewBox="0 0 120 120"
            className="absolute -top-2 -left-2 w-24 h-24 text-[#2F5233]/30"
            fill="currentColor"
          >
            <path d="M12 6 C26 10 34 22 30 34 C18 32 10 20 12 6 Z M38 14 C50 14 58 22 56 34 C44 34 36 26 38 14 Z M8 36 C22 36 32 46 28 58 C16 56 8 48 8 36 Z M36 42 C48 40 58 48 56 60 C44 60 36 52 36 42 Z" />
          </svg>
        </div>

        {/* MOBILE SUNLIT POSTER SLIDER (MATCHES HANGING BANNER DESIGN ACROSS ALL 4 SLIDES) */}
        <div className="lg:hidden relative z-10 w-full flex flex-col">
          {/* 1. Top-Centered Animated Hanging Offer Ribbon (Auto-tucks into Arrow Pill after landing) */}
          {offers?.bannerActive !== false && (
            <div className="px-4 flex flex-col items-center">
              <AnimatePresence mode="wait">
                {mobileOfferExpanded ? (
                  <motion.div
                    key="mobile-offer-open"
                    initial={shouldReduceMotion ? false : { opacity: 0, height: 0, y: -18 }}
                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0, y: -18 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden flex flex-col items-center pb-1"
                  >
                    <HeroOfferCard
                      variant="hanging"
                      isEmerald
                      offerSub={activeSlide.offerSub}
                      offers={offers}
                      reducedMotion={Boolean(shouldReduceMotion)}
                      onClick={() =>
                        document.getElementById('combo-builder')?.scrollIntoView({ behavior: 'smooth' })
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setMobileOfferExpanded(false)}
                      aria-label="Hide offer banner"
                      className="-mt-2.5 relative z-10 w-8 h-5 rounded-b-xl border-x-[2px] border-b-[2px] border-[#E4BA5E] bg-[#0B3927] text-[#F6D888] flex items-center justify-center shadow-md cursor-pointer"
                    >
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </motion.div>
                ) : (
                  <motion.button
                    key="mobile-offer-arrow"
                    type="button"
                    onClick={() => setMobileOfferExpanded(true)}
                    aria-label="Show offer banner"
                    initial={shouldReduceMotion ? false : { opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                    className="w-12 h-7 rounded-b-2xl border-x-[2px] border-b-[2px] border-[#E4BA5E] bg-gradient-to-b from-[#0E4A33] to-[#072419] text-[#F6D888] shadow-[0_8px_18px_rgba(14,48,34,0.3)] flex items-center justify-center cursor-pointer"
                  >
                    <motion.span
                      animate={shouldReduceMotion ? undefined : { y: [0, 2.5, 0] }}
                      transition={
                        shouldReduceMotion
                          ? undefined
                          : { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
                      }
                      className="inline-flex"
                    >
                      <ChevronDown className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                    </motion.span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* 2. Centered Sunlit Editorial Headline */}
          <div className="relative z-10 px-4 pt-3 pb-5 text-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={`mob-copy-${activeSlide.id}`}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.3, ease: 'easeOut' as import('motion/react').Easing }}
                className="flex flex-col items-center"
              >
                <p className="w-full max-w-[335px] inline-flex items-center justify-center gap-2.5 text-[10px] font-bold tracking-[0.2em] text-[#2B1F16] uppercase mb-1">
                  <span className="flex-1 max-w-[42px] h-px bg-[#8A6D4B]/55" aria-hidden="true" />
                  <span className="shrink-0">{activeSlide.eyebrow}</span>
                  <span className="flex-1 max-w-[42px] h-px bg-[#8A6D4B]/55" aria-hidden="true" />
                </p>

                <h1 className="font-['Playfair_Display',Georgia,serif] text-[2.2rem] sm:text-[2.6rem] font-bold text-[#0E3022] leading-[1.03] tracking-tight">
                  {activeSlide.titleTop}
                  <span className="block italic font-semibold text-[#C46617] text-[1.45rem] sm:text-[1.85rem] mt-0.5">
                    {activeSlide.titleBottom}
                  </span>
                </h1>

                {/* Delicate Flowing Caramel Swoosh */}
                <svg
                  viewBox="0 0 180 14"
                  className="w-44 h-3 text-[#B67028] mt-1"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M8 10 Q85 1 172 5 Q86 6 12 12 Z" fill="currentColor" />
                </svg>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* 3. Seamless Merged Full Room Photo Stage + Bottom Floor Pagination + Emerald Gold Wave */}
          <div className="relative -mt-12 w-full h-[290px] sm:h-[340px] overflow-hidden">
            <div className="absolute inset-0 [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.45)_24%,black_48%,black_100%)] [mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.45)_24%,black_48%,black_100%)]">
              {HERO_SLIDES.map((slide, idx) => (
                <div
                  key={`mob-stage-${slide.id}`}
                  className={`absolute inset-0 transition-opacity duration-500 ${
                    idx === heroIdx ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none -z-10'
                  }`}
                >
                  <ResilientImage
                    src={slide.image}
                    alt={slide.alt}
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              ))}
            </div>

            {/* Floating Pagination Bar over Floor (< ● ○ ○ ○ >) */}
            <div className="absolute inset-x-0 bottom-7 z-20 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={prevSlide}
                aria-label="Previous hero slide"
                className="w-7 h-7 rounded-full bg-white/90 text-[#1F1812] shadow-md flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div className="px-3 py-1.5 rounded-full bg-[#FAF6EE]/80 backdrop-blur-xs shadow-sm flex items-center justify-center gap-2">
                {HERO_SLIDES.map((s, idx) => (
                  <button
                    key={`mob-dot-${s.id}`}
                    type="button"
                    aria-label={`Go to ${s.tabLabel}`}
                    onClick={() => setHeroIdx(idx)}
                    className={`w-2 h-2 rounded-full transition-all cursor-pointer ${
                      idx === heroIdx ? 'bg-[#EA580C] scale-110' : 'bg-[#BDB5AA]'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={nextSlide}
                aria-label="Next hero slide"
                className="w-7 h-7 rounded-full bg-white/90 text-[#1F1812] shadow-md flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Sculpted Bottom Emerald & Gold Curved Wave Accent */}
            <svg
              viewBox="0 0 400 32"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-7 z-10"
            >
              <path
                d="M0,4 Q115,28 245,22 T400,14 L400,32 L0,32 Z"
                fill="#0D3626"
              />
              <path
                d="M0,4 Q115,28 245,22 T400,14"
                fill="none"
                stroke="#E4B85B"
                strokeWidth="3"
              />
            </svg>
          </div>
        </div>

        {/* Desktop Left / Right Subtle Arrow Controls */}
        <button
          type="button"
          onClick={prevSlide}
          aria-label="Previous hero banner"
          className="hidden lg:flex absolute left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/35 hover:bg-black/65 text-white border border-white/20 items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={nextSlide}
          aria-label="Next hero banner"
          className="hidden lg:flex absolute right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/35 hover:bg-black/65 text-white border border-white/20 items-center justify-center backdrop-blur-xs transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* DESKTOP Main Hero Copy Row + Right Offer Card */}
        <div className="hidden lg:flex relative z-10 lg:flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-14 lg:px-20 pt-5 sm:pt-8 pb-3 lg:pb-4 flex-col lg:flex-row lg:items-start lg:justify-between gap-4 lg:gap-6">
          {/* COPY BLOCK (Centered top on mobile, left editorial on desktop) */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSlide.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: 'easeOut' as import('motion/react').Easing }}
              className="lg:my-auto max-w-[540px] w-full mx-auto lg:mx-0 flex flex-col items-center text-center lg:items-start lg:text-left"
            >
              {/* Delicate Top Emblem + Centered Hairlines */}
              <div
                className="w-full max-w-[400px] flex items-center justify-center gap-3 text-[#E8D7BC]/85 mb-1.5 sm:mb-2"
                aria-hidden="true"
              >
                <span className="w-6 h-px bg-white/35" />
                {activeSlide.topIcon === 'leaves' ? (
                  <svg viewBox="0 0 36 20" className="w-7 h-4 sm:w-8 sm:h-4.5" fill="none">
                    <path
                      d="M17 17 C11 16, 7 11, 8 4 C14 5, 18 10, 17 17 Z M17 17 C20 11, 25 7, 30 8 C29 14, 24 18, 17 17 Z"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M10 7 L17 17 M27 10 L17 17"
                      stroke="currentColor"
                      strokeWidth="1"
                      opacity="0.7"
                    />
                  </svg>
                ) : activeSlide.topIcon === 'bed' ? (
                  <BedDouble className="w-5 h-5 text-[#F2BD5C]" />
                ) : (
                  <Armchair className="w-5 h-5 text-[#F2BD5C]" />
                )}
                <span className="w-6 h-px bg-white/35" />
              </div>

              <p className="w-full max-w-[410px] inline-flex items-center justify-between gap-3 text-[10px] sm:text-[13px] font-semibold tracking-[0.2em] text-[#F1E7D9] uppercase mb-2 sm:mb-3">
                <span className="flex-1 h-px bg-[#E5C185]/65" aria-hidden="true" />
                <span className="shrink-0">{activeSlide.eyebrow}</span>
                <span className="flex-1 h-px bg-[#E5C185]/65" aria-hidden="true" />
              </p>

              <h1 className="font-['Playfair_Display',Georgia,serif] text-[2.05rem] sm:text-[3.5rem] xl:text-[4.1rem] font-bold text-[#FAF5ED] leading-[1.06] tracking-tight drop-shadow-[0_3px_14px_rgba(0,0,0,0.45)]">
                {activeSlide.titleTop}
                <span
                  className={`block italic font-semibold mt-0.5 sm:mt-1 ${
                    isEmeraldSlide
                      ? 'text-[#F2BD5C] text-[1.35rem] sm:text-[2.35rem] xl:text-[2.65rem]'
                      : 'text-[#EE922E]'
                  }`}
                >
                  {activeSlide.titleBottom}
                </span>
              </h1>

              {/* Sweeping Swoosh Underline */}
              <div className="w-full max-w-[410px] flex justify-center lg:justify-end lg:pr-2 mt-1 sm:mt-1.5 mb-2" aria-hidden="true">
                <svg
                  viewBox="0 0 180 16"
                  className={`w-36 sm:w-52 h-3 sm:h-3.5 ${
                    isEmeraldSlide ? 'text-[#F2BD5C]' : 'text-[#EE922E]'
                  }`}
                  fill="none"
                >
                  <path d="M4 13 Q78 2 174 5 Q82 7 8 15 Z" fill="currentColor" />
                </svg>
              </div>

              <p className="text-xs sm:text-base text-[#F1E9DF]/95 leading-relaxed max-w-[330px] sm:max-w-[420px] mx-auto lg:mx-0">
                {activeSlide.description}
              </p>

              <button
                type="button"
                onClick={onNavigateProducts}
                className={`mt-4 sm:mt-6 inline-flex items-center gap-2.5 sm:gap-3 px-6 sm:px-8 py-2.5 sm:py-3.5 rounded-full text-xs sm:text-base font-semibold transition-all hover:-translate-y-0.5 cursor-pointer whitespace-nowrap ${
                  isEmeraldSlide
                    ? 'bg-gradient-to-b from-[#F7D47A] via-[#DFA844] to-[#BD8226] hover:from-[#FCE08E] hover:to-[#C98E2E] text-[#1A130D] border border-[#FFF2BE]/90 shadow-[0_0_26px_rgba(223,168,68,0.55),inset_0_1px_1px_rgba(255,255,255,0.7)]'
                    : 'bg-gradient-to-b from-[#EE7820] via-[#CE520C] to-[#9F3604] hover:from-[#F48732] hover:to-[#B84007] text-white border border-[#FDBA74]/85 shadow-[0_0_26px_rgba(249,115,22,0.6),inset_0_1px_1px_rgba(255,244,209,0.72)]'
                }`}
              >
                <span>{activeSlide.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 sm:w-4.5 sm:h-4.5" aria-hidden="true" />
              </button>
            </motion.div>
          </AnimatePresence>

          {/* DESKTOP TOP-RIGHT SCULPTED FLOATING OFFER CARD */}
          {offers?.bannerActive !== false && (
            <div className="hidden lg:block self-start mt-2 shrink-0">
              <HeroOfferCard
                isEmerald={isEmeraldSlide}
                offerSub={activeSlide.offerSub}
                offers={offers}
                reducedMotion={Boolean(shouldReduceMotion)}
                onClick={() =>
                  document.getElementById('combo-builder')?.scrollIntoView({ behavior: 'smooth' })
                }
              />
            </div>
          )}
        </div>

        {/* DESKTOP SLIDE SWITCHER PILLS + BOTTOM FEATURE BAR */}
        <div className="hidden lg:block relative z-10 bg-gradient-to-t from-[#120C08] via-[#19110C]/90 to-transparent lg:bg-none pt-2 lg:pt-0">
          {/* Single-Row Slide Switcher Pills */}
          <div className="flex items-center justify-center gap-2 px-4 pb-3 overflow-x-auto scrollbar-none">
            {HERO_SLIDES.map((s, idx) => {
              const active = idx === heroIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setHeroIdx(idx)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide transition-all cursor-pointer backdrop-blur-xs border whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#18181B] border-white shadow-sm'
                      : 'bg-black/40 text-white/85 border-white/20 hover:bg-black/60 hover:text-white'
                  }`}
                >
                  {s.tabLabel}
                </button>
              );
            })}
          </div>

          <div className="w-full bg-black/45 backdrop-blur-md border-t border-white/15">
            <div
              className={`max-w-4xl mx-auto px-4 py-3 grid ${
                activeSlide.features.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
              } divide-x divide-white/25 text-center text-white`}
            >
              {activeSlide.features.map((feat) => (
                <div key={feat.label} className="flex items-center justify-center gap-2 px-2 py-0.5">
                  <SlideFeatureIcon name={feat.icon} />
                  <span className="text-xs font-medium tracking-wide">{feat.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── COT + MATTRESS COMBO BUILDER ─────────────────────── */}
      <CotMattressComboSection
        products={products}
        mattresses={mattresses}
        defaultName={currentUserName}
        defaultPhone={currentUserPhone}
        onAddComboToCart={onAddComboToCart}
      />

      {/* ── HYBRID, SOLID WOOD & UPHOLSTERY SINGLE-ROW SHOWCASE ─ */}
      <WoodTypeAccordionSection
        products={products}
        onExploreCollection={(col) => {
          if (col && onNavigateCollection) {
            onNavigateCollection(col);
          } else {
            onNavigateProducts();
          }
        }}
      />

      {/* ── RECLINER LOUNGE SERIES (SINGLE / DOUBLE / TRIPLE) ── */}
      <ReclinerSection
        products={products}
        onSelectProduct={onSelectProduct}
        onEnquire={onNavigateContact}
      />

      {/* ── FEATURED BEDS MARQUEE (ALL PRODUCTS) ─────────────── */}
      {!loading && showcaseProducts.length > 0 && (
        <section className="relative py-16 sm:py-24 overflow-hidden bg-white border-b border-[#F3E5D4]">
          <OrangeRibbonBackdrop variant="flipped" />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-10 lg:px-16 mb-8 sm:mb-10 flex items-end justify-between gap-6">
            <div>
              <p className="text-xs font-mono tracking-[0.2em] text-[#C9924A] uppercase mb-2">
                Complete Collection · {showcaseProducts.length} Designs
              </p>
              <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#18181B]">
                Featured Collection
              </h2>
              <p className="mt-1.5 text-xs text-[#57534E]">
                Hover any card to pause · Click to open full specifications
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateProducts}
              className="hidden sm:inline-flex items-center gap-2 text-sm font-semibold text-[#1F3A2E] hover:text-[#C9924A] transition-colors cursor-pointer whitespace-nowrap"
            >
              View all <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {shouldReduceMotion || showcaseProducts.length <= 2 ? (
            <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {showcaseProducts.map((product, i) => (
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
          ) : (
            <div className="relative z-10 overflow-hidden">
              <div
                className="animate-marquee items-stretch gap-6 px-3"
                style={{ animationDuration: `${Math.max(38, showcaseProducts.length * 4.5)}s` }}
              >
                {[...showcaseProducts, ...showcaseProducts].map((product, i) => (
                  <div key={`${product.id}-${i}`} className="w-[265px] sm:w-[335px] shrink-0">
                    <ProductCard
                      product={product}
                      index={i % showcaseProducts.length}
                      isWished={wishlistIds.includes(product.id)}
                      onSelect={onSelectProduct}
                      onToggleWishlist={onToggleWishlist}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="relative z-10 mt-10 text-center sm:hidden">
            <button
              type="button"
              onClick={onNavigateProducts}
              className="inline-flex items-center gap-2 h-11 px-6 rounded-full border border-[#1F3A2E] text-sm font-semibold text-[#1F3A2E] hover:bg-[#1F3A2E] hover:text-white transition-colors cursor-pointer"
            >
              View all beds <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* ── CRAFT SPLIT ──────────────────────────────────────── */}
      {/* <section className="bg-[#F3F2EE]">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-20 sm:py-28 grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          <motion.div {...fade()}>
            <div className="aspect-[4/3] rounded-2xl overflow-hidden">
              <ResilientImage
                src={CRAFT_IMAGE}
                alt="Mortise and tenon joinery"
                className="w-full h-full object-cover"
              />
            </div>
          </motion.div>
          <motion.div {...fade(0.15)}>
            <p className="text-xs font-mono tracking-[0.2em] text-[#C9924A] uppercase mb-3">
              The Method
            </p>
            <h2 className="font-serif text-4xl sm:text-5xl font-semibold text-[#18181B] leading-tight">
              Built without<br />a single screw.
            </h2>
            <p className="mt-5 text-sm text-[#57534E] leading-relaxed max-w-md">
              Every joint is a wedged mortise and tenon — the same geometry that Tamil Nadu
              carpenters have used for three centuries. No metal fasteners, no wood glue from
              a tube. The wood moves, breathes, and locks tighter with every monsoon season.
            </p>
            <ul className="mt-6 space-y-3">
              {['14-step kiln seasoning process', 'Hand-planed to ±0.5 mm tolerance', 'Load-tested at 400 kg static before dispatch'].map((s) => (
                <li key={s} className="flex items-start gap-3 text-sm text-[#57534E]">
                  <span className="w-5 h-5 rounded-full bg-[#1F3A2E]/10 flex items-center justify-center shrink-0 mt-0.5">
                    <svg className="w-2.5 h-2.5 text-[#1F3A2E]" viewBox="0 0 10 10" fill="none">
                      <path d="M2 5l2.5 2.5L8 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  {s}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onNavigateAbout}
              className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#1F3A2E] hover:text-[#C9924A] transition-colors cursor-pointer"
            >
              Learn our process <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </motion.div>
        </div>
      </section> */}

      {/* ── CUSTOMER REVIEWS MARQUEE ─────────────────────────── */}
      <section className="bg-[#1F3A2E] py-16 sm:py-24 overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 mb-10 text-center">
          <div className="inline-flex items-center gap-3 text-xs font-mono tracking-[0.2em] text-[#C9924A] uppercase mb-2.5">
            <span className="w-8 h-px bg-[#C9924A]" aria-hidden="true" />
            <span>Customer Reviews</span>
            <span className="w-8 h-px bg-[#C9924A]" aria-hidden="true" />
          </div>
          <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-white">
            Trusted Across Tamil Nadu Homes
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-white/60">
            Hover to pause · Verified solid Teak &amp; Mahogany cot owners
          </p>
        </div>

        <div className="relative overflow-hidden">
          <div className="animate-marquee gap-6 px-3">
            {[...getHighlightReviews(), ...getHighlightReviews()].map((rev, i) => (
              <article
                key={`${rev.id}-${i}`}
                className="w-[272px] sm:w-[370px] shrink-0 bg-white/8 border border-white/12 rounded-2xl p-5 sm:p-6 flex flex-col justify-between backdrop-blur-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, j) => (
                        <Star key={j} className="w-3.5 h-3.5 fill-[#C9924A] text-[#C9924A]" aria-hidden="true" />
                      ))}
                    </div>
                    <span className="text-[10px] font-mono text-[#C9924A] uppercase tracking-wider">
                      Verified
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-white mb-1.5">{rev.title}</p>
                  <p className="font-serif text-base text-white/85 leading-snug line-clamp-3">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>
                <p className="text-xs text-white/55 mt-4 pt-3 border-t border-white/10">
                  — {rev.author}, <span className="text-white/40">{rev.city}</span>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── FINAL CTA SHOWCASE BANNER ────────────────────────── */}
      <section className="relative overflow-hidden bg-white border-t border-[#F3E5D4]">
        <OrangeRibbonBackdrop variant="default" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left: Sunlit Solid Teak Cot Showcase */}
            <motion.div {...fade()} className="lg:col-span-6">
              <div className="relative rounded-3xl overflow-hidden border-2 border-white shadow-[0_20px_50px_-15px_rgba(31,24,16,0.16)] aspect-[16/10] bg-white">
                <ResilientImage
                  src="/src/assets/images/original/WhatsApp%20Image%202026-11-20%20at%204.33.47%20PM.jpeg"
                  alt="Solid Teak Wood cot crafted in Tamil Nadu"
                  className="w-full h-full object-contain"
                />
              </div>
            </motion.div>

            {/* Right: Editorial CTA */}
            <motion.div {...fade(0.1)} className="lg:col-span-6 text-center space-y-5">
              <div className="inline-flex items-center justify-center gap-3 text-[11px] font-mono tracking-[0.2em] text-[#5A4632] uppercase">
                <span className="w-8 h-px bg-[#D4A14A]" aria-hidden="true" />
                <span>Premium Teak Wood Collection</span>
                <span className="w-8 h-px bg-[#D4A14A]" aria-hidden="true" />
              </div>

              <h2 className="font-serif text-4xl sm:text-5xl font-bold text-[#143326] leading-[1.08]">
                Timeless Frames for<br />
                a <span className="italic font-semibold text-[#A6752A]">More Beautiful Home</span>
              </h2>

              <p className="text-sm sm:text-base text-[#57534E] max-w-md mx-auto leading-relaxed">
                Crafted from solid teak &amp; mahogany wood for lasting strength, natural beauty,
                and everyday comfort.
              </p>

              {/* 4-Column Guarantee Strip */}
              <div className="pt-2 pb-2 grid grid-cols-2 sm:grid-cols-4 gap-3 gap-y-4 sm:gap-y-0 sm:divide-x divide-[#E2D6C5]">
                {[
                  { icon: Leaf, line1: '100%', line2: 'Solid Teak Wood' },
                  { icon: ShieldCheck, line1: 'Long-Lasting', line2: 'Durability' },
                  { icon: Wrench, line1: 'Expert', line2: 'Craftsmanship' },
                  { icon: Truck, line1: 'Complimentary', line2: 'Delivery in TN' },
                ].map((item) => (
                  <div key={item.line2} className="flex flex-col items-center px-2 pt-2 sm:pt-0">
                    <item.icon className="w-5 h-5 text-[#A6752A] mb-1.5" aria-hidden="true" />
                    <p className="text-[11px] font-semibold text-[#18181B] leading-tight">{item.line1}</p>
                    <p className="text-[11px] text-[#57534E] leading-tight">{item.line2}</p>
                  </div>
                ))}
              </div>

              <div>
                <button
                  type="button"
                  onClick={onNavigateProducts}
                  className="inline-flex items-center gap-2.5 h-12 px-8 rounded-full bg-[#143326] text-white text-sm font-semibold border border-[#D4A14A]/80 shadow-md hover:bg-[#1E4735] transition-colors cursor-pointer"
                >
                  <span>Browse the Full Collection</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
}
