import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { Link } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { apiFetch } from '../lib/api';
import { buildWhatsAppSupportUrl, formatINR } from '../lib/i18n';
import type { Product } from '../types/store';

const HERO_SLIDES = [
  {
    id: 'electronics',
    kicker: 'Flagship Audio & Smart Tech',
    kickerHi: 'फ्लैगशिप ऑडियो और स्मार्ट टेक',
    title: 'Everyday electronics crafted for Indian workspaces and commutes',
    titleHi: 'आधुनिक कार्यस्थल और यात्रा के लिए बेहतरीन इलेक्ट्रॉनिक्स',
    subtitle:
      'Explore noise-canceling headphones, AMOLED calling smartwatches, and BIS-certified GaN chargers with nationwide delivery.',
    cta: 'Shop Electronics',
    ctaTo: '/shop?category=electronics',
    secondaryTo: '/shop',
    image: '/src/assets/images/hero_flagship_electronics_1795847827906.jpg',
  },
  {
    id: 'fashion',
    kicker: 'Contemporary Indian Wardrobe',
    kickerHi: 'आधुनिक भारतीय फैशन कलेक्शन',
    title: 'Handloom textures and tailored essentials for every season',
    titleHi: 'हर मौसम के लिए हैंडलूम और प्रीमियम परिधान',
    subtitle:
      'Discover breathable cotton-linen kurtas, Chikankari kurtis, handcrafted leather loafers, and structured travel bags.',
    cta: 'Explore Fashion',
    ctaTo: '/shop?category=fashion-men',
    secondaryTo: '/shop?category=fashion-women',
    image: '/src/assets/images/hero_festive_fashion_1795847828090.jpg',
  },
  {
    id: 'home',
    kicker: 'Home, Kitchen & Living',
    kickerHi: 'घर, रसोई और सजावट',
    title: 'Thoughtful kitchenware and warm decor built to last',
    titleHi: 'टिकाऊ किचनवेयर और आकर्षक होम डेकोर',
    subtitle:
      'Upgrade daily routines with tri-ply cookware, stainless steel electric kettles, stoneware dinner sets, and Moradabad brass accents.',
    cta: 'Shop Home & Kitchen',
    ctaTo: '/shop?category=home-kitchen',
    secondaryTo: '/shop?category=home-decor',
    image: '/src/assets/images/hero_modern_home_1795847826527.jpg',
  },
];

type ShowcaseTab = 'featured' | 'bestseller' | 'trending' | 'new' | 'offer';

const DEMO_FEEDBACK = [
  {
    name: 'Aarav Sharma (Demo)',
    city: 'Lucknow, UP',
    quote:
      'Clean product catalog with transparent Indian Rupee pricing, quick PIN code checkout, and helpful WhatsApp order updates.',
  },
  {
    name: 'Priya Nair (Demo)',
    city: 'Bengaluru, KA',
    quote:
      'Easy category filters and smooth cart persistence made comparing kitchenware and daily essentials effortless on mobile.',
  },
  {
    name: 'Rohan Kulkarni (Demo)',
    city: 'Pune, MH',
    quote:
      'Clear Cash on Delivery and UPI checkout options along with printable invoices right from the My Orders page.',
  },
];

export function HomePage() {
  const { language, t, settings, categories, showToast } = useStore();
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('featured');
  const [showcaseProducts, setShowcaseProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingProducts(true);
    apiFetch<{ products: Product[] }>(`/api/products?section=${activeTab}&limit=8`)
      .then((res) => {
        if (!cancelled) {
          setShowcaseProducts(res.products);
        }
      })
      .catch((err) => {
        console.error('Failed to load showcase products:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterSubmitting(true);
    try {
      await apiFetch('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail.trim() }),
      });
      setNewsletterEmail('');
      showToast('Thank you for subscribing to Apna Shopping Store updates.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription failed.', 'error');
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  const slide = HERO_SLIDES[activeSlide];

  const tabs: { key: ShowcaseTab; label: string }[] = [
    { key: 'featured', label: t('featured') },
    { key: 'bestseller', label: t('bestSellers') },
    { key: 'trending', label: t('trending') },
    { key: 'new', label: t('newArrivals') },
    { key: 'offer', label: t('specialOffers') },
  ];

  return (
    <div>
      {/* 1. Promotional Hero Slider */}
      <section className="bg-slate-50 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center py-2">
              <p className="text-xs font-semibold tracking-wider text-blue-700 uppercase">
                {language === 'hi' ? slide.kickerHi : slide.kicker}
              </p>
              <h1 className="mt-3 text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-slate-900 leading-[1.12] tracking-tight">
                {language === 'hi' ? slide.titleHi : slide.title}
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                {slide.subtitle}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to={slide.ctaTo}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>{slide.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={slide.secondaryTo}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-md bg-white border border-slate-300 hover:border-slate-400 text-slate-900 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>{t('shopAll')}</span>
                </Link>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  {HERO_SLIDES.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`View slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === activeSlide ? 'w-8 bg-blue-700' : 'w-2 bg-slate-300 hover:bg-slate-400'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() =>
                      setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                    }
                    className="w-9 h-9 rounded-md border border-slate-300 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)}
                    className="w-9 h-9 rounded-md border border-slate-300 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative aspect-[16/9] lg:h-full lg:min-h-[380px] rounded-xl overflow-hidden bg-slate-200 border border-slate-200/80">
                <SmartImage
                  src={slide.image}
                  alt={slide.title}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Store Assurance Strip below hero split */}
          <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="flex items-start gap-3">
              <Truck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{t('freeDelivery')}</p>
                <p className="text-xs text-slate-600">
                  Orders above {formatINR(settings.freeShippingThreshold)} across India
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{t('securePayments')}</p>
                <p className="text-xs text-slate-600">Razorpay, UPI &amp; Cash on Delivery</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <RefreshCw className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{t('easyReturns')}</p>
                <p className="text-xs text-slate-600">Simple replacement &amp; refund process</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{t('whatsappSupport')}</p>
                <a
                  href={buildWhatsAppSupportUrl(settings.whatsappNumber)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-blue-700 hover:underline font-mono"
                >
                  {settings.whatsappNumber}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Shop by Category */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {t('exploreCategories')}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              12 curated departments covering over 100 everyday Indian retail essentials.
            </p>
          </div>
          <Link
            to="/categories"
            className="text-sm font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap inline-flex items-center gap-1"
          >
            <span>{t('viewAll')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.slice(0, 12).map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${cat.slug}`}
              className="group flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden hover:border-blue-600 transition-colors"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <SmartImage
                  src={cat.imageUrl}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-3">
                <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 truncate">
                  {language === 'hi' && cat.nameHi ? cat.nameHi : cat.name}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {cat.productCount} products
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Tabbed Curated Collections (Featured, Best Sellers, Trending, New Arrivals, Special Offers) */}
      <section className="bg-slate-50 border-y border-slate-200/80 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                Curated Storefront Picks
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Browse featured products, best sellers, new arrivals, and special offers.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden h-80 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {showcaseProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <div className="mt-8 text-center">
            <Link
              to={`/shop?section=${activeTab}`}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-sm font-semibold text-slate-900 transition-colors"
            >
              <span>View all {tabs.find((x) => x.key === activeTab)?.label}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Dual Promotional Banners */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[260px] flex items-end">
            <SmartImage
              src="/src/assets/images/cat_beauty_wellness_1795847829786.jpg"
              alt="Beauty and personal care essentials"
              className="absolute inset-0 w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
            <div className="relative p-6 sm:p-8 text-white">
              <p className="text-xs font-medium text-slate-200">
                Beauty &amp; Personal Care · Save with code WELCOME10
              </p>
              <h3 className="mt-1.5 text-2xl font-bold tracking-tight">
                Botanical Skincare &amp; Grooming
              </h3>
              <Link
                to="/shop?category=beauty-personal-care"
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100 transition-colors"
              >
                <span>Shop Beauty</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[260px] flex items-end">
            <SmartImage
              src="/src/assets/images/cat_sports_lifestyle_1795847831483.jpg"
              alt="Sports and fitness gear"
              className="absolute inset-0 w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
            <div className="relative p-6 sm:p-8 text-white">
              <p className="text-xs font-medium text-slate-200">
                Sports &amp; Home Fitness · Flat ₹200 off with APNA200
              </p>
              <h3 className="mt-1.5 text-2xl font-bold tracking-tight">
                Cork Yoga Mats, Bottles &amp; Gear
              </h3>
              <Link
                to="/shop?category=sports-fitness"
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-white text-slate-900 text-xs font-semibold hover:bg-slate-100 transition-colors"
              >
                <span>Shop Sports &amp; Fitness</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Clearly Labeled Demo Feedback + Newsletter */}
      <section className="bg-slate-50 border-t border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">{t('demoReviewsTitle')}</h2>
                <p className="text-xs text-slate-500 mt-1">{t('demoReviewsNote')}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {DEMO_FEEDBACK.map((item) => (
                <div
                  key={item.name}
                  className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between"
                >
                  <p className="text-sm text-slate-700 leading-relaxed">“{item.quote}”</p>
                  <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-500">
                    <span className="font-semibold text-slate-900">{item.name}</span>
                    <span className="mx-1.5">·</span>
                    <span>{item.city}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Newsletter Box */}
          <div className="bg-slate-900 text-white rounded-xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight">{t('newsletterTitle')}</h2>
              <p className="mt-2 text-sm text-slate-300">{t('newsletterSubtitle')}</p>
            </div>
            <form
              onSubmit={handleNewsletter}
              className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto lg:min-w-[400px]"
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 px-4 py-2.5 rounded-md bg-white text-slate-900 text-sm focus:outline-none"
              />
              <button
                type="submit"
                disabled={newsletterSubmitting}
                className="px-6 py-2.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {newsletterSubmitting ? 'Joining...' : t('subscribe')}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
