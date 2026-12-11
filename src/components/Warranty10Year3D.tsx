import { useState, type MouseEvent } from 'react';
import { Award, CheckCircle2, Hammer, ShieldCheck, Sparkles, TreePine } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';

interface Warranty10Year3DProps {
  productName: string;
  woodSpecies?: string;
  warrantyYears?: number;
}

const COVERAGE_PILLARS_10 = [
  {
    icon: TreePine,
    title: 'Kiln-Seasoned Heartwood',
    detail: '100% solid timber — protected against cracking, warping, or veneer peel.',
  },
  {
    icon: Hammer,
    title: 'Mortise & Tenon Joinery',
    detail: 'Zero metal screw fatigue; lifetime rigid frame geometry & anti-squeak lock.',
  },
  {
    icon: Award,
    title: 'Free Guild Carpenter Visit',
    detail: 'On-site structural repair or joint re-wedging across Tamil Nadu for 10 years.',
  },
];

const COVERAGE_PILLARS_5 = [
  {
    icon: TreePine,
    title: '4"×4" PH Top & 4"×3" Legs',
    detail: 'Heavy corner leg construction protected against structural splitting or loosening for 5 years.',
  },
  {
    icon: Hammer,
    title: 'PH Top & Joinery Lock',
    detail: 'Precision-fitted rails and multi-bar support for rigid everyday frame stability.',
  },
  {
    icon: Award,
    title: '5-Year Guild Support',
    detail: 'On-site structural inspection and joint servicing across Tamil Nadu for 5 years.',
  },
];

export function Warranty10Year3D({
  productName,
  woodSpecies,
  warrantyYears = 10,
}: Warranty10Year3DProps) {
  const isFiveYear = warrantyYears === 5;
  const pillars = isFiveYear ? COVERAGE_PILLARS_5 : COVERAGE_PILLARS_10;
  const yearLabel = isFiveYear ? '05' : '10';
  const shouldReduceMotion = useReducedMotion();
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50 });

  const handleMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (shouldReduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rotateX: (0.5 - ny) * 14,
      rotateY: (nx - 0.5) * 18,
      glowX: nx * 100,
      glowY: ny * 100,
    });
  };

  const resetTilt = () => setTilt({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50 });

  return (
    <section
      aria-label="10-Year Structural Timber Warranty"
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
      className="mt-12 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B2017] via-[#123325] to-[#081711] border border-[#D4A14A]/45 text-white p-6 sm:p-8 lg:p-10 shadow-[0_24px_60px_-20px_rgba(10,30,21,0.55)]"
    >
      {/* Dynamic cursor specular glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(520px circle at ${tilt.glowX}% ${tilt.glowY}%, rgba(245, 197, 107, 0.16), transparent 65%)`,
        }}
      />

      {/* Subtle architectural grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #F5C56B 1px, transparent 1px), linear-gradient(to bottom, #F5C56B 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* LEFT: Interactive 3D Layered Gold Emblem Stage */}
        <div
          className="lg:col-span-5 flex items-center justify-center py-4"
          style={{ perspective: '1100px' }}
        >
          <motion.div
            animate={
              shouldReduceMotion
                ? {}
                : {
                    rotateX: tilt.rotateX,
                    rotateY: tilt.rotateY,
                    y: [0, -6, 0],
                  }
            }
            transition={{
              rotateX: { type: 'spring', stiffness: 180, damping: 18 },
              rotateY: { type: 'spring', stiffness: 180, damping: 18 },
              y: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' },
            }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center select-none"
          >
            {/* Outer Orbital Dashed Ring (Depth Z = -18px) */}
            <motion.div
              aria-hidden="true"
              animate={shouldReduceMotion ? {} : { rotate: 360 }}
              transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
              style={{ transform: 'translateZ(-18px)' }}
              className="absolute inset-0 rounded-full border border-dashed border-[#D4A14A]/45"
            />

            {/* Counter-Rotating Precision Gauge Ring (Depth Z = 10px) */}
            <motion.div
              aria-hidden="true"
              animate={shouldReduceMotion ? {} : { rotate: -360 }}
              transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
              style={{ transform: 'translateZ(10px)' }}
              className="absolute inset-4 rounded-full border-2 border-[#F5C56B]/30 shadow-[inset_0_0_25px_rgba(212,161,74,0.18)]"
            >
              <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#F5C56B] shadow-[0_0_12px_#F5C56B]" />
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#D4A14A]" />
            </motion.div>

            {/* Core 3D Emerald & Brushed Gold Crest (Depth Z = 36px) */}
            <div
              style={{ transform: 'translateZ(36px)' }}
              className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-gradient-to-br from-[#1B4A35] via-[#0F2A1F] to-[#081711] border-2 border-[#F5C56B]/85 shadow-[0_20px_50px_rgba(0,0,0,0.65),inset_0_2px_18px_rgba(245,197,107,0.28)] flex flex-col items-center justify-center overflow-hidden text-center px-3"
            >
              {/* Sweeping Metallic Light Glint */}
              {!shouldReduceMotion && (
                <motion.div
                  aria-hidden="true"
                  animate={{ x: ['-160%', '220%'] }}
                  transition={{ duration: 3.6, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-y-0 w-14 bg-gradient-to-r from-transparent via-[#F5C56B]/30 to-transparent skew-x-[-24deg]"
                />
              )}

              <ShieldCheck className="w-6 h-6 text-[#F5C56B] mb-0.5 drop-shadow" aria-hidden="true" />
              <span className="font-sans text-6xl sm:text-[4.25rem] font-extrabold tracking-tight tabular-nums lining-nums leading-none bg-gradient-to-b from-[#FFF3C4] via-[#F5C56B] to-[#C2852C] bg-clip-text text-transparent drop-shadow-[0_4px_12px_rgba(212,161,74,0.4)]">
                {warrantyYears}
              </span>
              <span className="mt-1 font-sans text-[11px] font-bold tracking-[0.22em] uppercase text-[#F5C56B]">
                YEAR WARRANTY
              </span>
              <span className="mt-1.5 px-2.5 py-0.5 rounded-full bg-[#F5C56B]/15 border border-[#F5C56B]/40 font-sans text-[9px] font-semibold tracking-wider uppercase text-white/90">
                {isFiveYear ? 'Hybrid Leg Seal' : 'Structural Seal'}
              </span>
            </div>

            {/* Floating 3D Satellite Pill: Top Left (Depth Z = 54px) */}
            <motion.div
              animate={shouldReduceMotion ? {} : { y: [0, -5, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transform: 'translateZ(54px)' }}
              className="absolute top-3 -left-2 sm:left-0 px-3 py-1.5 rounded-full bg-[#143326]/95 border border-[#F5C56B]/60 shadow-lg flex items-center gap-1.5 text-[10px] font-bold text-[#F5C56B]"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
              <span>Termite Proof</span>
            </motion.div>

            {/* Floating 3D Satellite Pill: Bottom Right (Depth Z = 58px) */}
            <motion.div
              animate={shouldReduceMotion ? {} : { y: [0, 5, 0] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              style={{ transform: 'translateZ(58px)' }}
              className="absolute bottom-3 -right-2 sm:right-0 px-3 py-1.5 rounded-full bg-[#143326]/95 border border-[#F5C56B]/60 shadow-lg flex items-center gap-1.5 text-[10px] font-bold text-white"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5C56B]" aria-hidden="true" />
              <span>Zero Squeak</span>
            </motion.div>
          </motion.div>
        </div>

        {/* RIGHT: Editorial Coverage Details */}
        <div className="lg:col-span-7 space-y-5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono tracking-[0.22em] uppercase text-[#F5C56B] mb-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Teak-In-Furnitures Heirloom Guarantee
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-[2.15rem] font-semibold text-white leading-tight">
              {warrantyYears}-Year {isFiveYear ? 'Hybrid Frame' : 'Solid Timber'} Structural Warranty on {productName}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-white/75 leading-relaxed max-w-2xl">
              {isFiveYear
                ? `Every ${productName} hybrid cot frame is backed by our written 5-year Tamil Nadu Guild warranty covering 4" × 4" PH top & 4" × 3" leg posts, side rails, and structural integrity.`
                : `Every ${woodSpecies || 'solid hardwood'} cot frame is backed by our written 10-year Tamil Nadu Guild warranty covering timber joints, rails, corner legs, and structural load integrity.`}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/[0.06] border border-[#D4A14A]/30 p-3.5 space-y-1.5 backdrop-blur-xs"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#F5C56B]/15 border border-[#F5C56B]/40 text-[#F5C56B] flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="text-xs font-bold text-white">{item.title}</p>
                  <p className="text-[11px] text-white/70 leading-snug">{item.detail}</p>
                </div>
              );
            })}
          </div>

          {/* Interactive Warranty Timeline Bar */}
          <div className="pt-1 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#F5C56B]">
              <span>YEAR 01 · GUILD DELIVERY</span>
              <span>YEAR {yearLabel} · STRUCTURAL PROMISE</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden p-0.5">
              <motion.div
                initial={shouldReduceMotion ? { width: '100%' } : { width: '0%' }}
                whileInView={{ width: '100%' }}
                viewport={{ once: true }}
                transition={{ duration: 1.4, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-[#D4A14A] via-[#F5C56B] to-[#FFF3C4]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
