import { useState } from 'react';
import { CheckCircle2, ChevronDown, Instagram, Mail, MessageCircle } from 'lucide-react';
import type { StoreConfig } from '../types/zevrn';
import { submitApiContact } from '../services/apiClient';
import {
  buildWhatsAppUrl,
  ZEVRN_INSTAGRAM,
  ZEVRN_PHONE_DISPLAY,
  ZEVRN_SUPPORT_EMAIL,
} from '../utils/commerce';

const FAQS = [
  {
    q: 'How does Cash on Delivery (COD) work?',
    a: 'ZEVRN operates exclusively on Cash on Delivery across India. Place your order without entering any card or online payment details, and pay in cash when the parcel reaches your doorstep.',
  },
  {
    q: 'How long does pan-India delivery take?',
    a: 'Orders are confirmed within hours and dispatched within 24 hours. Metro cities receive delivery in 2–3 business days; rest of India takes 3–5 business days.',
  },
  {
    q: 'What if my size does not fit cleanly?',
    a: 'Every unworn piece with original tags qualifies for a complimentary 7-day size exchange. Reach out via WhatsApp 7838990698 or our Account page to schedule doorstep pickup.',
  },
  {
    q: 'How do I choose between streetwear sizes XS–XXL?',
    a: 'Our streetwear hoodies and tees use a boxy dropped-shoulder cut. Stay true to size for the intended relaxed architectural drape, or size down for a closer shoulder line.',
  },
];

interface ContactPageProps {
  storeConfig: StoreConfig;
}

export function ContactPage({ storeConfig }: ContactPageProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Sizing & Fit Inquiry');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const supportEmail = storeConfig.contactEmail || ZEVRN_SUPPORT_EMAIL;
  const phoneDisplay = storeConfig.contactPhone || ZEVRN_PHONE_DISPLAY;
  const igHandle = storeConfig.instagramHandle || ZEVRN_INSTAGRAM;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await submitApiContact({ fullName, email, phone, subject, message });
      setSubmittedId(res.submission.id);
      setFullName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 pb-24 md:pb-16 space-y-16 zevrn-page-enter">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#B49A75] font-semibold">
              Client Concierge
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-2">
              Contact ZEVRN
            </h1>
            <p className="text-sm text-[#747C6D] dark:text-[#A5AA91] mt-3 leading-relaxed">
              Questions on sizing, tailored alterations, Cash on Delivery dispatch, or custom capsule
              requests? Reach our New Delhi studio directly.
            </p>
          </div>

          <div className="space-y-3">
            <a
              href={`mailto:${supportEmail}`}
              className="flex items-center gap-3 p-4 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] hover:border-[#172820] transition-colors"
            >
              <Mail className="w-4 h-4 text-[#B49A75]" />
              <div>
                <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">Support Email</p>
                <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">{supportEmail}</p>
              </div>
            </a>

            <a
              href={buildWhatsAppUrl('Hi ZEVRN concierge, I have a question.')}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] hover:border-[#172820] transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#B49A75]" />
              <div>
                <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">WhatsApp &amp; Phone Concierge</p>
                <p className="text-sm font-semibold font-mono-num text-[#172820] dark:text-[#F8F6F0]">
                  +91 {phoneDisplay}
                </p>
              </div>
            </a>

            <a
              href="https://instagram.com/zevrn.in"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] hover:border-[#172820] transition-colors"
            >
              <Instagram className="w-4 h-4 text-[#B49A75]" />
              <div>
                <p className="text-xs text-[#747C6D] dark:text-[#A5AA91]">Instagram</p>
                <p className="text-sm font-semibold text-[#172820] dark:text-[#F8F6F0]">{igHandle}</p>
              </div>
            </a>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] p-6 sm:p-10">
          {submittedId ? (
            <div className="py-10 space-y-4">
              <CheckCircle2 className="w-8 h-8 text-[#172820] dark:text-[#A5AA91]" />
              <h2 className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
                Inquiry Received
              </h2>
              <p className="text-sm text-[#252A26]/85 dark:text-[#E8E0D1]">
                Reference <span className="font-mono-num font-semibold">{submittedId}</span> has been
                logged with our studio team. We reply within 4 business hours.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedId(null)}
                className="px-6 py-3 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold hover:bg-[#1F362B]"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0] mb-2">
                Send a Message
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cnt-name" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="cnt-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] placeholder:text-[#747C6D] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cnt-email" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                    Email
                  </label>
                  <input
                    id="cnt-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] placeholder:text-[#747C6D] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cnt-phone" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                    Mobile Number (Optional)
                  </label>
                  <input
                    id="cnt-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] placeholder:text-[#747C6D] text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label htmlFor="cnt-subject" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                    Topic
                  </label>
                  <select
                    id="cnt-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] text-sm"
                  >
                    <option>Sizing &amp; Fit Inquiry</option>
                    <option>COD Order Support</option>
                    <option>Exchange / Return Request</option>
                    <option>Press &amp; Styling Collaboration</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cnt-message" className="block text-xs font-semibold text-[#252A26] dark:text-[#E8E0D1] mb-1.5">
                  Message
                </label>
                <textarea
                  id="cnt-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share your height/chest measurements, Order ID, or question..."
                  className="w-full px-3.5 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#0E1813] text-[#252A26] dark:text-[#F8F6F0] placeholder:text-[#747C6D] text-sm"
                />
              </div>

              {error && <p className="text-xs text-red-700 dark:text-red-400 font-medium">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 min-h-[48px] bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] transition-colors disabled:opacity-50"
              >
                {submitting ? 'Sending...' : 'Send Inquiry'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* FAQ Accordion */}
      <section className="pt-10 border-t border-[#D7D1C4] dark:border-[#2D4035]">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0] mb-6">
          Frequently Asked Questions
        </h2>
        <div className="divide-y divide-[#D7D1C4] dark:divide-[#2D4035] border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C]">
          {FAQS.map((item, idx) => {
            const open = openFaqIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(open ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-[#172820] dark:text-[#F8F6F0]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#747C6D] transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </button>
                {open && (
                  <p className="px-6 pb-5 text-sm text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
