import { ArrowRight } from 'lucide-react';
import type { StoreConfig } from '../types/zevrn';

interface AboutPageProps {
  storeConfig: StoreConfig;
  onShopNow: () => void;
  onContact: () => void;
}

export function AboutPage({ storeConfig, onShopNow, onContact }: AboutPageProps) {
  const story =
    storeConfig.aboutStory ||
    "ZEVRN is more than clothing. It's a statement of individuality, confidence, and everyday expression. We create streetwear for people who wear their personality.";
  const mission =
    storeConfig.aboutMission ||
    'To engineer heavyweight everyday silhouettes with luxury-grade fabrics and architectural proportions, delivered seamlessly across India.';
  const vision =
    storeConfig.aboutVision ||
    "Building India's benchmark contemporary streetwear house where minimalism, weight, and precision cut define personal style.";

  return (
    <main className="pb-24 md:pb-16 zevrn-page-enter">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 border-b border-[#D7D1C4] dark:border-[#2D4035]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs uppercase tracking-[0.22em] text-[#B49A75] font-semibold">
              Brand Manifesto · About ZEVRN
            </p>
            <h1 className="font-display text-4xl sm:text-6xl font-semibold text-[#172820] dark:text-[#F8F6F0] tracking-tight leading-[1.03]">
              {storeConfig.aboutHeadline || 'WEAR THE VIBE.'}
            </h1>
            <blockquote className="text-lg sm:text-xl font-display italic text-[#252A26] dark:text-[#E8E0D1] leading-relaxed border-y border-[#D7D1C4] dark:border-[#2D4035] py-5">
              &ldquo;{story}&rdquo;
            </blockquote>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onShopNow}
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-sm font-semibold hover:bg-[#1F362B] dark:hover:bg-[#E8E0D1] transition-colors"
              >
                <span>Shop Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onContact}
                className="inline-flex items-center px-6 py-3.5 border border-[#172820] dark:border-[#A5AA91] bg-transparent text-[#172820] dark:text-[#F8F6F0] text-sm font-semibold hover:bg-[#172820] hover:text-white transition-colors"
              >
                Contact Atelier
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="aspect-[3/4] overflow-hidden bg-[#E8E0D1] dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035]">
              <img
                src="/src/assets/images/hero_streetwear_drop_1796135805292.jpg"
                alt="ZEVRN Streetwear Editorial"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="aspect-[3/4] overflow-hidden bg-[#E8E0D1] dark:bg-[#1D2E25] border border-[#D7D1C4] dark:border-[#2D4035] mt-8">
              <img
                src="/src/assets/images/product_street_jacket_1796141397302.jpg"
                alt="ZEVRN Streetwear Outerwear"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 md:grid-cols-2 gap-8 border-b border-[#D7D1C4] dark:border-[#2D4035]">
        <div className="p-8 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-3">
          <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">Our Mission</p>
          <h2 className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Architectural Everyday Uniforms
          </h2>
          <p className="text-sm text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">{mission}</p>
        </div>

        <div className="p-8 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-3">
          <p className="text-xs uppercase tracking-[0.18em] text-[#B49A75] font-semibold">Our Vision</p>
          <h2 className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            Minimalist Indian Street Luxury
          </h2>
          <p className="text-sm text-[#252A26]/85 dark:text-[#E8E0D1] leading-relaxed">{vision}</p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-7 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-2">
            <p className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
              500 GSM
            </p>
            <p className="text-xs uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91] font-semibold">
              Streetwear Weight Standard
            </p>
            <p className="text-sm text-[#252A26]/80 dark:text-[#E8E0D1]">
              Combed loopback French terry and 280gsm Supima tees engineered for structured drape without sagging.
            </p>
          </div>
          <div className="p-7 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-2">
            <p className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
              ZERO NOISE
            </p>
            <p className="text-xs uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91] font-semibold">
              Streetwear Philosophy
            </p>
            <p className="text-sm text-[#252A26]/80 dark:text-[#E8E0D1]">
              Clean silhouettes, forest &amp; mineral minimalism, and deliberate fabric weight instead of loud graphics.
            </p>
          </div>
          <div className="p-7 bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-2">
            <p className="font-display text-3xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
              100% COD
            </p>
            <p className="text-xs uppercase tracking-wider text-[#747C6D] dark:text-[#A5AA91] font-semibold">
              Confidence at Doorstep
            </p>
            <p className="text-sm text-[#252A26]/80 dark:text-[#E8E0D1]">
              Pay when your order arrives anywhere across India, backed by 7-day size exchanges.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
