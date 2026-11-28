import React, { useEffect, useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/SmartImage';
import { apiFetch } from '../lib/api';
import { formatINR } from '../lib/i18n';

interface PublicCoupon {
  code: string;
  description: string;
  minOrderAmount: number;
}

export function CartPage() {
  const { navigate } = useRouter();
  const {
    t,
    settings,
    cart,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    appliedCoupon,
    setAppliedCoupon,
    showToast,
  } = useStore();

  const [couponCodeInput, setCouponCodeInput] = useState(appliedCoupon?.code || '');
  const [couponError, setCouponError] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState<PublicCoupon[]>([]);

  useEffect(() => {
    apiFetch<PublicCoupon[]>('/api/coupons/active')
      .then(setAvailableCoupons)
      .catch(() => {});
  }, []);

  // Re-validate applied coupon when subtotal changes
  useEffect(() => {
    if (!appliedCoupon || cartSubtotal === 0) return;
    apiFetch<{ code: string; description: string; discountAmount: number }>('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code: appliedCoupon.code, subtotal: cartSubtotal }),
    })
      .then((res) => setAppliedCoupon(res))
      .catch(() => setAppliedCoupon(null));
  }, [cartSubtotal]);

  const handleApplyCoupon = async (e?: React.FormEvent, overrideCode?: string) => {
    e?.preventDefault();
    const code = (overrideCode ?? couponCodeInput).trim().toUpperCase();
    if (!code) return;
    setValidatingCoupon(true);
    setCouponError('');
    try {
      const res = await apiFetch<{ code: string; description: string; discountAmount: number }>(
        '/api/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code, subtotal: cartSubtotal }),
        }
      );
      setAppliedCoupon(res);
      setCouponCodeInput(res.code);
      showToast(`Coupon ${res.code} applied (-${formatINR(res.discountAmount)})`, 'success');
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'Invalid coupon code.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const discount = appliedCoupon?.discountAmount || 0;
  const discountedSubtotal = Math.max(0, cartSubtotal - discount);
  const freeThreshold = settings.freeShippingThreshold;
  const shippingCharge =
    cart.length === 0 ? 0 : discountedSubtotal >= freeThreshold ? 0 : settings.standardShippingCharge;
  const grandTotal = discountedSubtotal + shippingCharge;
  const amountLeftForFreeShipping = Math.max(0, freeThreshold - discountedSubtotal);

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-slate-900">Your Shopping Cart is Empty</h1>
        <p className="mt-2 text-sm text-slate-600">
          Add items from our 12 shopping categories — your cart stays saved automatically.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-md bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
        >
          <span>Continue Shopping</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">Shopping Cart</h1>
      <p className="text-sm text-slate-600 mb-8">
        {amountLeftForFreeShipping === 0
          ? 'Your order qualifies for Free Delivery across India.'
          : `Add ${formatINR(amountLeftForFreeShipping)} more to unlock Free Delivery across India.`}
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cart Items */}
        <div className="lg:col-span-8 space-y-4">
          {cart.map((item) => (
            <div
              key={`${item.productId}-${item.variantLabel}`}
              className="flex flex-col sm:flex-row gap-4 p-4 bg-white border border-slate-200 rounded-xl"
            >
              <Link
                to={`/product/${item.slug}`}
                className="w-full sm:w-28 aspect-[4/3] bg-slate-100 rounded-lg overflow-hidden shrink-0"
              >
                <SmartImage src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
              </Link>

              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">
                      {item.brand} · <span className="font-mono">{item.sku}</span>
                    </p>
                    <Link
                      to={`/product/${item.slug}`}
                      className="text-base font-semibold text-slate-900 hover:text-blue-700 line-clamp-2"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-slate-500 mt-1">{item.variantLabel}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-base font-bold text-slate-900 font-mono tabular-nums">
                      {formatINR(item.price * item.quantity)}
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {formatINR(item.price)} each
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                  <div className="inline-flex items-center border border-slate-300 rounded-md">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, item.variantLabel, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-10 text-center text-sm font-mono font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.productId, item.variantLabel, item.quantity + 1)}
                      aria-label="Increase quantity"
                      className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId, item.variantLabel)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary & Coupons */}
        <aside className="lg:col-span-4 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-slate-900">Order Summary</h2>

          {/* Coupon Form */}
          <form onSubmit={handleApplyCoupon} className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Apply Coupon Code</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCodeInput}
                onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                placeholder="e.g. WELCOME10"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md bg-white font-mono uppercase"
              />
              <button
                type="submit"
                disabled={validatingCoupon}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-60"
              >
                Apply
              </button>
            </div>
            {couponError && <p className="text-xs text-rose-600">{couponError}</p>}
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                <span>
                  <strong className="font-mono">{appliedCoupon.code}</strong> applied (-
                  {formatINR(appliedCoupon.discountAmount)})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponCodeInput('');
                  }}
                  className="text-slate-600 underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
          </form>

          {availableCoupons.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" />
                <span>Available Store Coupons</span>
              </p>
              <div className="space-y-1.5">
                {availableCoupons.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleApplyCoupon(undefined, c.code)}
                    className="w-full text-left px-3 py-2 rounded-md border border-slate-200 bg-white hover:border-blue-600 text-xs transition-colors cursor-pointer"
                  >
                    <span className="font-mono font-semibold text-blue-700">{c.code}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className="text-slate-600">{c.description}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Totals */}
          <div className="space-y-2.5 pt-4 border-t border-slate-200 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{t('subtotal')}</span>
              <span className="font-mono tabular-nums text-slate-900">{formatINR(cartSubtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>{t('discount')}</span>
                <span className="font-mono tabular-nums">-{formatINR(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>{t('shipping')}</span>
              <span className="font-mono tabular-nums text-slate-900">
                {shippingCharge === 0 ? t('free') : formatINR(shippingCharge)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 pt-3 border-t border-slate-200">
              <span>{t('grandTotal')}</span>
              <span className="font-mono tabular-nums">{formatINR(grandTotal)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="w-full py-3.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>{t('proceedToCheckout')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </div>
  );
}
