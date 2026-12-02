import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { HERO_SLIDES } from '../data/seedData';
import type { StoreConfig } from '../types/zevrn';

interface HeroSliderProps {
  storeConfig: StoreConfig;
  onShopNow: (category: 'all' | 'suits' | 'streetwear') => void;
}

export function HeroSlider({ storeConfig, onShopNow }: HeroSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const slides = [
    {
      ...HERO_SLIDES[0],
      kicker: storeConfig.heroKicker || HERO_SLIDES[0].kicker,
      title: storeConfig.heroTitle || HERO_SLIDES[0].title,
      subtitle: storeConfig.heroSubtitle || HERO_SLIDES[0].subtitle,
      ctaLabel: storeConfig.heroCtaText || HERO_SLIDES[0].ctaLabel,
      image: storeConfig.heroImage || HERO_SLIDES[0].image,
    },
    ...(HERO_SLIDES[1]
      ? [
          {
            ...HERO_SLIDES[1],
            kicker: storeConfig.heroSlide2Kicker || HERO_SLIDES[1].kicker,
            title: storeConfig.heroSlide2Title || HERO_SLIDES[1].title,
            subtitle: storeConfig.heroSlide2Subtitle || HERO_SLIDES[1].subtitle,
            ctaLabel: storeConfig.heroSlide2CtaText || HERO_SLIDES[1].ctaLabel,
            image: storeConfig.heroSlide2Image || HERO_SLIDES[1].image,
          },
        ]
      : []),
  ];

  const safeIdx = activeIndex % slides.length;
  const current = slides[safeIdx];

  return (
    <section
      aria-label="Zevrn featured collection"
      className="relative w-full h-[78vh] min-h-[520px] max-h-[820px] overflow-hidden bg-[#172820]"
    >
      <div className="absolute inset-0 overflow-hidden">
        <div
          className={`flex w-full h-full transition-transform duration-500 ease-out ${
            safeIdx === 0 ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {slides.map((slide) => (
            <div key={slide.id} className="w-full h-full shrink-0 relative">
              <img
                src={slide.image}
                alt={slide.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#172820]/95 via-[#172820]/45 to-[#172820]/20" />
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-12 md:pb-16">
        <div className="max-w-2xl">
          <p className="text-xs sm:text-sm font-medium tracking-[0.22em] uppercase text-[#E8E0D1] mb-3">
            {current.kicker}
          </p>
          <h1 className="font-display text-4xl sm:text-6xl lg:text-[68px] font-semibold text-[#FFFFFF] leading-[1.02] tracking-tight mb-4">
            {current.title}
          </h1>
          <p className="text-sm sm:text-base text-[#E8E0D1]/95 max-w-xl leading-relaxed mb-7">
            {current.subtitle}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onShopNow('all')}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#F8F6F0] text-[#172820] text-sm font-semibold hover:bg-[#E8E0D1] transition-colors"
            >
              <span>{current.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onShopNow(current.category)}
              className="inline-flex items-center px-6 py-3.5 border border-[#E8E0D1]/60 bg-[#172820]/45 backdrop-blur-sm text-[#F8F6F0] text-sm font-semibold hover:bg-[#F8F6F0]/12 transition-colors"
            >
              {current.category === 'suits' ? 'Explore Outerwear' : 'Explore Streetwear'}
            </button>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-white/15 pt-4">
          <div className="flex items-center gap-3 text-xs text-[#E8E0D1]">
            <span>Cash on Delivery Only</span>
            <span aria-hidden="true" className="text-[#B49A75]">·</span>
            <span>Pay when your order arrives</span>
            <span aria-hidden="true" className="hidden sm:inline text-[#B49A75]">·</span>
            <span className="hidden sm:inline">{storeConfig.instagramHandle || '@zevrn.in'}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous hero slide"
              onClick={() =>
                setActiveIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
              }
              className="w-10 h-10 border border-white/25 bg-[#172820]/60 text-[#F8F6F0] flex items-center justify-center hover:border-[#B49A75] hover:bg-[#172820] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next hero slide"
              onClick={() => setActiveIndex((prev) => (prev + 1) % HERO_SLIDES.length)}
              className="w-10 h-10 border border-white/25 bg-[#172820]/60 text-[#F8F6F0] flex items-center justify-center hover:border-[#B49A75] hover:bg-[#172820] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
