import { useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Send,
  Sparkles,
} from 'lucide-react';
import { storeApi } from '../lib/storeApi.ts';
import { ResilientImage } from './ResilientImage.tsx';

const HERO_BANNER_IMAGE = '/src/assets/images/Warm%20Minimalist%20Sunlit%20Showroom%20with%20Textured%20Rug.png';

const OFFICES = [
  {
    id: 'chennai',
    city: 'Chennai Showroom',
    tag: 'Teak in Furnitures',
    address: 'Near Mizan Multispeciality Hospital, Surapet, Chennai, Puthagaram, Tamil Nadu 600066',
    phone: '09342922044',
    email: 'support@drwellmattress.com',

    mapQuery: 'Teak in Furnitures, Near Mizan Multispeciality Hospital, Surapet, Chennai, Tamil Nadu 600066',
    embedUrl:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3910.6012964863185!2d80.1870634!3d13.143067100000001!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3a5263443495c989%3A0xaed1fd4679ec3942!2sTeak%20in%20Furnitures!5e1!3m2!1sen!2sin!4v1796709208676!5m2!1sen!2sin',
  },
] as const;

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitResult, setSubmitResult] = useState<{
    id: string;
    recipient: string;
    emailSent: boolean;
    mailtoHref: string;
  } | null>(null);
  const [activeMapId, setActiveMapId] = useState<'chennai'>('chennai');
  const shouldReduceMotion = useReducedMotion();

  const fade = (delay = 0) =>
    shouldReduceMotion
      ? {}
      : {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true },
        transition: {
          duration: 0.5,
          delay,
          ease: 'easeOut' as import('motion/react').Easing,
        },
      };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const trimmedMessage = message.trim();
    try {
      const res = await storeApi.submitContactEnquiry({
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone || undefined,
        message: trimmedMessage,
      });
      const subject = encodeURIComponent(`Website Enquiry (${res.id}) from ${trimmedName}`);
      const body = encodeURIComponent(
        `Reference: ${res.id}\nName: ${trimmedName}\nEmail: ${trimmedEmail}\nPhone: ${trimmedPhone || 'Not provided'}\n\nMessage:\n${trimmedMessage}`
      );
      setSubmitResult({
        id: res.id,
        recipient: res.recipient,
        emailSent: res.emailSent,
        mailtoHref: `mailto:${res.recipient}?subject=${subject}&body=${body}`,
      });
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeOffice = OFFICES.find((o) => o.id === activeMapId) || OFFICES[0];
  const embedMapSrc =
    activeOffice.embedUrl ||
    `https://maps.google.com/maps?q=${encodeURIComponent(activeOffice.mapQuery)}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
  const externalMapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activeOffice.mapQuery)}`;

  return (
    <div className="bg-[#FAF6EE]">
      {/* Contact Hero Banner */}
      <section className="relative overflow-hidden bg-[#0E241B] text-white">
        <ResilientImage
          src={HERO_BANNER_IMAGE}
          alt="Teak-In-Furnitures Workshop Showroom"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1F17]/95 via-[#143326]/85 to-[#0B1F17]/75" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-14 sm:py-20">
          <motion.div
            {...fade()}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#143326]/90 border border-[#D4A14A]/60 text-[11px] font-semibold tracking-wider uppercase text-[#F5C56B] mb-4"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tamil Nadu Workshops &amp; Studio</span>
          </motion.div>

          <motion.h1
            {...fade(0.08)}
            className="font-serif text-4xl sm:text-6xl font-semibold leading-[1.08] max-w-2xl"
          >
            Visit the workshop, or{' '}
            <span className="text-[#F5C56B]">write to our craftsmen.</span>
          </motion.h1>

          <motion.p
            {...fade(0.15)}
            className="mt-4 text-sm sm:text-base text-white/75 max-w-xl leading-relaxed"
          >
            Custom cot dimensions, Teak vs Mahogany guidance, or showroom visits in Surapet,
            Chennai — we answer every enquiry personally within one business day.
          </motion.p>

          <div className="mt-7 flex flex-wrap gap-3">
            {OFFICES.map((o) => (
              <a
                key={o.id}
                href={`tel:${o.phone.replace(/\s/g, '')}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-[#D4A14A]/45 text-xs font-semibold text-white transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#F5C56B]" aria-hidden="true" />
                <span>
                  {o.city}: {o.phone}
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Main Contact Grid: Form + Workshops */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left: Enquiry Form Card */}
          <motion.div
            {...fade()}
            className="lg:col-span-6 rounded-3xl bg-white border border-[#E2CFA8] p-6 sm:p-8 shadow-sm"
          >
            <div className="mb-6">
              <p className="text-xs font-mono tracking-[0.18em] text-[#A6752A] uppercase mb-1">
                Direct Message
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#143326]">
                Send an Enquiry
              </h2>
            </div>

            {submitResult ? (
              <div className="p-6 rounded-2xl bg-[#F0FFF4] border border-[#86EFAC] space-y-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#15803D]">
                      {submitResult.emailSent
                        ? 'Enquiry sent to our team!'
                        : 'Enquiry logged with our studio!'}
                    </p>
                    <p className="text-xs font-mono text-[#166534]">
                      Reference: {submitResult.id} · Recipient: {submitResult.recipient}
                    </p>
                    <p className="text-sm text-[#166534]">
                      {submitResult.emailSent
                        ? `Your message has been delivered to ${submitResult.recipient}. We will respond within one business day.`
                        : `Your enquiry is saved (server SMTP/Resend relay is not configured yet). You can also send it directly via your email app below or call 09342922044.`}
                    </p>
                    {!submitResult.emailSent && (
                      <div className="pt-1">
                        <a
                          href={submitResult.mailtoHref}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#143326] text-white text-xs font-semibold hover:bg-[#1E4735] transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5 text-[#F5C56B]" aria-hidden="true" />
                          <span>Send via Email App ({submitResult.recipient})</span>
                        </a>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmitResult(null)}
                  className="text-xs font-semibold text-[#143326] underline cursor-pointer"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                      Full name <span aria-hidden="true" className="text-[#B91C1C]">*</span>
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your Name"
                      className="w-full h-11 px-4 rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] text-sm focus:bg-white focus:outline-none focus:border-[#143326] transition-colors"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                      Phone number
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Your Phone Number"
                      className="w-full h-11 px-4 rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] text-sm focus:bg-white focus:outline-none focus:border-[#143326] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                    Email address <span aria-hidden="true" className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your Email Address"
                    className="w-full h-11 px-4 rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] text-sm focus:bg-white focus:outline-none focus:border-[#143326] transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-semibold text-[#18181B] mb-1.5">
                    Message <span aria-hidden="true" className="text-[#B91C1C]">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us about the cot you have in mind — size, Teak or Mahogany, delivery location…"
                    className="w-full px-4 py-3 rounded-xl border border-[#E6DFD3] bg-[#FAFAF8] text-sm focus:bg-white focus:outline-none focus:border-[#143326] transition-colors resize-none"
                  />
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-xl bg-[#143326] text-white text-sm font-semibold hover:bg-[#1E4735] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#F5C56B]" aria-hidden="true" />
                  <span>{submitting ? 'Sending Enquiry…' : 'Send Enquiry'}</span>
                </button>
              </form>
            )}
          </motion.div>

          {/* Right: Workshop Cards & FAQs */}
          <div className="lg:col-span-6 space-y-5">
            <div className="grid sm:grid-cols-2 lg:grid-cols-1 gap-5">
              {OFFICES.map((office, i) => {
                const isSelected = activeMapId === office.id;
                return (
                  <motion.div
                    key={office.city}
                    {...fade(i * 0.08)}
                    className={`rounded-3xl border p-6 transition-all ${isSelected
                      ? 'bg-white border-[#D4A14A] shadow-sm'
                      : 'bg-white/90 border-[#E2CFA8]'
                      }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#A6752A]">
                          {office.tag}
                        </span>
                        <h3 className="font-serif text-xl font-semibold text-[#143326]">
                          {office.city}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveMapId(office.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${isSelected
                          ? 'bg-[#143326] text-[#F5C56B]'
                          : 'bg-[#FAF6EE] text-[#143326] border border-[#E2CFA8] hover:bg-[#F3ECE1]'
                          }`}
                      >
                        {isSelected ? 'Viewing on Map' : 'Show on Map'}
                      </button>
                    </div>

                    <div className="space-y-2.5 text-sm text-[#57534E]">
                      <div className="flex items-start gap-2.5">
                        <MapPin className="w-4 h-4 text-[#C9924A] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{office.address}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Phone className="w-4 h-4 text-[#C9924A] shrink-0" aria-hidden="true" />
                        <a
                          href={`tel:${office.phone.replace(/\s/g, '')}`}
                          className="font-medium text-[#143326] hover:underline"
                        >
                          {office.phone}
                        </a>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Mail className="w-4 h-4 text-[#C9924A] shrink-0" aria-hidden="true" />
                        <a href={`mailto:${office.email}`} className="hover:text-[#143326]">
                          {office.email}
                        </a>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Location Map Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pb-16 sm:pb-24">
        <div className="rounded-3xl bg-white border border-[#E2CFA8] overflow-hidden shadow-sm">
          <div className="px-6 py-4 bg-[#FAF6EE] border-b border-[#E2CFA8] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#A6752A]">
                Find Us in Tamil Nadu
              </p>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#143326]">
                {activeOffice.city} Map
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {OFFICES.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setActiveMapId(o.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${activeMapId === o.id
                    ? 'bg-[#143326] text-white'
                    : 'bg-white border border-[#E2CFA8] text-[#143326] hover:bg-[#F3ECE1]'
                    }`}
                >
                  {o.city}
                </button>
              ))}
              <a
                href={externalMapHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5C56B] text-[#143326] text-xs font-bold hover:bg-[#F9E39E] transition-colors"
              >
                <span>Open in Maps</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="w-full h-[320px] sm:h-[400px] bg-[#F3ECE1]">
            <iframe
              title={`${activeOffice.city} Location Map`}
              src={embedMapSrc}
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              className="w-full h-full border-0"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
