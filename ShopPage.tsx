import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { Product, ProductCategory } from '../types/zevrn';
import { filterAndSortProducts, formatINR } from '../utils/commerce';
import { ProductCard } from '../components/ProductCard';

interface ShopPageProps {
  products: Product[];
  wishlistIds: string[];
  initialCategory?: 'all' | ProductCategory;
  initialFilter?: 'new' | 'bestsellers';
  initialQuery?: string;
  onToggleWishlist: (productId: string) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product, size: string, color: string) => void;
  onOpenProduct: (slug: string) => void;
}

export function ShopPage({
  products,
  wishlistIds,
  initialCategory = 'all',
  initialFilter,
  initialQuery = '',
  onToggleWishlist,
  onQuickView,
  onQuickAdd,
  onOpenProduct,
}: ShopPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<'all' | ProductCategory>(initialCategory);
  const [collectionTag, setCollectionTag] = useState('all');
  const [size, setSize] = useState('all');
  const [maxPrice, setMaxPrice] = useState(20000);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [newArrivalsOnly, setNewArrivalsOnly] = useState(initialFilter === 'new');
  const [bestSellersOnly, setBestSellersOnly] = useState(initialFilter === 'bestsellers');
  const [sortBy, setSortBy] = useState<
    'featured' | 'newest' | 'popular' | 'price-asc' | 'price-desc'
  >('featured');

  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    setNewArrivalsOnly(initialFilter === 'new');
    setBestSellersOnly(initialFilter === 'bestsellers');
  }, [initialFilter]);

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  const collections = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.published !== false && p.collectionTag) set.add(p.collectionTag);
    }
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(
    () =>
      filterAndSortProducts(products, {
        query,
        category,
        collectionTag,
        size,
        inStockOnly,
        newArrivalsOnly,
        bestSellersOnly,
        maxPrice,
        sort: sortBy,
      }),
    [
      products,
      query,
      category,
      collectionTag,
      size,
      inStockOnly,
      newArrivalsOnly,
      bestSellersOnly,
      maxPrice,
      sortBy,
    ]
  );

  const resetAll = () => {
    setQuery('');
    setCategory('all');
    setCollectionTag('all');
    setSize('all');
    setMaxPrice(20000);
    setInStockOnly(false);
    setNewArrivalsOnly(false);
    setBestSellersOnly(false);
    setSortBy('featured');
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 pb-24 md:pb-16 zevrn-page-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#D7D1C4] dark:border-[#2D4035]">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#747C6D] dark:text-[#A5AA91] font-semibold">
            ZEVRN Archive · Drop 04
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#172820] dark:text-[#F8F6F0] mt-2 tracking-tight">
            Shop All Pieces
          </h1>
          <p className="text-sm text-[#747C6D] dark:text-[#A5AA91] mt-2">
            Heavyweight streetwear capsules &amp; architectural outerwear. Pay via Cash on Delivery anywhere in India.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#747C6D]" />
          <input
            ref={searchRef}
            type="search"
            aria-label="Search ZEVRN catalog"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hoodies, cargos, outerwear..."
            className="w-full pl-10 pr-4 py-2.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0] placeholder:text-[#747C6D] text-sm"
          />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="py-6 space-y-4 border-b border-[#D7D1C4] dark:border-[#2D4035] mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', 'All'],
                ['streetwear', 'Streetwear'],
                ['suits', 'Outerwear & Utility'],
                ['accessories', 'Accessories'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={`px-4 py-2 text-xs font-semibold border transition-colors ${
                  category === key
                    ? 'bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] border-[#172820] dark:border-[#F8F6F0]'
                    : 'bg-[#FFFFFF] dark:bg-[#15231C] border-[#D7D1C4] dark:border-[#2D4035] text-[#252A26] dark:text-[#E8E0D1] hover:border-[#172820]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#747C6D]" />
            <select
              aria-label="Filter by collection"
              value={collectionTag}
              onChange={(e) => setCollectionTag(e.target.value)}
              className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0]"
            >
              <option value="all">All Collections</option>
              {collections.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by size"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0]"
            >
              <option value="all">All Sizes</option>
              {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((s) => (
                <option key={s} value={s}>
                  Size {s}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C]">
              <span className="text-[#747C6D] dark:text-[#A5AA91]">Under</span>
              <span className="font-mono-num font-semibold text-[#172820] dark:text-[#F8F6F0]">
                {formatINR(maxPrice)}
              </span>
              <input
                type="range"
                aria-label="Maximum price filter"
                min={2000}
                max={20000}
                step={500}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-20 accent-[#172820] dark:accent-[#B49A75]"
              />
            </div>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'featured' | 'newest' | 'popular' | 'price-asc' | 'price-desc'
                )
              }
              className="px-3 py-2 border border-[#D7D1C4] dark:border-[#2D4035] bg-[#FFFFFF] dark:bg-[#15231C] text-[#252A26] dark:text-[#F8F6F0]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: Newest</option>
              <option value="popular">Sort: Popularity</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Toggle Checkboxes */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#252A26] dark:text-[#E8E0D1]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#172820]"
              />
              <span>In Stock Only</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={newArrivalsOnly}
                onChange={(e) => setNewArrivalsOnly(e.target.checked)}
                className="accent-[#172820]"
              />
              <span>New Arrivals</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bestSellersOnly}
                onChange={(e) => setBestSellersOnly(e.target.checked)}
                className="accent-[#172820]"
              />
              <span>Best Sellers</span>
            </label>
          </div>

          <div className="flex items-center gap-4 text-xs text-[#747C6D] dark:text-[#A5AA91]">
            <span>{filtered.length} items</span>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 underline hover:text-[#172820] dark:hover:text-[#F8F6F0]"
            >
              <X className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-20 text-center bg-[#FFFFFF] dark:bg-[#15231C] border border-[#D7D1C4] dark:border-[#2D4035] space-y-3">
          <p className="font-display text-2xl font-semibold text-[#172820] dark:text-[#F8F6F0]">
            No pieces match these filters
          </p>
          <p className="text-sm text-[#747C6D] dark:text-[#A5AA91]">
            Try clearing your search or adjusting size/price limits.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="px-6 py-2.5 bg-[#172820] dark:bg-[#F8F6F0] text-white dark:text-[#172820] text-xs font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onQuickView={onQuickView}
              onQuickAdd={onQuickAdd}
              onOpenProduct={onOpenProduct}
            />
          ))}
        </div>
      )}
    </main>
  );
}
