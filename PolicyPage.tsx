import { ArrowLeft } from 'lucide-react';

export type PolicySlug = 'faq' | 'shipping-policy' | 'return-policy' | 'privacy-policy' | 'terms';

const POLICY_CONTENT: Record<
  PolicySlug,
  { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }
> = {
  faq: {
    title: 'Frequently Asked Questions',
    subtitle: 'Everything you need to know about ZEVRN drops, sizing, and Cash on Delivery.',
    sections: [
      {
        heading: 'Do you accept Cash on Delivery across India?',
        body: 'Yes. ZEVRN accepts Cash on Delivery exclusively across 19,000+ serviceable Indian pin codes. You pay only when your order arrives at your doorstep.',
      },
      {
        heading: 'How is ZEVRN streetwear sized?',
        body: 'Our hoodies, overshirts, and Supima tees are tailored with a structured boxy shoulder block. Order your true size for an effortless oversized fit.',
      },
      {
        heading: 'Can I cancel or exchange my order?',
        body: 'Orders can be cancelled directly from your Account page prior to dispatch, and unworn pieces can be exchanged within 7 days of delivery.',
      },
    ],
  },
  'shipping-policy': {
    title: 'Shipping Policy',
    subtitle: 'Express insured dispatch from our New Delhi fulfillment studio.',
    sections: [
      {
        heading: 'Processing & Dispatch',
        body: 'All Cash on Delivery orders are verified and dispatched within 24 business hours via BlueDart, Delhivery, or Xpressbees.',
      },
      {
        heading: 'Delivery Timelines & Fees',
        body: 'Orders above ₹2,999 qualify for complimentary shipping pan-India. Standard COD shipping under ₹2,999 is ₹149. Delivery takes 2–5 business days depending on city.',
      },
    ],
  },
  'return-policy': {
    title: 'Return & Exchange Policy',
    subtitle: 'Simple 7-day size exchange & doorstep inspection support.',
    sections: [
      {
        heading: 'Eligibility',
        body: 'Garments must be unworn, unwashed, and returned with original ZEVRN woven hangtags and archive packaging within 7 days of delivery.',
      },
      {
        heading: 'Initiating an Exchange',
        body: 'Message 7838990698 on WhatsApp or email support@zevrn.in with your Order ID (ZEV-XXXXXX) to schedule reverse pickup within 48 hours.',
      },
    ],
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    subtitle: 'How ZEVRN protects your account and delivery details.',
    sections: [
      {
        heading: 'Data We Collect',
        body: 'We collect only the contact details, shipping address, and order preferences required to fulfill Cash on Delivery orders and manage your customer account.',
      },
      {
        heading: 'Security Standards',
        body: 'Customer passwords are salted and scrypt-hashed on our server. ZEVRN never collects or stores card numbers or online banking credentials.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: 'Terms governing purchases and use of zevrn.in.',
    sections: [
      {
        heading: 'Cash on Delivery Verification',
        body: 'ZEVRN reserves the right to verify COD orders via WhatsApp or phone call prior to dispatch to protect limited capsule inventory.',
      },
      {
        heading: 'Pricing & Availability',
        body: 'All prices are listed in Indian Rupees (INR) inclusive of applicable GST. Capsule runs are numbered and subject to real-time size stock availability.',
      },
    ],
  },
};

export function PolicyPage({
  slug,
  onBack,
}: {
  slug: PolicySlug;
  onBack: () => void;
}) {
  const doc = POLICY_CONTENT[slug] || POLICY_CONTENT.faq;

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 pb-24 md:pb-16 space-y-8 zevrn-page-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#747C6D] dark:text-[#A5AA91] hover:text-[#172820] dark:hover:text-[#F8F6F0]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Store</span>
      </button>

      <div className="border-b border-[#D7D1C4] dark:border-[#2D4035] pb-6">
        <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">ZEVRN Policy</p>
        <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-2">
          {doc.title}
        </h1>
        <p className="text-sm text-[#747C6D] dark:text-[#A5AA91] mt-2">{doc.subtitle}</p>
      </div>

      <div className="space-y-6">
        {doc.sections.map((sec) => (
          <section
            key={sec.heading}
            className="p-6 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-2"
          >
            <h2 className="font-display text-xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
              {sec.heading}
            </h2>
            <p className="text-sm text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
