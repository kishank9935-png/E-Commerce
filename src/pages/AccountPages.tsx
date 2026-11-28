import React, { useEffect, useState } from 'react';
import {
  Heart,
  LogOut,
  MessageCircle,
  Package,
  Printer,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
} from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { apiFetch } from '../lib/api';
import { buildWhatsAppSupportUrl, formatINR } from '../lib/i18n';
import type { OrderRecord, Product } from '../types/store';

export function LoginPage() {
  const { navigate } = useRouter();
  const { firebaseUser, signInWithGoogle, settings } = useStore();
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (firebaseUser) navigate('/account');
  }, [firebaseUser, navigate]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    const res = await signInWithGoogle();
    setSigningIn(false);
    if (res) navigate('/account');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Sign In to {settings.businessName}</h1>
        <p className="mt-2 text-sm text-slate-600">
          Access your saved shipping address, order history, wishlist, and faster checkout.
        </p>

        <button
          type="button"
          disabled={signingIn}
          onClick={handleGoogleSignIn}
          className="mt-6 w-full py-3 px-4 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
        >
          {signingIn ? 'Connecting to Google...' : 'Continue with Google Sign-In'}
        </button>

        <div className="mt-6 pt-5 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
          <span>New customer?</span>
          <Link to="/register" className="font-semibold text-blue-700 hover:underline">
            Create Customer Profile
          </Link>
        </div>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { navigate } = useRouter();
  const { firebaseUser, customer, signInWithGoogle, refreshProfile, showToast } = useStore();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (customer) {
      setFullName(customer.fullName || '');
      setPhone(customer.phone || '');
      setAddressLine(customer.addressLine || '');
      setCity(customer.city || '');
      setStateName(customer.state || '');
      setPinCode(customer.pinCode || '');
    }
  }, [customer]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      const signed = await signInWithGoogle();
      if (!signed) return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          addressLine: addressLine.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
        }),
      });
      await refreshProfile();
      showToast('Customer profile created and saved!', 'success');
      navigate('/account');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Customer Registration</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Sign in with Google and save your default Indian delivery details for one-click checkout.
        </p>

        {!firebaseUser ? (
          <div className="mt-6 space-y-4">
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="w-full py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
            >
              Step 1: Verify Account with Google
            </button>
            <p className="text-xs text-slate-500 text-center">
              Already registered?{' '}
              <Link to="/login" className="text-blue-700 font-semibold hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
              Signed in as <strong className="font-mono">{firebaseUser.email}</strong>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
              <input
                type="text"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">PIN Code</label>
                <input
                  type="text"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving Profile...' : 'Complete Registration'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function MyAccountPage() {
  const {
    firebaseUser,
    authLoading,
    customer,
    isAdmin,
    signInWithGoogle,
    logout,
    refreshProfile,
    showToast,
  } = useStore();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (customer) {
      setFullName(customer.fullName || '');
      setPhone(customer.phone || '');
      setAddressLine(customer.addressLine || '');
      setCity(customer.city || '');
      setStateName(customer.state || '');
      setPinCode(customer.pinCode || '');
    }
  }, [customer]);

  if (authLoading) {
    return <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-slate-500">Loading account...</div>;
  }

  if (!firebaseUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <UserIcon className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-slate-900">Sign In to Manage Your Account</h1>
        <p className="mt-2 text-sm text-slate-600">
          View your orders, update delivery details, and sync your cart across devices.
        </p>
        <button
          type="button"
          onClick={() => signInWithGoogle()}
          className="mt-6 px-6 py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          addressLine: addressLine.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pinCode: pinCode.trim(),
        }),
      });
      await refreshProfile();
      showToast('Profile details updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">My Account</h1>
          <p className="text-sm text-slate-600 mt-1">{firebaseUser.email}</p>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50 text-slate-700 self-start cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-3">
          <Link
            to="/orders"
            className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 hover:border-blue-600 bg-white transition-colors"
          >
            <Package className="w-5 h-5 text-blue-700" />
            <div>
              <p className="text-sm font-bold text-slate-900">My Orders</p>
              <p className="text-xs text-slate-500">View order history &amp; invoices</p>
            </div>
          </Link>
          <Link
            to="/wishlist"
            className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 hover:border-blue-600 bg-white transition-colors"
          >
            <Heart className="w-5 h-5 text-blue-700" />
            <div>
              <p className="text-sm font-bold text-slate-900">Saved Wishlist</p>
              <p className="text-xs text-slate-500">Products saved for later</p>
            </div>
          </Link>
          {isAdmin && (
            <Link
              to="/admin"
              className="flex items-center gap-3 p-4 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              <ShieldCheck className="w-5 h-5 text-blue-700" />
              <div>
                <p className="text-sm font-bold text-blue-900">Admin Dashboard</p>
                <p className="text-xs text-blue-700">Manage products, orders &amp; settings</p>
              </div>
            </Link>
          )}
        </div>

        <form
          onSubmit={handleUpdate}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">Saved Shipping Profile</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address</label>
            <input
              type="text"
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">PIN Code</label>
              <input
                type="text"
                maxLength={6}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MyOrdersPage() {
  const { firebaseUser, authLoading, signInWithGoogle, settings } = useStore();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiFetch<OrderRecord[]>('/api/orders/my', { requireAuth: true })
      .then(setOrders)
      .catch((err) => console.error('My orders load error:', err))
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  if (authLoading) return <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-slate-500">Loading...</div>;

  if (!firebaseUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-slate-900">Sign In to View Your Orders</h1>
        <p className="mt-2 text-sm text-slate-600">
          Or track a guest order anytime from the Track Order page.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="px-5 py-2.5 rounded-md bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            Sign In with Google
          </button>
          <Link
            to="/track-order"
            className="px-5 py-2.5 rounded-md border border-slate-300 text-slate-800 text-sm font-semibold"
          >
            Track Guest Order
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">My Orders</h1>
          <p className="text-sm text-slate-600 mt-1">
            Real order records linked to your account in PostgreSQL.
          </p>
        </div>
        <Link
          to="/shop"
          className="px-4 py-2 rounded-md bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
        >
          Shop More
        </Link>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-32 bg-slate-100 rounded-xl animate-pulse" />
          <div className="h-32 bg-slate-100 rounded-xl animate-pulse" />
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center">
          <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-base font-bold text-slate-900">You haven’t placed any orders yet</p>
          <p className="text-sm text-slate-600 mt-1">
            Orders placed while signed in appear here immediately with live status updates.
          </p>
          <Link
            to="/shop"
            className="mt-5 inline-block px-5 py-2.5 rounded-md bg-blue-700 text-white text-sm font-semibold"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <div key={order.id} className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <p className="font-mono text-sm font-bold text-slate-900">{order.orderNumber}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Placed on {new Date(order.createdAt).toLocaleString('en-IN')} ·{' '}
                    <span className="capitalize font-medium text-slate-800">{order.orderStatus}</span>{' '}
                    · Payment:{' '}
                    <span className="uppercase">{order.paymentMethod}</span> ({order.paymentStatus})
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {formatINR(order.grandTotal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="no-print p-2 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-600 cursor-pointer"
                    aria-label="Print invoice"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="py-3 divide-y divide-slate-100">
                {order.items.map((it, idx) => (
                  <div key={idx} className="py-2 flex justify-between text-sm">
                    <span className="text-slate-700">
                      {it.productName} <span className="text-xs text-slate-500">× {it.quantity}</span>
                    </span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {formatINR(it.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <span>{order.trackingNote}</span>
                <a
                  href={buildWhatsAppSupportUrl(
                    settings.whatsappNumber,
                    `Hello ${settings.businessName}, checking status for my Order #${order.orderNumber}.`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Support</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function WishlistPage() {
  const { wishlistIds } = useStore();
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (wishlistIds.length === 0) {
      setLoading(false);
      setAllProducts([]);
      return;
    }
    setLoading(true);
    apiFetch<{ products: Product[] }>('/api/products?limit=120')
      .then((res) => {
        setAllProducts(res.products.filter((p) => wishlistIds.includes(p.id)));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [wishlistIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">My Wishlist</h1>
      <p className="text-sm text-slate-600 mb-8 tabular-nums">
        {wishlistIds.length} saved product(s)
      </p>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="h-80 bg-slate-100 rounded-lg animate-pulse" />
        </div>
      ) : allProducts.length === 0 ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-12 text-center">
          <Heart className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-base font-bold text-slate-900">Your wishlist is empty</p>
          <p className="text-sm text-slate-600 mt-1">
            Tap the heart icon on any product to save it here.
          </p>
          <Link
            to="/shop"
            className="mt-5 inline-block px-5 py-2.5 rounded-md bg-blue-700 text-white text-sm font-semibold"
          >
            Explore Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {allProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
