import React, { useState } from 'react';
import { CheckCircle2, Clock, Package, Search, Truck, XCircle } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { apiFetch } from '../lib/api';
import { formatINR } from '../lib/i18n';
import type { OrderRecord } from '../types/store';

const STAGES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export function OrderTrackingPage() {
  const { query } = useRouter();
  const [orderNumber, setOrderNumber] = useState(query.get('orderNumber') || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<OrderRecord | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setOrder(null);
    try {
      const data = await apiFetch<OrderRecord>(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber.trim())}&phone=${encodeURIComponent(phone.trim())}`
      );
      setOrder(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  const currentStageIdx = order ? STAGES.indexOf(order.orderStatus) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="max-w-xl">
        <h1 className="text-3xl font-bold text-slate-900">Track Your Order</h1>
        <p className="mt-2 text-sm text-slate-600">
          Enter your Order Number (for example, <span className="font-mono">APS-20261127-XXXXXX</span>)
          and the 10-digit mobile number used at checkout.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="mt-6 bg-slate-50 border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
      >
        <div className="sm:col-span-5">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Order Number</label>
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="APS-YYYYMMDD-XXXXXX"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white font-mono uppercase"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Registered Mobile Number
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit mobile"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white font-mono"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <Search className="w-4 h-4" />
            <span>{loading ? 'Checking...' : 'Track'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-6 p-4 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          {error}
        </div>
      )}

      {order && (
        <div className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500 font-mono">{order.orderNumber}</p>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5 capitalize">
                Status: {order.orderStatus}
              </h2>
              <p className="text-sm text-slate-600 mt-1">{order.trackingNote}</p>
            </div>
            <div className="text-sm sm:text-right">
              <p className="font-mono font-bold text-slate-900 text-lg tabular-nums">
                {formatINR(order.grandTotal)}
              </p>
              <p className="text-xs text-slate-500 uppercase">
                {order.paymentMethod} · Payment {order.paymentStatus}
              </p>
            </div>
          </div>

          {order.orderStatus === 'cancelled' ? (
            <div className="flex items-center gap-3 p-4 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
              <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <span>This order has been cancelled.</span>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2">
              {[
                { key: 'pending', label: 'Placed', icon: Clock },
                { key: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
                { key: 'processing', label: 'Packing', icon: Package },
                { key: 'shipped', label: 'Shipped', icon: Truck },
                { key: 'delivered', label: 'Delivered', icon: CheckCircle2 },
              ].map((st, idx) => {
                const Icon = st.icon;
                const reached = idx <= currentStageIdx;
                return (
                  <div key={st.key} className="flex flex-col items-center text-center">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                        reached
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'bg-slate-50 border-slate-300 text-slate-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`mt-2 text-[11px] sm:text-xs font-medium ${
                        reached ? 'text-slate-900 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-5 border-t border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Items Delivering to {order.shippingCity}, {order.shippingState} ({order.shippingPinCode})
            </h3>
            <div className="divide-y divide-slate-100">
              {order.items.map((it, idx) => (
                <div key={idx} className="py-2.5 flex justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{it.productName}</p>
                    <p className="text-xs text-slate-500">
                      {it.variantLabel} · Qty {it.quantity}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(it.lineTotal)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
