import { ArrowRight, Columns2, Heart, Layers, Star, TreePine } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { normalizeBedCollection, type WoodBedProduct } from '../types/inventory.ts';
import { formatCurrency } from '../lib/storeApi.ts';
import { getProductRatingStats } from '../lib/reviews.ts';
import { computeHybridLegPriceCents } from '../lib/woodPricing.ts';
import { ResilientImage } from './ResilientImage.tsx';

interface ProductCardProps {
  product: WoodBedProduct;
  isWished?: boolean;
  index?: number;
  onSelect: (product: WoodBedProduct) => void;
  onToggleWishlist?: (productId: string) => void;
}

export function ProductCard({
  product,
  isWished = false,
  index = 0,
  onSelect,
  onToggleWishlist,
}: ProductCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const collection = normalizeBedCollection(product.collection);
  const isRecliner = collection === 'Recliner';
  const isHybrid = collection === 'Hybrid';
  const minP = Math.min(
    ...product.variants.flatMap((v) =>
      isHybrid
        ? [
            computeHybridLegPriceCents(v.sizeLabel, '4x4 Leg (PH Top)', v.priceCents, product),
            computeHybridLegPriceCents(v.sizeLabel, '4x3 Leg', v.priceCents, product),
          ]
        : [v.priceCents]
    )
  );
  const isUpholstery = collection === 'Upholstery Cot' || collection === 'Upholstery Sofa';
  const isTeak = product.woodSpecies.toLowerCase().includes('teak');
  const eyebrowLabel = isRecliner
    ? 'Signature Recliner'
    : collection === 'Upholstery Sofa'
      ? 'Upholstery Sofa'
      : collection === 'Upholstery Cot'
        ? 'Upholstery Cot'
        : isHybrid
          ? 'Hybrid Wood'
          : isTeak
            ? 'Solid Teak Wood'
            : 'Solid Mahogany Wood';
  const rating = getProductRatingStats(product.id);

  const fade = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true },
        transition: {
          duration: 0.45,
          delay: Math.min(index * 0.05, 0.25),
          ease: 'easeOut' as import('motion/react').Easing,
        },
      };

  return (
    <motion.article
      {...fade}
      className="group relative h-full rounded-3xl border border-[#E2CFA8] bg-gradient-to-b from-[#FAF6EE] via-[#FDFBF7] to-[#FAF3E6] shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col"
    >
      {/* Top-Right Wishlist Heart */}
      {onToggleWishlist && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-[#E6DFD3] shadow-xs flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 ${isWished ? 'fill-red-500 text-red-500' : 'text-[#18181B]'}`}
            aria-hidden="true"
          />
        </button>
      )}

      {/* Product Image */}
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative block w-full aspect-[4/3] overflow-hidden bg-[#FAF6EE] cursor-pointer shrink-0"
      >
        <ResilientImage
          src={product.imageUrl}
          alt={product.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#FAF6EE] via-[#FAF6EE]/35 to-transparent"
        />
      </button>

      {/* Centered Editorial Content */}
      <div className="px-5 pt-2 pb-8 flex flex-col flex-1 text-center relative z-10">
        {/* Eyebrow with gold flanking lines */}
        <div className="inline-flex items-center justify-center gap-2.5 text-xs font-semibold text-[#143326]">
          <span className="w-8 h-px bg-[#D4A14A]" aria-hidden="true" />
          <span>{eyebrowLabel}</span>
          <span className="w-8 h-px bg-[#D4A14A]" aria-hidden="true" />
        </div>

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="mt-1 cursor-pointer w-full"
        >
          <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#143326] leading-snug line-clamp-2 min-h-[3.25rem] flex items-center justify-center group-hover:text-[#1F4A37] transition-colors">
            {product.name}
          </h3>
        </button>

        <p className="mt-1.5 text-xs text-[#4B4237] font-medium flex items-center justify-center gap-2">
          <span>Strong</span>
          <span className="text-[#D4A14A]">|</span>
          <span>Durable</span>
          <span className="text-[#D4A14A]">|</span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#143326]">
            <Star className="w-3 h-3 fill-[#D4A14A] text-[#D4A14A]" aria-hidden="true" />
            {rating.average.toFixed(1)} ({rating.count})
          </span>
        </p>

        {/* 3-Item Spec Row with soft circular icon badges */}
        <div className="mt-4 mb-5 py-1 grid grid-cols-3 divide-x divide-[#E6DFD3]">
          <div className="min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1 text-center sm:text-left">
            <span className="w-7 h-7 rounded-full bg-[#FDF2DF] border border-[#EED9B3] flex items-center justify-center shrink-0">
              <TreePine className="w-3.5 h-3.5 text-[#143326]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#18181B] leading-tight">
                {isHybrid ? '5-Yr' : '100%'}
              </p>
              <p className="text-[10px] text-[#57534E] leading-tight">
                {isHybrid ? 'Warranty' : 'Solid Wood'}
              </p>
            </div>
          </div>
          <div className="min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1 text-center sm:text-left">
            <span className="w-7 h-7 rounded-full bg-[#FDF2DF] border border-[#EED9B3] flex items-center justify-center shrink-0">
              <Layers className="w-3.5 h-3.5 text-[#143326]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#18181B] leading-tight">
                {isRecliner ? '160°' : isUpholstery ? 'Fluted' : '18 mm'}
              </p>
              <p className="text-[10px] text-[#57534E] leading-tight">
                {isRecliner ? 'Power Recline' : isUpholstery ? 'Velvet Fabric' : 'Plywood Base'}
              </p>
            </div>
          </div>
          <div className="min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1 text-center sm:text-left">
            <span className="w-7 h-7 rounded-full bg-[#FDF2DF] border border-[#EED9B3] flex items-center justify-center shrink-0">
              <Columns2 className="w-3.5 h-3.5 text-[#143326]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#18181B] leading-tight">
                {isRecliner ? 'Zero' : collection === 'Upholstery Sofa' ? '2 / 3' : isHybrid ? '4×4 / 4×3' : 'Center'}
              </p>
              <p className="text-[10px] text-[#57534E] leading-tight">
                {isRecliner ? 'Gravity Lounge' : collection === 'Upholstery Sofa' ? 'Seater' : isHybrid ? 'Leg Build' : 'Support Bar'}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Price Ribbon + Explore Frame CTA */}
        <div className="mt-auto flex flex-wrap items-center justify-center gap-3 pt-1">
          {/* Slanted Two-Tone Price Ribbon */}
          <div className="inline-flex items-stretch rounded-lg overflow-hidden shadow-sm border border-[#D4A14A]">
            <span className="bg-[#143326] text-white text-[11px] italic font-medium px-2.5 py-1.5 flex items-center">
              From
            </span>
            <span className="bg-gradient-to-b from-[#F9E39E] via-[#F2C96B] to-[#DDA942] text-[#143326] font-bold text-sm px-3 py-1.5 tabular-nums flex items-center">
              {formatCurrency(minP)}
            </span>
          </div>

          <span className="hidden sm:inline-block w-px h-6 bg-[#DFD3C0]" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="inline-flex items-center justify-center gap-2 py-2 px-5 rounded-full bg-[#143326] text-white text-xs font-semibold border border-[#D4A14A]/70 shadow-sm hover:bg-[#1E4735] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Explore Frame</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Bottom Curved Dark-Green & Gold Wave Accent */}
      <svg
        viewBox="0 0 400 28"
        preserveAspectRatio="none"
        className="w-full h-5 block pointer-events-none -mt-3"
        aria-hidden="true"
      >
        <path
          d="M0,10 Q95,28 240,18 T400,2 L400,28 L0,28 Z"
          fill="#143326"
        />
        <path
          d="M0,10 Q95,28 240,18 T400,2"
          fill="none"
          stroke="#D4A14A"
          strokeWidth="2.5"
        />
      </svg>
    </motion.article>
  );
}
