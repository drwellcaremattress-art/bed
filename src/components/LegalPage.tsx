import { ArrowLeft, ShieldCheck } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | 'warranty';

interface LegalPageProps {
  doc: LegalDocType;
  onBack: () => void;
}

const LEGAL_CONTENT: Record<
  LegalDocType,
  { eyebrow: string; title: string; updated: string; sections: Array<{ heading: string; body: string }> }
> = {
  privacy: {
    eyebrow: 'Legal & Privacy',
    title: 'Privacy Policy',
    updated: 'Effective November 2026',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'Teak-In-Furnitures collects only the details needed to craft, deliver, and assemble your solid wood cot: your name, phone number, email address, Tamil Nadu / India delivery address, and order history.',
      },
      {
        heading: 'How We Use Your Data',
        body: 'Your contact and address information is used solely for workshop dispatch scheduling, carpenter assembly coordination, GST invoicing, and warranty support. We never sell or rent customer data.',
      },
      {
        heading: 'Payments & Security',
        body: 'Online Card and UPI payments are processed via PCI-DSS compliant payment gateways (Razorpay). We never store raw card numbers or CVV codes on our servers.',
      },
    ],
  },
  terms: {
    eyebrow: 'Terms of Sale',
    title: 'Terms & Conditions',
    updated: 'Effective November 2026',
    sections: [
      {
        heading: 'Solid Timber Craftsmanship',
        body: 'All 15 Teak-In-Furnitures cot models are handcrafted from natural seasoned Teak Wood and Mahogany Wood. Natural variations in grain pattern and heartwood tone are hallmarks of authentic solid timber.',
      },
      {
        heading: 'Lead Time & Delivery',
        body: 'Standard workshop lead time is 7–14 days depending on the model and seasoning batch. Complimentary white-glove delivery and carpenter assembly apply across Tamil Nadu on orders above ₹50,000.',
      },
      {
        heading: 'Cancellations & Modifications',
        body: 'Orders may be cancelled or size-modified within 48 hours of placement before timber milling begins. Custom-sized frames cannot be cancelled once joinery cutting has started.',
      },
    ],
  },
  warranty: {
    eyebrow: 'Heirloom Guarantee',
    title: '25-Year Structural Warranty & Returns',
    updated: 'Effective November 2026',
    sections: [
      {
        heading: '25-Year Joinery & Timber Warranty',
        body: 'Every Teak-In-Furnitures solid wood cot frame carries a 25-year structural warranty against mortise-and-tenon joint failure, splitting of seasoned heartwood rails, and borer/termite damage.',
      },
      {
        heading: '7-Day Inspection & Return Window',
        body: 'If a frame arrives with transit damage or dimensional mismatch against your confirmed order, our Pollachi or Karaikudi guild carpenters will repair or replace the component at zero cost within 7 days of delivery.',
      },
      {
        heading: 'How to Claim',
        body: 'Email your order number (e.g., TIF-1041) and photos to pollachi@teakinfurnitures.in or call +91 94430 00011.',
      },
    ],
  },
};

export function LegalPage({ doc, onBack }: LegalPageProps) {
  const content = LEGAL_CONTENT[doc];

  return (
    <section className="bg-[#FAF6EE] min-h-[75vh] py-12 sm:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143326] hover:text-[#C9924A] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to store
        </button>

        <div className="rounded-3xl bg-white border border-[#E2CFA8] p-6 sm:p-10 shadow-2xs space-y-6">
          <div className="border-b border-[#F3ECE1] pb-5">
            <p className="text-xs font-mono tracking-[0.2em] text-[#7A6348] uppercase">
              {content.eyebrow}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#18181B] mt-2">
              {content.title}
            </h1>
            <p className="text-xs text-[#57534E] mt-1">{content.updated}</p>
          </div>

          <div className="space-y-6">
            {content.sections.map((sec) => (
              <div key={sec.heading}>
                <h2 className="font-serif text-xl font-semibold text-[#143326] mb-1.5">
                  {sec.heading}
                </h2>
                <p className="text-sm text-[#57534E] leading-relaxed">{sec.body}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#F3ECE1] flex items-center gap-2 text-xs text-[#143326] font-medium">
            <ShieldCheck className="w-4 h-4 text-[#C9924A]" aria-hidden="true" />
            <span>Teak-In-Furnitures · Pollachi &amp; Karaikudi Timber Guild</span>
          </div>
        </div>
      </div>
    </section>
  );
}
