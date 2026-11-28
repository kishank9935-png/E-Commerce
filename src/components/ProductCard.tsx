import { Heart, ShoppingBag, Star } from 'lucide-react';
import { Link } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/i18n';
import type { Product } from '../types/store';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { language, t, addToCart, wishlistIds, toggleWishlist } = useStore();
  const isWished = wishlistIds.includes(product.id);
  const displayName = language === 'hi' && product.nameHi ? product.nameHi : product.name;
  const displayCategory =
    language === 'hi' && product.categoryNameHi ? product.categoryNameHi : product.categoryName;

  const isOut = product.stock <= 0 || product.availability === 'out_of_stock';

  return (
    <article className="group flex flex-col bg-white border border-slate-200/80 rounded-lg overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-slate-50 overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <SmartImage
            src={product.imageUrl}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isWished ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-md flex items-center justify-center bg-white/95 border border-slate-200/80 transition-colors ${
            isWished ? 'text-rose-600' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWished ? 'fill-rose-600' : ''}`} />
        </button>

        {product.discountPercent > 0 && (
          <div className="absolute bottom-2.5 left-2.5 bg-slate-900/85 text-white text-[11px] font-medium px-2 py-0.5 rounded tabular-nums">
            {product.discountPercent}% OFF
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1 truncate">
          <span className="font-medium text-slate-600 truncate">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{displayCategory}</span>
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="text-[15px] font-semibold text-slate-900 leading-snug line-clamp-2 hover:text-blue-700 transition-colors min-h-[2.6rem]"
        >
          {displayName}
        </Link>

        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
          <span className="font-medium text-slate-700 tabular-nums">{product.rating.toFixed(1)}</span>
          <span aria-hidden="true">·</span>
          <span>{product.isDemoRating ? t('demoRating') : `${product.ratingCount} ratings`}</span>
        </div>

        <div className="mt-auto pt-3 flex items-end justify-between gap-2 border-t border-slate-100">
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                {formatINR(product.price)}
              </span>
              {product.originalPrice > product.price && (
                <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                  {formatINR(product.originalPrice)}
                </span>
              )}
            </div>
            <p className={`text-[11px] mt-0.5 ${isOut ? 'text-rose-600' : 'text-emerald-700'}`}>
              {isOut ? t('outOfStock') : product.stock <= 10 ? t('lowStock') : t('inStock')}
            </p>
          </div>

          <button
            type="button"
            disabled={isOut}
            onClick={() => addToCart(product, 1)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-blue-700 text-white hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{isOut ? t('outOfStock') : t('addToCart')}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
