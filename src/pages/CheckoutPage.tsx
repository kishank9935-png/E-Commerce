import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  Smartphone,
  Truck,
} from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { formatINR } from '../lib/i18n';
import type { OrderRecord } from '../types/store';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: Record<string, unknown>) => void) => void;
    };
  }
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu & Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutPage() {
  const { navigate } = useRouter();
  const {
    settings,
    cart,
    cartSubtotal,
    appliedCoupon,
    customer,
    clearCart,
    setLastOrderResult,
    showToast,
  } = useStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Uttar Pradesh');
  const [pinCode, setPinCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'upi' | 'razorpay'>('cod');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (customer) {
      setFullName((prev) => prev || customer.fullName || '');
      setPhone((prev) => prev || customer.phone || '');
      setEmail((prev) => prev || customer.email || '');
      setAddress((prev) => prev || customer.addressLine || '');
      setCity((prev) => prev || customer.city || '');
      if (customer.state) setStateName(customer.state);
      setPinCode((prev) => prev || customer.pinCode || '');
    }
  }, [customer]);

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="mt-2 text-sm text-slate-600">Add products before proceeding to checkout.</p>
        <Link
          to="/shop"
          className="mt-6 inline-block px-6 py-3 rounded-md bg-blue-700 text-white text-sm font-semibold"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  const discount = appliedCoupon?.discountAmount || 0;
  const discountedSubtotal = Math.max(0, cartSubtotal - discount);
  const shippingCharge =
    discountedSubtotal >= settings.freeShippingThreshold ? 0 : settings.standardShippingCharge;
  const grandTotal = Math.max(1, discountedSubtotal + shippingCharge);

  const validateStep1 = () => {
    setErrorMsg('');
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return false;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return false;
    }
    if (!email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return false;
    }
    if (address.trim().length < 5) {
      setErrorMsg('Please enter your full street address and landmark.');
      return false;
    }
    if (city.trim().length < 2) {
      setErrorMsg('Please enter your city.');
      return false;
    }
    if (!/^\d{6}$/.test(pinCode.trim())) {
      setErrorMsg('Please enter a valid 6-digit Indian PIN code.');
      return false;
    }
    return true;
  };

  const handlePlaceOrder = async () => {
    if (!validateStep1()) {
      setStep(1);
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const response = await apiFetch<{
        order: OrderRecord;
        razorpay: {
          keyId: string;
          orderId: string;
          amount: number;
          currency: string;
          mode: string;
        } | null;
        whatsappFallbackUrl: string;
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: fullName.trim(),
          customerPhone: phone.trim(),
          customerEmail: email.trim(),
          shippingAddress: address.trim(),
          shippingCity: city.trim(),
          shippingState: stateName,
          shippingPinCode: pinCode.trim(),
          paymentMethod,
          couponCode: appliedCoupon?.code || null,
          items: cart.map((c) => ({
            productId: c.productId,
            quantity: c.quantity,
            variantLabel: c.variantLabel,
          })),
        }),
      });

      if (paymentMethod === 'razorpay' && response.razorpay) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          await apiFetch('/api/payments/razorpay/fail', {
            method: 'POST',
            body: JSON.stringify({
              orderNumber: response.order.orderNumber,
              reason: 'Razorpay Checkout SDK could not be loaded in browser.',
            }),
          });
          setErrorMsg('Unable to load Razorpay Checkout. Please check your connection and try again.');
          setSubmitting(false);
          return;
        }

        const rzp = new window.Razorpay({
          key: response.razorpay.keyId,
          amount: response.razorpay.amount,
          currency: response.razorpay.currency,
          name: settings.businessName,
          description: `Order ${response.order.orderNumber}`,
          order_id: response.razorpay.orderId,
          prefill: {
            name: fullName.trim(),
            email: email.trim(),
            contact: phone.trim(),
          },
          theme: { color: '#1D4ED8' },
          handler: async (paymentResp: Record<string, unknown>) => {
            try {
              const verified = await apiFetch<{
                verified: boolean;
                order: OrderRecord;
                whatsappFallbackUrl: string;
              }>('/api/payments/razorpay/verify', {
                method: 'POST',
                body: JSON.stringify({
                  orderNumber: response.order.orderNumber,
                  razorpay_order_id: String(paymentResp.razorpay_order_id || ''),
                  razorpay_payment_id: String(paymentResp.razorpay_payment_id || ''),
                  razorpay_signature: String(paymentResp.razorpay_signature || ''),
                }),
              });

              setLastOrderResult({
                order: verified.order,
                whatsappFallbackUrl: verified.whatsappFallbackUrl,
              });
              clearCart();
              showToast('Payment verified and order confirmed!', 'success');
              navigate('/order-success');
            } catch (verifyErr) {
              setErrorMsg(
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'Razorpay signature verification failed.'
              );
              setSubmitting(false);
            }
          },
          modal: {
            ondismiss: async () => {
              await apiFetch('/api/payments/razorpay/fail', {
                method: 'POST',
                body: JSON.stringify({
                  orderNumber: response.order.orderNumber,
                  reason: 'Payment modal dismissed before completion.',
                }),
              }).catch(() => {});
              setErrorMsg('Razorpay payment was cancelled before completion. No payment was captured.');
              setSubmitting(false);
            },
          },
        });

        rzp.on('payment.failed', async (failEvent: Record<string, unknown>) => {
          const errObj = (failEvent.error || {}) as { description?: string };
          await apiFetch('/api/payments/razorpay/fail', {
            method: 'POST',
            body: JSON.stringify({
              orderNumber: response.order.orderNumber,
              reason: errObj.description || 'Payment declined by Razorpay.',
            }),
          }).catch(() => {});
          setErrorMsg(errObj.description || 'Razorpay payment failed. Please retry or use COD/UPI.');
          setSubmitting(false);
        });

        rzp.open();
        return;
      }

      // COD or UPI order stored in PostgreSQL
      setLastOrderResult({
        order: response.order,
        whatsappFallbackUrl: response.whatsappFallbackUrl,
      });
      clearCart();
      showToast(`Order ${response.order.orderNumber} placed successfully!`, 'success');
      navigate('/order-success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order.');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-6">Checkout</h1>

      {/* 3-Step Indicator */}
      <div className="grid grid-cols-3 gap-3 mb-8">
        {[
          { num: 1 as const, label: '1. Delivery Details' },
          { num: 2 as const, label: '2. Order Review' },
          { num: 3 as const, label: '3. Payment' },
        ].map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => {
              if (s.num === 1 || validateStep1()) setStep(s.num);
            }}
            className={`px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-lg border text-center transition-colors cursor-pointer ${
              step === s.num
                ? 'border-blue-700 bg-blue-50 text-blue-800'
                : step > s.num
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {/* Step 1: Delivery Details */}
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-lg font-bold text-slate-900">Shipping Address</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajesh Verma"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rajesh@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  House / Flat / Street Address *
                </label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House no., street name, area, and nearby landmark"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">City *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Lucknow"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">State *</label>
                  <select
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    PIN Code *
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="226001"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (validateStep1()) setStep(2);
                  }}
                  className="px-6 py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Continue to Order Review
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Order Review */}
          {step === 2 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">Review Your Items</h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  Edit Address
                </button>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700">
                <p className="font-semibold text-slate-900">
                  {fullName} · <span className="font-mono">{phone}</span>
                </p>
                <p className="mt-1">
                  {address}, {city}, {stateName} - <span className="font-mono">{pinCode}</span>
                </p>
                <p className="text-xs text-slate-500 mt-1">{email}</p>
              </div>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {cart.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantLabel}`}
                    className="p-4 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.variantLabel} · Qty {item.quantity} × {formatINR(item.price)}
                      </p>
                    </div>
                    <p className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                      {formatINR(item.price * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 text-sm font-semibold border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-6 py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Continue to Payment
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Payment Options */}
          {step === 3 && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold text-slate-900">Select Payment Method</h2>

              <div className="space-y-3">
                {settings.codEnabled && (
                  <label
                    className={`flex items-start gap-3.5 p-4 rounded-xl border-2 cursor-pointer transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-blue-700 bg-blue-50/40'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                      className="mt-1"
                    />
                    <Truck className="w-5 h-5 text-slate-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-slate-900">Cash on Delivery (COD)</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Pay {formatINR(grandTotal)} in cash or UPI upon delivery at your doorstep.
                      </p>
                    </div>
                  </label>
                )}

                {settings.upiEnabled && (
                  <label
                    className={`flex items-start gap-3.5 p-4 rounded-xl border-2 cursor-pointer transition-colors ${
                      paymentMethod === 'upi'
                        ? 'border-blue-700 bg-blue-50/40'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'upi'}
                      onChange={() => setPaymentMethod('upi')}
                      className="mt-1"
                    />
                    <Smartphone className="w-5 h-5 text-slate-700 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-slate-900">Direct UPI Payment</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Pay via Google Pay, PhonePe, Paytm, or BHIM to{' '}
                        <span className="font-mono font-semibold text-slate-900">{settings.upiId}</span>{' '}
                        and share confirmation on WhatsApp.
                      </p>
                    </div>
                  </label>
                )}

                <label
                  className={`flex items-start gap-3.5 p-4 rounded-xl border-2 cursor-pointer transition-colors ${
                    paymentMethod === 'razorpay'
                      ? 'border-blue-700 bg-blue-50/40'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                    className="mt-1"
                  />
                  <CreditCard className="w-5 h-5 text-blue-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Razorpay Online Payment (Cards, UPI, NetBanking)
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Server-side order creation with HMAC-SHA256 cryptographic signature
                      verification · Mode:{' '}
                      <span className="font-mono uppercase">{settings.razorpayMode}</span>
                    </p>
                    {!settings.razorpayConfigured && (
                      <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                        Note: Razorpay server keys (<code className="font-mono">RAZORPAY_KEY_ID</code>{' '}
                        / <code className="font-mono">RAZORPAY_KEY_SECRET</code>) are not configured in
                        Secrets yet. Online payments are never faked; configure keys in Secrets or
                        select COD / UPI.
                      </p>
                    )}
                  </div>
                </label>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 text-sm font-semibold border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handlePlaceOrder}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Processing Order...'
                      : paymentMethod === 'razorpay'
                        ? `Pay ${formatINR(grandTotal)} with Razorpay`
                        : `Confirm Order · ${formatINR(grandTotal)}`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Order Totals */}
        <aside className="lg:col-span-4 bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4 lg:sticky lg:top-24">
          <h2 className="text-base font-bold text-slate-900">Price Details</h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Items ({cart.reduce((s, i) => s + i.quantity, 0)})</span>
              <span className="font-mono tabular-nums text-slate-900">{formatINR(cartSubtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon ({appliedCoupon?.code})</span>
                <span className="font-mono tabular-nums">-{formatINR(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Delivery</span>
              <span className="font-mono tabular-nums text-slate-900">
                {shippingCharge === 0 ? 'Free' : formatINR(shippingCharge)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 pt-3 border-t border-slate-200">
              <span>Payable Total</span>
              <span className="font-mono tabular-nums">{formatINR(grandTotal)}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 text-xs text-slate-600 space-y-1.5">
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Prices are verified server-side before order creation.</span>
            </p>
            <p className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Instant order ID &amp; WhatsApp confirmation link provided.</span>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
