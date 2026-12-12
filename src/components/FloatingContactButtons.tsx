import { Phone } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

const STORE_PHONE_E164 = '+919342922044';
const STORE_WHATSAPP_DIGITS = '919342922044';
const WHATSAPP_PREFILL = encodeURIComponent(
  'Hello Teak-In-Furnitures, I would like details on your solid wood cots & pricing.'
);

function WhatsAppEmblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M16.02 3.2c-7.07 0-12.8 5.73-12.8 12.8 0 2.25.59 4.46 1.71 6.4L3.12 28.9l6.68-1.75c1.88 1.03 4 1.57 6.21 1.57h.01c7.06 0 12.79-5.73 12.79-12.8 0-3.42-1.33-6.64-3.75-9.05a12.72 12.72 0 0 0-9.04-3.67Zm7.45 18.21c-.31.88-1.82 1.69-2.53 1.79-.65.1-1.47.14-2.38-.15-.55-.18-1.26-.41-2.16-.8-3.8-1.64-6.28-5.47-6.47-5.72-.19-.25-1.54-2.05-1.54-3.91 0-1.86.97-2.78 1.32-3.16.35-.38.76-.47 1.01-.47h.73c.23 0 .55-.09.86.66.31.76 1.07 2.61 1.16 2.8.09.19.16.41.03.66-.13.25-.19.41-.38.63-.19.22-.4.49-.57.66-.19.19-.39.39-.17.77.22.38.98 1.62 2.11 2.62 1.45 1.29 2.68 1.69 3.06 1.88.38.19.6.16.82-.1.22-.25.95-1.1 1.2-1.48.25-.38.5-.31.85-.19.35.13 2.2 1.04 2.58 1.23.38.19.63.28.72.44.1.16.1.92-.21 1.8Z" />
    </svg>
  );
}

export function FloatingContactButtons() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      aria-label="Quick contact actions"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 flex flex-col items-end gap-3.5 [perspective:950px] print:hidden"
    >
      {/* 3D Animated Call Button */}
      <motion.a
        href={`tel:${STORE_PHONE_E164}`}
        aria-label="Call Showroom (+91 93429 22044)"
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.7, y: 20 }}
        animate={
          shouldReduceMotion
            ? { opacity: 1, scale: 1, y: 0 }
            : {
                opacity: 1,
                scale: 1,
                y: [0, -5, 0],
                rotateY: [0, 8, -8, 0],
                rotateX: [0, -5, 5, 0],
              }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0.25 }
            : {
                opacity: { duration: 0.35 },
                scale: { duration: 0.35 },
                y: { duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 },
                rotateY: { duration: 5.5, repeat: Infinity, ease: 'easeInOut' },
                rotateX: { duration: 5.5, repeat: Infinity, ease: 'easeInOut' },
              }
        }
        whileHover={
          shouldReduceMotion ? undefined : { scale: 1.12, rotateY: -14, rotateX: 8, y: -4 }
        }
        whileTap={shouldReduceMotion ? undefined : { scale: 0.94, y: 2 }}
        className="group relative flex items-center [transform-style:preserve-3d] cursor-pointer"
      >
        <span className="pointer-events-none hidden sm:inline-flex items-center mr-2.5 px-3 py-1 rounded-full bg-[#121212]/90 text-white text-[11px] font-semibold tracking-wide border border-[#EA580C]/50 shadow-lg opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all whitespace-nowrap">
          Call +91 93429 22044
        </span>

        <span className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#FB923C] via-[#EA580C] to-[#9A3412] text-white border border-[#FED7AA]/75 shadow-[0_14px_24px_-6px_rgba(234,88,12,0.62),0_5px_0_#7C2D12,inset_0_2px_4px_rgba(255,255,255,0.55)] flex items-center justify-center">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2 top-1 h-2 rounded-full bg-gradient-to-b from-white/55 to-transparent"
          />
          <motion.span
            animate={shouldReduceMotion ? undefined : { rotate: [0, -12, 12, -8, 8, 0] }}
            transition={
              shouldReduceMotion
                ? undefined
                : { duration: 2.8, repeat: Infinity, repeatDelay: 2.2, ease: 'easeInOut' }
            }
            className="inline-flex drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]"
          >
            <Phone className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.25]" aria-hidden="true" />
          </motion.span>
        </span>
      </motion.a>

      {/* 3D Animated WhatsApp Button with Ambient Pulse Ring */}
      <motion.a
        href={`https://wa.me/${STORE_WHATSAPP_DIGITS}?text=${WHATSAPP_PREFILL}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.7, y: 24 }}
        animate={
          shouldReduceMotion
            ? { opacity: 1, scale: 1, y: 0 }
            : {
                opacity: 1,
                scale: 1,
                y: [0, -6, 0],
                rotateY: [0, -10, 10, 0],
                rotateX: [0, 6, -6, 0],
              }
        }
        transition={
          shouldReduceMotion
            ? { duration: 0.25 }
            : {
                opacity: { duration: 0.35, delay: 0.1 },
                scale: { duration: 0.35, delay: 0.1 },
                y: { duration: 3.1, repeat: Infinity, ease: 'easeInOut' },
                rotateY: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' },
                rotateX: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' },
              }
        }
        whileHover={
          shouldReduceMotion ? undefined : { scale: 1.14, rotateY: 14, rotateX: -8, y: -4 }
        }
        whileTap={shouldReduceMotion ? undefined : { scale: 0.94, y: 2 }}
        className="group relative flex items-center [transform-style:preserve-3d] cursor-pointer"
      >
        <span className="pointer-events-none hidden sm:inline-flex items-center mr-2.5 px-3 py-1 rounded-full bg-[#0F2A1F]/95 text-white text-[11px] font-semibold tracking-wide border border-[#4ADE80]/50 shadow-lg opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all whitespace-nowrap">
          Chat on WhatsApp
        </span>

        {!shouldReduceMotion && (
          <motion.span
            aria-hidden="true"
            animate={{ scale: [1, 1.38, 1.45], opacity: [0.55, 0.18, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
            className="pointer-events-none absolute right-0 w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#22C55E]"
          />
        )}

        <span className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#4ADE80] via-[#22C55E] to-[#15803D] text-white border border-[#BBF7D0]/80 shadow-[0_14px_26px_-6px_rgba(22,163,74,0.65),0_5px_0_#14532D,inset_0_2px_4px_rgba(255,255,255,0.6)] flex items-center justify-center">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2 top-1 h-2 rounded-full bg-gradient-to-b from-white/55 to-transparent"
          />
          <WhatsAppEmblem className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]" />
        </span>
      </motion.a>
    </div>
  );
}
