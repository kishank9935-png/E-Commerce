import { CheckCircle2, MessageCircle, Printer, Search, ShoppingBag } from 'lucide-react';
import { Link } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/i18n';

export function OrderSuccessPage() {
  const { lastOrderResult, settings } = useStore();

  if (!lastOrderResult) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-slate-900">No Recent Order in Session</h1>
        <p className="mt-2 text-sm text-slate-600">
          You can track any previously placed order using your Order Number and Mobile Number, or
          view your order history in My Orders.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/track-order"
            className="px-5 py-2.5 rounded-md bg-blue-700 text-white text-sm font-semibold"
          >
            Track Order
          </Link>
          <Link
            to="/orders"
            className="px-5 py-2.5 rounded-md border border-slate-300 text-slate-800 text-sm font-semibold"
          >
            My Orders
          </Link>
        </div>
      </div>
    );
  }

  const { order, whatsappFallbackUrl } = lastOrderResult;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                Order Stored Successfully
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-0.5">
                Thank you, {order.customerName}!
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Order <span className="font-mono font-bold text-slate-900">{order.orderNumber}</span>{' '}
                has been recorded in {settings.businessName}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50 text-slate-800 self-start cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        </div>

        {/* Meta Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-b border-slate-200 text-sm">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase mb-1.5">Shipping To</p>
            <p className="font-semibold text-slate-900">{order.customerName}</p>
            <p className="text-slate-600 mt-0.5">{order.shippingAddress}</p>
            <p className="text-slate-600">
              {order.shippingCity}, {order.shippingState} -{' '}
              <span className="font-mono">{order.shippingPinCode}</span>
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono">
              {order.customerPhone} · {order.customerEmail}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase mb-1.5">Order &amp; Payment</p>
            <dl className="space-y-1 text-slate-600">
              <div className="flex justify-between">
                <dt>Order Status:</dt>
                <dd className="font-semibold text-slate-900 capitalize">{order.orderStatus}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Payment Method:</dt>
                <dd className="font-semibold text-slate-900 uppercase">{order.paymentMethod}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Payment Status:</dt>
                <dd className="font-semibold text-slate-900 capitalize">{order.paymentStatus}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Order Date:</dt>
                <dd className="font-mono text-xs">
                  {new Date(order.createdAt).toLocaleDateString('en-IN')}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* UPI Payment Note if UPI selected */}
        {order.paymentMethod === 'upi' && order.paymentStatus === 'pending' && (
          <div className="my-5 p-4 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
            <p className="font-semibold">Complete UPI Transfer</p>
            <p className="mt-1">
              Please transfer{' '}
              <strong className="font-mono">{formatINR(order.grandTotal)}</strong> to UPI ID{' '}
              <strong className="font-mono">{settings.upiId}</strong> with reference{' '}
              <strong className="font-mono">{order.orderNumber}</strong>, then share your payment
              screenshot via WhatsApp below for immediate dispatch.
            </p>
          </div>
        )}

        {/* Itemized Table */}
        <div className="py-6 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Ordered Products</h2>
          <div className="divide-y divide-slate-100">
            {order.items.map((item, idx) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{item.productName}</p>
                  <p className="text-xs text-slate-500">
                    SKU: <span className="font-mono">{item.sku}</span> · {item.variantLabel} · Qty{' '}
                    {item.quantity} × {formatINR(item.unitPrice)}
                  </p>
                </div>
                <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                  {formatINR(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className="py-5 space-y-2 text-sm max-w-xs ml-auto">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatINR(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
              <span className="font-mono tabular-nums">-{formatINR(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>Shipping</span>
            <span className="font-mono tabular-nums">
              {order.shippingCharge === 0 ? 'Free' : formatINR(order.shippingCharge)}
            </span>
          </div>
          <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
            <span>Grand Total</span>
            <span className="font-mono tabular-nums">{formatINR(order.grandTotal)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="no-print pt-6 border-t border-slate-200 flex flex-wrap items-center gap-3">
          <a
            href={whatsappFallbackUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Send Order Confirmation on WhatsApp</span>
          </a>

          <Link
            to={`/track-order?orderNumber=${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
          >
            <Search className="w-4 h-4" />
            <span>Track Order</span>
          </Link>

          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold"
          >
            <span>Continue Shopping</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
