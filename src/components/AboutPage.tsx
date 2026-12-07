import { Award, Hammer, ShieldCheck, Sparkles, TreePine } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { ORIGINAL_COT_PHOTOS } from '../data/originalImages.ts';
import { ResilientImage } from './ResilientImage.tsx';

const HERO_IMAGE = '/src/assets/images/craft_wood_joinery_1795071999133.jpg';
const BED1_IMAGE = ORIGINAL_COT_PHOTOS[0].url;
const BED2_IMAGE = ORIGINAL_COT_PHOTOS[4].url;

const WORKSHOP_STATS = [
  { value: '1962', label: 'Founded in Pollachi' },
  { value: '100%', label: 'Solid Teak & Mahogany' },
  { value: '400 kg', label: 'Static Joint Load Test' },
  { value: '10 Yrs', label: 'Structural Warranty' },
];

const MILESTONES = [
  {
    year: '1962',
    title: 'The First Pollachi Yard',
    event: 'Founded in Pollachi by M. Subramaniam, a master carpenter trained in Chettinad joinery.',
  },
  {
    year: '1978',
    title: 'Kiln Seasoning Chambers',
    event: 'Expanded to Karaikudi workshop. Introduced kiln-seasoning chambers for all timber stock.',
  },
  {
    year: '1995',
    title: 'Tamil Nadu Timber Guild',
    event: 'Partnered with Tamil Nadu Timber Guild — 100% traceable sourcing of all hardwoods.',
  },
  {
    year: '2008',
    title: 'Signature Cot Standards',
    event: 'Standardized our signature cot models exclusively in Teak Wood and Mahogany Wood.',
  },
  {
    year: '2026',
    title: 'White-Glove Delivery',
    event: 'Launched white-glove Tamil Nadu & pan-India delivery. Same joinery. No veneers. Ever.',
  },
];

const TEAM = [
  {
    name: 'Karthik Subramaniam',
    role: 'Master Carpenter, 3rd Generation',
    note: 'Trained under his grandfather in wedged mortise and tenon at age 12.',
  },
  {
    name: 'Saranya Murugan',
    role: 'Timber Sourcing & Guild Relations',
    note: 'Personally inspects every kiln batch from Pollachi and Karaikudi suppliers.',
  },
  {
    name: 'Vignesh Palani',
    role: 'Quality & Load Testing',
    note: 'Oversees static load testing to 400 kg before any frame leaves the yard.',
  },
];

export function AboutPage() {
  const shouldReduceMotion = useReducedMotion();
  const fade = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true },
          transition: {
            duration: 0.55,
            delay,
            ease: 'easeOut' as import('motion/react').Easing,
          },
        };

  return (
    <div className="bg-[#FAF6EE]">
      {/* Cinematic Heritage Hero */}
      <section className="relative min-h-[420px] sm:min-h-[480px] flex items-end overflow-hidden bg-[#0E241B]">
        <ResilientImage
          src={HERO_IMAGE}
          alt="Craftsman working mortise and tenon joint"
          className="absolute inset-0 w-full h-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F17] via-[#0B1F17]/55 to-[#0B1F17]/20" />
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16">
          <motion.div
            {...fade()}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#143326]/90 border border-[#D4A14A]/60 text-[11px] font-semibold tracking-wider uppercase text-[#F5C56B] mb-4"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Since 1962 · Pollachi &amp; Karaikudi</span>
          </motion.div>

          <motion.h1
            {...fade(0.08)}
            className="font-serif text-4xl sm:text-6xl font-semibold text-white leading-[1.06] max-w-2xl"
          >
            Three generations.
            <br />
            <span className="text-[#F5C56B]">One honest craft.</span>
          </motion.h1>

          <motion.p
            {...fade(0.15)}
            className="mt-4 text-sm sm:text-base text-white/80 max-w-xl leading-relaxed"
          >
            Hand-planed solid Teak Wood and Mahogany Wood cots built with wedged mortise-and-tenon
            joinery — zero MDF, zero veneers, zero shortcuts.
          </motion.p>

          {/* Compact Stat Strip */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 max-w-3xl">
            {WORKSHOP_STATS.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-white/10 backdrop-blur-sm border border-[#D4A14A]/35 px-4 py-3"
              >
                <p className="font-sans text-xl sm:text-2xl font-extrabold text-[#F5C56B] tabular-nums">
                  {stat.value}
                </p>
                <p className="text-[11px] text-white/80 mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who We Are */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 py-16 sm:py-24">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <motion.div {...fade()} className="lg:col-span-5 space-y-5">
            <div>
              <p className="text-xs font-mono tracking-[0.2em] text-[#A6752A] uppercase mb-2">
                Who We Are
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#143326] leading-tight">
                A guild workshop, not a factory.
              </h2>
            </div>

            <blockquote className="rounded-2xl bg-white border border-[#E2CFA8] p-5 shadow-2xs">
              <p className="font-serif text-lg italic text-[#143326] leading-relaxed">
                &ldquo;If a joint needs a shortcut, we remake the timber.&rdquo;
              </p>
              <footer className="mt-2 text-xs font-semibold text-[#A6752A]">
                — M. Subramaniam, Founder (1962)
              </footer>
            </blockquote>
          </motion.div>

          <motion.div {...fade(0.1)} className="lg:col-span-7 space-y-4 text-sm sm:text-base text-[#4B4237] leading-relaxed">
            <p>
              Teak-In-Furnitures was founded in 1962 in Pollachi, Tamil Nadu, by M. Subramaniam —
              a master carpenter who had spent two decades perfecting wedged mortise-and-tenon
              joinery in the Chettinad tradition. Every frame reflects two things he believed in
              absolutely: seasoned heartwood, and honest joints.
            </p>
            <p>
              Three generations later, nothing essential has changed. We still season every log in
              our own kilns, hand-plane every rail to ±0.5 mm, and refuse to glue, screw, or veneer
              our way past a problem.
            </p>
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: TreePine, title: 'Kiln-Seasoned', sub: '14-step moisture control' },
                { icon: Hammer, title: 'Hand-Chiseled', sub: 'Wedged mortise & tenon' },
                { icon: ShieldCheck, title: 'Load Tested', sub: '400 kg static proof' },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl bg-white border border-[#E6DFD3] p-3.5 flex items-center gap-3"
                >
                  <span className="w-9 h-9 rounded-lg bg-[#FDF2DF] border border-[#EED9B3] flex items-center justify-center text-[#143326] shrink-0">
                    <item.icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#143326]">{item.title}</p>
                    <p className="text-[11px] text-[#57534E]">{item.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Crafted Frames Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pb-16 sm:pb-24">
        <div className="grid sm:grid-cols-2 gap-6">
          <motion.div
            {...fade()}
            className="group relative aspect-[4/3] rounded-3xl overflow-hidden border border-[#E2CFA8] bg-white shadow-sm"
          >
            <ResilientImage
              src={BED1_IMAGE}
              alt="Hand-carved Teak Wood diamond tuft cot"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#0E241B]/85 via-[#0E241B]/40 to-transparent text-white">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#F5C56B]">
                Karaikudi Carving
              </span>
              <p className="font-serif text-lg font-semibold">Hand-Chiseled Headboards</p>
            </div>
          </motion.div>

          <motion.div
            {...fade(0.1)}
            className="group relative aspect-[4/3] rounded-3xl overflow-hidden border border-[#E2CFA8] bg-white shadow-sm"
          >
            <ResilientImage
              src={BED2_IMAGE}
              alt="Solid hardwood slatted gallery cot"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#0E241B]/85 via-[#0E241B]/40 to-transparent text-white">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#F5C56B]">
                Pollachi Guild
              </span>
              <p className="font-serif text-lg font-semibold">Solid Teak &amp; Mahogany Frames</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Heritage Milestones Timeline */}
      <section className="bg-gradient-to-b from-[#143326] to-[#0D231A] py-16 sm:py-24 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-8 lg:px-12">
          <motion.div {...fade()} className="mb-12">
            <p className="text-xs font-mono tracking-[0.2em] text-[#F5C56B] uppercase mb-2">
              Our History
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold">Workshop Milestones</h2>
          </motion.div>

          <div className="relative border-l border-[#D4A14A]/40 pl-6 sm:pl-10 space-y-6">
            {MILESTONES.map((m, i) => (
              <motion.div
                key={m.year}
                {...fade(i * 0.07)}
                className="relative rounded-2xl bg-white/[0.06] border border-[#D4A14A]/25 p-5"
              >
                <div className="absolute -left-[31px] sm:-left-[47px] top-6 w-3.5 h-3.5 rounded-full border-2 border-[#F5C56B] bg-[#143326]" />
                <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F5C56B]/15 border border-[#F5C56B]/40 font-mono text-xs font-bold text-[#F5C56B]">
                    {m.year}
                  </span>
                  <h3 className="font-serif text-lg font-semibold text-white">{m.title}</h3>
                </div>
                <p className="text-sm text-white/75 leading-relaxed">{m.event}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Workshop Team */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-16 sm:py-24">
        <motion.div {...fade()} className="mb-10 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono tracking-[0.2em] text-[#A6752A] uppercase mb-2">
              The People
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#143326]">
              The Workshop Guild
            </h2>
          </div>
          <Award className="hidden sm:block w-8 h-8 text-[#D4A14A]" aria-hidden="true" />
        </motion.div>

        <div className="grid sm:grid-cols-3 gap-6">
          {TEAM.map((member, i) => (
            <motion.div
              key={member.name}
              {...fade(i * 0.08)}
              className="rounded-3xl bg-white border border-[#E2CFA8] p-6 sm:p-7 shadow-2xs hover:shadow-md transition-shadow"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#143326] text-[#F5C56B] flex items-center justify-center mb-5 font-serif text-xl font-bold">
                {member.name[0]}
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#143326]">{member.name}</h3>
              <p className="text-xs text-[#A6752A] font-semibold tracking-wide mt-0.5 mb-3">
                {member.role}
              </p>
              <p className="text-sm text-[#57534E] leading-relaxed">{member.note}</p>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
