import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy } from 'lucide-react';
import type { SiteOffersConfig } from '../types/inventory.ts';
import { ACTIVE_COUPON_STORAGE_KEY } from '../lib/coupons.ts';

interface HeroOfferCardProps {
  isEmerald: boolean;
  offerSub: string;
  offers?: SiteOffersConfig | null;
  compact?: boolean;
  variant?: 'card' | 'hanging';
  onClick?: () => void;
  reducedMotion?: boolean;
}

export function HeroOfferCard({
  isEmerald,
  offerSub,
  offers,
  compact = false,
  variant = 'card',
  onClick,
  reducedMotion = false,
}: HeroOfferCardProps) {
  const uid = useId().replace(/:/g, '');
  const [copied, setCopied] = useState(false);

  const mahId = `offerMahogany-${uid}`;
  const emId = `offerEmerald-${uid}`;
  const goldId = `offerGoldTray-${uid}`;
  const rimId = `rimHighlight-${uid}`;

  const topLabel = offers?.heroOfferTopLabel?.trim() || 'UP TO';
  const percentText = offers?.heroOfferPercentText?.trim() || '30%';
  const bottomLabel = offers?.heroOfferBottomLabel?.trim() || 'OFF';
  const extraPrefix = offers?.heroOfferExtraPrefix?.trim() || '+ EXTRA';
  const extraAmountText = offers?.heroOfferExtraAmountText?.trim() || '₹5,000 OFF';
  const resolvedSub = offers?.heroOfferSubtitle?.trim() || offerSub;
  const activeCoupon = (offers?.couponCode || '').trim().toUpperCase();
  const showCoupon = Boolean(activeCoupon) && offers?.heroOfferShowCoupon !== false;

  const handleCardClick = () => {
    if (showCoupon) {
      try {
        window.localStorage.setItem(ACTIVE_COUPON_STORAGE_KEY, activeCoupon);
        void navigator.clipboard?.writeText(activeCoupon);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // Ignore clipboard errors in restricted browsers
      }
    }
    onClick?.();
  };

  if (variant === 'hanging') {
    return (
      <motion.button
        type="button"
        initial={reducedMotion ? false : { opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' as import('motion/react').Easing }}
        onClick={handleCardClick}
        className="relative mx-auto w-[238px] sm:w-[264px] drop-shadow-[0_14px_26px_rgba(14,48,34,0.28)] cursor-pointer text-center block"
      >
        <div className="relative rounded-b-[24px] overflow-hidden border-x-[2.5px] border-b-[2.5px] border-[#E4BA5E] bg-gradient-to-b from-[#0E4A33] via-[#0B3927] to-[#062418]">
          {/* Top Emerald Offer Area */}
          <div className="px-4 pt-2.5 pb-3">
            <p className="inline-flex items-center justify-center gap-2 text-[10px] font-bold tracking-[0.2em] text-[#F8F3E8] uppercase">
              <span className="w-6 h-px bg-[#E4BA5E]/65" aria-hidden="true" />
              <span>{topLabel}</span>
              <span className="w-6 h-px bg-[#E4BA5E]/65" aria-hidden="true" />
            </p>
            <div className="mt-0.5 flex items-center justify-center gap-2">
              <svg viewBox="0 0 22 36" className="w-4 h-7 text-[#E8C56E]" fill="currentColor" aria-hidden="true">
                <path d="M18 33 C10 26 7 15 12 4 C14 9 14 14 10 18 C15 16 17 22 15 26 C18 24 20 29 18 33 Z M9 10 C5 9 4 13 7 15 C4 16 3 20 7 22 C4 23 4 27 9 28 Z" />
              </svg>
              <div className="flex items-baseline gap-1">
                <span className="font-['Playfair_Display',Georgia,serif] lining-nums text-[2.4rem] font-bold leading-none text-[#F6D888] tracking-tight">
                  {percentText}
                </span>
                <span className="text-xs font-extrabold tracking-[0.14em] text-white uppercase">
                  {bottomLabel}
                </span>
              </div>
              <svg viewBox="0 0 22 36" className="w-4 h-7 text-[#E8C56E] -scale-x-100" fill="currentColor" aria-hidden="true">
                <path d="M18 33 C10 26 7 15 12 4 C14 9 14 14 10 18 C15 16 17 22 15 26 C18 24 20 29 18 33 Z M9 10 C5 9 4 13 7 15 C4 16 3 20 7 22 C4 23 4 27 9 28 Z" />
              </svg>
            </div>
          </div>

          {/* Folded Warm Gold Banner */}
          <div className="relative -mt-1 rounded-t-[18px] bg-gradient-to-b from-[#FFF5D4] via-[#F4CF7B] to-[#DDA242] border-t border-[#FFF9E6] px-3 py-2 shadow-[inset_0_2px_6px_rgba(255,255,255,0.65)]">
            <p className="text-[12.5px] font-extrabold text-[#16271D] leading-tight tracking-tight">
              <span className="text-[10px] tracking-[0.08em] uppercase mr-1">{extraPrefix}</span>
              <span className="tabular-nums">{extraAmountText}</span>
            </p>
            <p className="text-[10px] font-semibold text-[#3C2B17] leading-tight mt-0.5 truncate">
              {resolvedSub}
            </p>
            {showCoupon && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-dashed border-[#0B2E20]/50 bg-[#0B2E20]/10 px-2 py-0.5 font-mono text-[8px] font-bold tracking-wider text-[#0B2E20] uppercase">
                {copied ? (
                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                ) : (
                  <Copy className="w-2.5 h-2.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied!' : `Code: ${activeCoupon}`}</span>
              </span>
            )}
          </div>
        </div>
      </motion.button>
    );
  }

  return (
    <motion.button
      type="button"
      initial={reducedMotion ? false : { opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' as import('motion/react').Easing }}
      onClick={handleCardClick}
      className={`relative drop-shadow-[0_18px_36px_rgba(0,0,0,0.62)] hover:scale-[1.03] transition-transform cursor-pointer shrink-0 flex flex-col justify-between text-center ${
        compact ? 'w-[130px] h-[176px]' : 'w-[244px] h-[332px]'
      }`}
    >
      <svg
        viewBox="0 0 210 280"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id={mahId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#9D3511" />
            <stop offset="48%" stopColor="#661904" />
            <stop offset="100%" stopColor="#350901" />
          </linearGradient>
          <linearGradient id={emId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1D563F" />
            <stop offset="48%" stopColor="#0E3022" />
            <stop offset="100%" stopColor="#04150E" />
          </linearGradient>
          <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF7DC" />
            <stop offset="55%" stopColor="#F5D383" />
            <stop offset="100%" stopColor="#DCA244" />
          </linearGradient>
          <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#FFFDF5" />
            <stop offset="45%" stopColor="#FCD34D" />
            <stop offset="100%" stopColor="#D97706" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <path
          d="M 2,58 Q 2,42 26,34 L 176,4 Q 208,-1 208,30 L 208,248 Q 208,278 178,278 L 56,278 Q 2,278 2,222 Z"
          fill={isEmerald ? `url(#${emId})` : `url(#${mahId})`}
        />
        <path
          d="M 2,222 C 8,192 26,176 58,176 L 208,176 L 208,248 Q 208,278 178,278 L 56,278 Q 2,278 2,222 Z"
          fill={`url(#${goldId})`}
        />
        <path
          d="M 3,218 C 9,191 27,176 58,176 L 208,176"
          fill="none"
          stroke="#FFF7D6"
          strokeWidth="2.2"
          opacity="0.95"
        />
        <path
          d="M 2,220 L 2,58 Q 2,42 26,34 L 176,4"
          fill="none"
          stroke={`url(#${rimId})`}
          strokeWidth="2.8"
        />
      </svg>

      <div
        className={`relative z-10 flex-1 flex flex-col items-center justify-center ${
          compact ? 'pt-4 pb-1 px-2' : 'pt-8 pb-2 px-4'
        }`}
      >
        <p
          className={`font-semibold tracking-[0.2em] text-[#FDF5E6] uppercase ${
            compact ? 'text-[8px]' : 'text-xs sm:text-sm'
          }`}
        >
          {topLabel}
        </p>
        <p
          className={`font-['Playfair_Display',Georgia,serif] lining-nums font-bold text-[#FDF5E6] leading-[0.98] tracking-tight ${
            compact ? 'text-[2.1rem] my-0.5' : 'text-[4.15rem] my-1'
          }`}
        >
          {percentText}
        </p>
        <p
          className={`font-semibold tracking-[0.2em] text-[#FDF5E6] uppercase ${
            compact ? 'text-[10px]' : 'text-xl'
          }`}
        >
          {bottomLabel}
        </p>
      </div>

      <div
        className={`relative z-10 flex flex-col items-center justify-center ${
          compact ? 'h-[68px] px-2 pb-1.5' : 'h-[126px] px-4 pb-2.5'
        }`}
      >
        <p
          className={`font-extrabold tracking-[0.14em] uppercase ${
            compact ? 'text-[7px]' : 'text-[11px]'
          } ${isEmerald ? 'text-[#0B2E20]' : 'text-[#5A2006]'}`}
        >
          {extraPrefix}
        </p>
        <p
          className={`font-sans font-extrabold leading-tight tabular-nums ${
            compact ? 'text-[12.5px]' : 'text-[1.48rem] mt-0.5'
          } ${isEmerald ? 'text-[#0B2E20]' : 'text-[#6E1F05]'}`}
        >
          {extraAmountText}
        </p>
        <p
          className={`font-semibold leading-tight truncate max-w-full ${
            compact ? 'text-[7.5px]' : 'text-[11px] mt-0.5'
          } ${isEmerald ? 'text-[#183C2D]' : 'text-[#4E2A12]'}`}
        >
          {resolvedSub}
        </p>
        {showCoupon && (
          <span
            className={`inline-flex items-center gap-1 rounded-full border border-dashed font-mono font-bold tracking-wider uppercase ${
              isEmerald
                ? 'border-[#0B2E20]/55 bg-[#0B2E20]/10 text-[#0B2E20]'
                : 'border-[#5A2006]/55 bg-[#5A2006]/10 text-[#5A2006]'
            } ${compact ? 'mt-1 px-1.5 py-0.5 text-[7px]' : 'mt-1.5 px-2.5 py-0.5 text-[10px]'}`}
          >
            {copied ? (
              <Check className={compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} aria-hidden="true" />
            ) : (
              <Copy className={compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} aria-hidden="true" />
            )}
            <span>{copied ? 'Copied!' : `Code: ${activeCoupon}`}</span>
          </span>
        )}
      </div>
    </motion.button>
  );
}
