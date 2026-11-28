import React, { useEffect, useState } from 'react';
import { Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { apiFetch } from '../lib/api';
import type { Product } from '../types/store';

export function ShopPage({ isSearchMode = false }: { isSearchMode?: boolean }) {
  const { query, navigate } = useRouter();
  const { categories, language } = useStore();

  const [q, setQ] = useState(query.get('q') || '');
  const [category, setCategory] = useState(query.get('category') || 'all');
  const [brand, setBrand] = useState(query.get('brand') || 'all');
  const [section, setSection] = useState(query.get('section') || '');
  const [minPrice, setMinPrice] = useState(query.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(query.get('maxPrice') || '');
  const [minRating, setMinRating] = useState(query.get('minRating') || '');
  const [availability, setAvailability] = useState(query.get('availability') || '');
  const [sort, setSort] = useState(query.get('sort') || 'popularity');
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Sync URL query params into state when navigating via links
  useEffect(() => {
    setQ(query.get('q') || '');
    setCategory(query.get('category') || 'all');
    setSection(query.get('section') || '');
    setPage(1);
  }, [query.toString()]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category && category !== 'all') params.set('category', category);
    if (brand && brand !== 'all') params.set('brand', brand);
    if (section) params.set('section', section);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (minRating) params.set('minRating', minRating);
    if (availability) params.set('availability', availability);
    params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '24');

    apiFetch<{ products: Product[]; total: number; brands: string[] }>(
      `/api/products?${params.toString()}`
    )
      .then((res) => {
        if (!cancelled) {
          setProducts(res.products);
          setTotal(res.total);
          setBrands(res.brands);
        }
      })
      .catch((err) => console.error('Shop fetch error:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [q, category, brand, section, minPrice, maxPrice, minRating, availability, sort, page]);

  const resetFilters = () => {
    setQ('');
    setCategory('all');
    setBrand('all');
    setSection('');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setAvailability('');
    setSort('popularity');
    setPage(1);
    navigate('/shop');
  };

  const totalPages = Math.max(1, Math.ceil(total / 24));
  const activeCatObj = categories.find((c) => c.slug === category);

  const FilterControls = (
    <div className="space-y-6">
      <div>
        <label className="block text-xs font-semibold text-slate-900 mb-2">Search Catalog</label>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Name, brand, SKU..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-700"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-900 mb-2">Category</label>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setSection('');
            setPage(1);
          }}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-700"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {language === 'hi' && cat.nameHi ? cat.nameHi : cat.name} ({cat.productCount})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-900 mb-2">Brand</label>
        <select
          value={brand}
          onChange={(e) => {
            setBrand(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-700"
        >
          <option value="all">All Brands</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-900 mb-2">Price Range (₹)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            placeholder="Min ₹"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white tabular-nums"
          />
          <input
            type="number"
            min={0}
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white tabular-nums"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-900 mb-2">
          Minimum Demo Rating
        </label>
        <select
          value={minRating}
          onChange={(e) => {
            setMinRating(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="">Any Rating</option>
          <option value="4.7">4.7★ &amp; above</option>
          <option value="4.5">4.5★ &amp; above</option>
          <option value="4.0">4.0★ &amp; above</option>
        </select>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-900 mb-2">Availability</label>
        <select
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
        >
          <option value="">All Items</option>
          <option value="in_stock">In Stock Only</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {isSearchMode
              ? q
                ? `Search Results for “${q}”`
                : 'Search Products'
              : activeCatObj
                ? language === 'hi' && activeCatObj.nameHi
                  ? activeCatObj.nameHi
                  : activeCatObj.name
                : section
                  ? `Collection: ${section.charAt(0).toUpperCase() + section.slice(1)}`
                  : 'Shop All Products'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            Showing {products.length} of {total} catalog items (demo catalog prices in ₹)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium border border-slate-300 rounded-md bg-white text-slate-800"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>

          <div className="flex items-center gap-2">
            <label htmlFor="sort-select" className="text-xs font-medium text-slate-600 hidden sm:inline">
              Sort by
            </label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900"
            >
              <option value="popularity">Popularity</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="latest">Latest Arrivals</option>
              <option value="rating">Highest Rated</option>
              <option value="discount">Biggest Discount</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Grid with Sidebar */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 bg-slate-50 border border-slate-200 rounded-lg p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-5 pb-3 border-b border-slate-200">
              <Filter className="w-4 h-4 text-blue-700" />
              <span>Filter Products</span>
            </div>
            {FilterControls}
          </div>
        </aside>

        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-slate-100 rounded-lg h-80 animate-pulse border border-slate-200"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-lg font-semibold text-slate-900">No matching products found</p>
              <p className="mt-2 text-sm text-slate-600">
                Try clearing a filter or searching with a broader term.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 px-5 py-2.5 rounded-md bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-md bg-white disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="px-3 text-sm text-slate-600 tabular-nums">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-md bg-white disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative ml-auto w-full max-w-xs bg-white h-full overflow-y-auto p-5 shadow-xl">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterControls}
          </div>
        </div>
      )}
    </div>
  );
}
