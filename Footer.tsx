import { Instagram, Lock, Mail, MessageCircle, Moon, Sun } from 'lucide-react';
import type { AppRoute } from './Header';
import type { StoreConfig } from '../types/zevrn';
import {
  buildWhatsAppUrl,
  ZEVRN_INSTAGRAM,
  ZEVRN_PHONE_DISPLAY,
  ZEVRN_SUPPORT_EMAIL,
} from '../utils/commerce';

interface FooterProps {
  darkMode: boolean;
  storeConfig?: StoreConfig;
  onToggleTheme: () => void;
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ darkMode, storeConfig, onToggleTheme, onNavigate }: FooterProps) {
  const email = storeConfig?.contactEmail || ZEVRN_SUPPORT_EMAIL;
  const phone = storeConfig?.contactPhone || ZEVRN_PHONE_DISPLAY;
  const igHandle = storeConfig?.instagramHandle || ZEVRN_INSTAGRAM;
  const igUrl = storeConfig?.instagramUrl || 'https://instagram.com/zevrn.in';
  const footerTagline = storeConfig?.footerTagline || 'WEAR THE VIBE.';
  const footerDesc =
    storeConfig?.footerDescription ||
    'Redefining everyday streetwear in heavyweight combed cotton and utility silhouettes. Cash on Delivery across India.';

  return (
    <>
      <footer className="bg-[#172820] text-[#F8F6F0] border-t border-white/12 pb-20 md:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <p className="font-display text-3xl font-semibold uppercase tracking-[0.22em] text-[#F8F6F0]">
              ZEVRN
            </p>
            <p className="text-xs uppercase tracking-[0.22em] text-[#B49A75] font-medium">
              {footerTagline}
            </p>
            <p className="text-sm text-[#E8E0D1]/85 max-w-sm leading-relaxed">{footerDesc}</p>
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href={igUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 border border-white/20 text-xs font-medium text-[#F8F6F0] hover:border-[#B49A75] hover:bg-white/5 transition-colors"
              >
                <Instagram className="w-3.5 h-3.5 text-[#B49A75]" />
                <span>{igHandle}</span>
              </a>
              <a
                href={buildWhatsAppUrl('Hi ZEVRN team, I have a question about sizing or an order.')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3.5 py-2 border border-white/20 text-xs font-medium text-[#F8F6F0] hover:border-[#B49A75] hover:bg-white/5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#B49A75]" />
                <span>{phone}</span>
              </a>
              <a
                href={`mailto:${email}`}
                className="inline-flex items-center gap-2 px-3.5 py-2 border border-white/20 text-xs font-medium text-[#F8F6F0] hover:border-[#B49A75] hover:bg-white/5 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#B49A75]" />
                <span>{email}</span>
              </a>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3 text-sm">
            <p className="text-xs uppercase tracking-[0.18em] text-[#A5AA91] font-semibold">
              Shop
            </p>
            <ul className="space-y-2.5 text-[#E8E0D1]/90 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'shop', category: 'all' })}
                  className="hover:text-white transition-colors"
                >
                  Shop All
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'shop', category: 'all', filter: 'new' })}
                  className="hover:text-white transition-colors"
                >
                  New Arrivals
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'shop', category: 'streetwear' })}
                  className="hover:text-white transition-colors"
                >
                  Streetwear Capsules
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'shop', category: 'suits' })}
                  className="hover:text-white transition-colors"
                >
                  Outerwear &amp; Utility
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3 text-sm">
            <p className="text-xs uppercase tracking-[0.18em] text-[#A5AA91] font-semibold">
              Brand &amp; Support
            </p>
            <ul className="space-y-2.5 text-[#E8E0D1]/90 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'about' })}
                  className="hover:text-white transition-colors"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'contact' })}
                  className="hover:text-white transition-colors"
                >
                  Contact Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'track' })}
                  className="hover:text-white transition-colors"
                >
                  Track Your Order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'policy', slug: 'faq' })}
                  className="hover:text-white transition-colors"
                >
                  FAQs
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3 text-sm">
            <p className="text-xs uppercase tracking-[0.18em] text-[#A5AA91] font-semibold">
              Policies &amp; Console
            </p>
            <ul className="space-y-2.5 text-[#E8E0D1]/90 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'policy', slug: 'shipping-policy' })}
                  className="hover:text-white transition-colors"
                >
                  Shipping Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'policy', slug: 'return-policy' })}
                  className="hover:text-white transition-colors"
                >
                  Return &amp; Exchange Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'policy', slug: 'privacy-policy' })}
                  className="hover:text-white transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'policy', slug: 'terms' })}
                  className="hover:text-white transition-colors"
                >
                  Terms &amp; Conditions
                </button>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/20 text-[11px] font-medium text-[#F8F6F0] hover:border-[#B49A75] hover:bg-white/5 transition-colors"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{darkMode ? 'Ivory Mode' : 'Deep Forest'}</span>
              </button>
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ name: 'admin' });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/20 text-[11px] font-medium text-[#E8E0D1] hover:text-white hover:border-[#B49A75] transition-colors"
              >
                <Lock className="w-3 h-3" />
                <span>Admin</span>
              </a>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 border-t border-white/12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A5AA91]">
          <span>© {new Date().getFullYear()} ZEVRN India. All rights reserved.</span>
          <span>WEAR THE VIBE · Cash on Delivery Only Across India</span>
        </div>
      </footer>

      {/* Floating WhatsApp Concierge Button */}
      <a
        href={buildWhatsAppUrl('Hi ZEVRN! I need help choosing a size or placing a COD order.')}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp 7838990698"
        className="fixed bottom-14 md:bottom-6 right-4 md:right-6 z-30 inline-flex items-center gap-2 px-4 py-2.5 bg-[#172820] text-[#F8F6F0] border border-[#B49A75]/60 text-xs font-semibold shadow-lg hover:bg-[#1F362B] transition-colors"
      >
        <MessageCircle className="w-4 h-4 text-[#B49A75]" />
        <span className="hidden sm:inline">WhatsApp {phone}</span>
      </a>
    </>
  );
}
