interface OrangeRibbonBackdropProps {
  variant?: 'default' | 'flipped';
}

/** Crisp white backdrop with full-clarity satin orange silk corner waves and double rounded border framing. */
export function OrangeRibbonBackdrop({ variant = 'default' }: OrangeRibbonBackdropProps) {
  const flipped = variant === 'flipped';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-0 overflow-hidden bg-white ${
        flipped ? '-scale-x-100' : ''
      }`}
    >
      {/* Crisp warm-pearl outer glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(52% 46% at 0% 0%, rgba(249, 115, 22, 0.14) 0%, rgba(255, 255, 255, 0) 70%), radial-gradient(58% 48% at 100% 100%, rgba(234, 88, 12, 0.14) 0%, rgba(255, 255, 255, 0) 72%)',
        }}
      />

      {/* Fine double rounded architectural border (sharp at every viewport size) */}
      <div
        className="absolute inset-3 sm:inset-5 rounded-[22px] sm:rounded-[28px] border border-[#EA580C]/28"
        style={{
          maskImage:
            'linear-gradient(135deg, transparent 8%, rgba(0,0,0,0.9) 24%, rgba(0,0,0,0.9) 76%, transparent 92%)',
          WebkitMaskImage:
            'linear-gradient(135deg, transparent 8%, rgba(0,0,0,0.9) 24%, rgba(0,0,0,0.9) 76%, transparent 92%)',
        }}
      />
      <div
        className="absolute inset-[17px] sm:inset-[26px] rounded-[18px] sm:rounded-[22px] border border-[#F58220]/18"
        style={{
          maskImage:
            'linear-gradient(135deg, transparent 10%, rgba(0,0,0,0.85) 26%, rgba(0,0,0,0.85) 74%, transparent 90%)',
          WebkitMaskImage:
            'linear-gradient(135deg, transparent 10%, rgba(0,0,0,0.85) 26%, rgba(0,0,0,0.85) 74%, transparent 90%)',
        }}
      />

      {/* Top-left glossy satin orange silk corner wave (true 16:9 aspect, feathered smoothly) */}
      <div
        className="absolute top-0 left-0 w-[min(92vw,840px)] aspect-[16/9]"
        style={{
          maskImage:
            'radial-gradient(ellipse 68% 68% at 8% 8%, #000 38%, rgba(0,0,0,0.65) 58%, transparent 82%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 68% 68% at 8% 8%, #000 38%, rgba(0,0,0,0.65) 58%, transparent 82%)',
        }}
      >
        <img
          src="/images/orange-ribbon-bg.jpg"
          alt=""
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-left-top contrast-[1.04] saturate-[1.08]"
        />
      </div>

      {/* Bottom-right glossy satin orange silk wave (true 16:9 aspect, feathered smoothly) */}
      <div
        className="absolute bottom-0 right-0 w-[min(98vw,940px)] aspect-[16/9]"
        style={{
          maskImage:
            'radial-gradient(ellipse 76% 70% at 92% 94%, #000 42%, rgba(0,0,0,0.72) 62%, transparent 86%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 76% 70% at 92% 94%, #000 42%, rgba(0,0,0,0.72) 62%, transparent 86%)',
        }}
      >
        <img
          src="/images/orange-ribbon-bg.jpg"
          alt=""
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-right-bottom contrast-[1.04] saturate-[1.08]"
        />
      </div>
    </div>
  );
}
