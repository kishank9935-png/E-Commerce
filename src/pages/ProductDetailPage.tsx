import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { apiFetch } from '../lib/api';
import { buildWhatsAppSupportUrl, formatINR } from '../lib/i18n';
import type { Product } from '../types/store';

export function ProductDetailPage({ slug }: { slug: string }) {
  const { navigate } = useRouter();
  const { language, t, settings, addToCart, wishlistIds, toggleWishlist } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setSelectedImage(0);
    setQuantity(1);

    apiFetch<{ product: Product; related: Product[] }>(`/api/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!cancelled) {
          setProduct(res.product);
          setRelated(res.related);
          const defaults: Record<string, string> = {};
          for (const grp of res.product.variantsJson || []) {
            if (grp.options?.[0]) defaults[grp.name] = grp.options[0];
          }
          setSelectedVariants(defaults);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Product not found.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 aspect-[4/3] bg-slate-100 rounded-xl animate-pulse" />
          <div className="lg:col-span-6 space-y-4">
            <div className="h-8 bg-slate-100 rounded w-3/4 animate-pulse" />
            <div className="h-6 bg-slate-100 rounded w-1/3 animate-pulse" />
            <div className="h-24 bg-slate-100 rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Product Unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'This product could not be found.'}</p>
        <Link
          to="/shop"
          className="mt-6 inline-block px-5 py-2.5 rounded-md bg-blue-700 text-white text-sm font-semibold"
        >
          Back to Shop
        </Link>
      </div>
    );
  }

  const gallery =
    product.galleryJson && product.galleryJson.length > 0 ? product.galleryJson : [product.imageUrl];
  const isWished = wishlistIds.includes(product.id);
  const isOut = product.stock <= 0 || product.availability === 'out_of_stock';
  const variantLabel =
    Object.keys(selectedVariants).length > 0
      ? Object.entries(selectedVariants)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' / ')
      : 'Standard';

  const displayName = language === 'hi' && product.nameHi ? product.nameHi : product.name;
  const savings = Math.max(0, product.originalPrice - product.price);

  const handleAddToCart = () => {
    addToCart(product, quantity, variantLabel);
  };

  const handleBuyNow = () => {
    addToCart(product, quantity, variantLabel);
    navigate('/checkout');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 mb-6 flex-wrap">
        <Link to="/" className="hover:text-slate-900">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to={`/shop?category=${product.categorySlug}`} className="hover:text-slate-900">
          {product.categoryName}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-900 font-medium truncate">{product.name}</span>
      </nav>

      {/* Main Split: Sticky Gallery Left, Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <div className="aspect-[4/3] bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
            <SmartImage
              src={gallery[selectedImage] || product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {gallery.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {gallery.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                    selectedImage === idx ? 'border-blue-700' : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <SmartImage src={img} alt={`${product.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
              <span className="font-semibold text-blue-700">{product.brand}</span>
              <span>·</span>
              <span>SKU: <span className="font-mono">{product.sku}</span></span>
              {product.isDemoProduct && (
                <>
                  <span>·</span>
                  <span>Demo Catalog Product</span>
                </>
              )}
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
              {displayName}
            </h1>

            <div className="mt-3 flex items-center gap-2 text-sm text-slate-600">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span className="font-semibold text-slate-900 tabular-nums">
                {product.rating.toFixed(1)} / 5
              </span>
              <span>·</span>
              <span className="text-xs text-slate-500">
                {product.isDemoRating
                  ? `${t('demoRating')} (${product.ratingCount} sample reviews)`
                  : `${product.ratingCount} ratings`}
              </span>
            </div>
          </div>

          {/* Pricing Block */}
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
                {formatINR(product.price)}
              </span>
              {product.originalPrice > product.price && (
                <>
                  <span className="text-base text-slate-400 line-through font-mono tabular-nums">
                    {formatINR(product.originalPrice)}
                  </span>
                  <span className="text-sm font-semibold text-emerald-700 tabular-nums">
                    Save {formatINR(savings)} ({product.discountPercent}% off)
                  </span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">Inclusive of all applicable Indian taxes (GST).</p>
            <p className={`mt-2 text-sm font-semibold ${isOut ? 'text-rose-600' : 'text-emerald-700'}`}>
              {isOut
                ? 'Currently Out of Stock'
                : product.stock <= 10
                  ? `Low Stock — Only ${product.stock} unit(s) left`
                  : `In Stock (${product.stock} available)`}
            </p>
          </div>

          {/* Variants */}
          {product.variantsJson && product.variantsJson.length > 0 && (
            <div className="space-y-4">
              {product.variantsJson.map((group) => (
                <div key={group.name}>
                  <p className="text-xs font-semibold text-slate-700 mb-2">
                    {group.name}: <span className="text-slate-900">{selectedVariants[group.name]}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {group.options.map((opt) => {
                      const active = selectedVariants[group.name] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setSelectedVariants((prev) => ({ ...prev, [group.name]: opt }))
                          }
                          className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-700 bg-blue-50 text-blue-800 font-semibold'
                              : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quantity + Primary Purchase Actions */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold text-slate-700">Quantity</span>
              <div className="inline-flex items-center border border-slate-300 rounded-md bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center text-sm font-mono font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isOut}
                onClick={handleAddToCart}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-md bg-blue-700 hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{t('addToCart')}</span>
              </button>

              <button
                type="button"
                disabled={isOut}
                onClick={handleBuyNow}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-md bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <span>{t('buyNow')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50 text-slate-800 cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isWished ? 'fill-rose-600 text-rose-600' : ''}`} />
                <span>{isWished ? 'Saved in Wishlist' : 'Add to Wishlist'}</span>
              </button>

              <a
                href={buildWhatsAppSupportUrl(
                  settings.whatsappNumber,
                  `Hi ${settings.businessName}, I have a question about ${product.name} (SKU: ${product.sku}, Price: ${formatINR(product.price)}).`
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-emerald-300 bg-emerald-50 text-emerald-800 rounded-md hover:bg-emerald-100"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Ask on WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Description & Delivery Promises */}
          <div className="pt-6 border-t border-slate-200 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 mb-2">Product Overview</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
              <div className="flex items-start gap-2">
                <Truck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  Free delivery above {formatINR(settings.freeShippingThreshold)} (otherwise{' '}
                  {formatINR(settings.standardShippingCharge)})
                </span>
              </div>
              <div className="flex items-start gap-2">
                <RefreshCw className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>7-day easy replacement &amp; return window</span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <span>Cash on Delivery, UPI &amp; Razorpay supported</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 pt-12 border-t border-slate-200">
          <h2 className="text-2xl font-bold text-slate-900 mb-6">Related Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
