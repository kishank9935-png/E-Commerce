import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  Edit3,
  MessageCircle,
  Package,
  Plus,
  Printer,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, getAuthHeaders } from '../lib/api';
import { buildWhatsAppSupportUrl, formatINR } from '../lib/i18n';
import type {
  AdminAnalytics,
  Category,
  CouponRecord,
  CustomerProfile,
  OrderRecord,
  Product,
  StoreSettings,
} from '../types/store';

type AdminTab = 'analytics' | 'orders' | 'products' | 'catalog' | 'customers' | 'settings';

interface AdminCustomerRow extends CustomerProfile {
  orderCount: number;
  totalSpend: number;
  orders: OrderRecord[];
}

export function AdminDashboardPage() {
  const {
    firebaseUser,
    authLoading,
    isAdmin,
    signInWithGoogle,
    categories,
    refreshCategories,
    settings,
    refreshSettings,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'percentage' as 'percentage' | 'flat',
    discountValue: 10,
    minOrderAmount: 500,
    maxDiscount: 300,
  });
  const [newCategory, setNewCategory] = useState({
    name: '',
    nameHi: '',
    description: '',
  });

  const [customersList, setCustomersList] = useState<AdminCustomerRow[]>([]);
  const [expandedCustomerId, setExpandedCustomerId] = useState<number | null>(null);

  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const loadAnalytics = useCallback(async () => {
    const data = await apiFetch<AdminAnalytics>('/api/admin/analytics', { requireAuth: true });
    setAnalytics(data);
  }, []);

  const loadOrders = useCallback(async () => {
    const qs = new URLSearchParams();
    if (orderSearch.trim()) qs.set('q', orderSearch.trim());
    if (orderStatusFilter !== 'all') qs.set('status', orderStatusFilter);
    const data = await apiFetch<OrderRecord[]>(`/api/admin/orders?${qs.toString()}`, {
      requireAuth: true,
    });
    setOrders(data);
  }, [orderSearch, orderStatusFilter]);

  const loadProducts = useCallback(async () => {
    const qs = new URLSearchParams({ limit: '120', sort: 'latest' });
    if (productSearch.trim()) qs.set('q', productSearch.trim());
    const data = await apiFetch<{ products: Product[] }>(`/api/products?${qs.toString()}`);
    setProducts(data.products);
  }, [productSearch]);

  const loadCoupons = useCallback(async () => {
    const data = await apiFetch<CouponRecord[]>('/api/admin/coupons', { requireAuth: true });
    setCoupons(data);
  }, []);

  const loadCustomers = useCallback(async () => {
    const data = await apiFetch<AdminCustomerRow[]>('/api/admin/customers', { requireAuth: true });
    setCustomersList(data);
  }, []);

  useEffect(() => {
    if (!firebaseUser || !isAdmin) return;
    if (activeTab === 'analytics') loadAnalytics().catch(() => {});
    if (activeTab === 'orders') loadOrders().catch(() => {});
    if (activeTab === 'products') loadProducts().catch(() => {});
    if (activeTab === 'catalog') {
      loadCoupons().catch(() => {});
      refreshCategories().catch(() => {});
    }
    if (activeTab === 'customers') loadCustomers().catch(() => {});
  }, [
    firebaseUser,
    isAdmin,
    activeTab,
    loadAnalytics,
    loadOrders,
    loadProducts,
    loadCoupons,
    loadCustomers,
    refreshCategories,
  ]);

  if (authLoading) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-sm text-slate-500">Verifying admin session...</div>;
  }

  if (!firebaseUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <ShieldAlert className="w-10 h-10 text-blue-700 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-slate-900">Admin Portal Sign-In</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with an authorized Store Admin Google account to access orders, products, and
          website settings.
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

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-slate-900">Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-600">
          Signed in as <strong className="font-mono">{firebaseUser.email}</strong>, which does not
          have admin permissions. Sign in with the store owner account or add this email to{' '}
          <code className="font-mono">ADMIN_EMAILS</code>.
        </p>
      </div>
    );
  }

  const handleStatusUpdate = async (
    orderId: number,
    orderStatus: string,
    paymentStatus?: string
  ) => {
    try {
      await apiFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ orderStatus, paymentStatus }),
      });
      showToast(`Order updated to ${orderStatus}`, 'success');
      await loadOrders();
      await loadAnalytics();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder((prev) =>
          prev
            ? {
                ...prev,
                orderStatus,
                paymentStatus: paymentStatus || prev.paymentStatus,
              }
            : null
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  const handleExportOrdersCsv = async () => {
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/admin/orders/export', { headers });
      if (!resp.ok) throw new Error('Export failed');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `apna-shopping-orders-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Unable to export CSV.', 'error');
    }
  };

  const handleImageFileUpload = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      showToast('Please select an image smaller than 2 MB.', 'error');
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ url: string }>('/api/admin/upload-image', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ dataUrl }),
      });
      setEditingProduct((prev) => (prev ? { ...prev, imageUrl: res.url } : prev));
      showToast('Image uploaded successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    try {
      const payload = {
        sku: editingProduct.sku || '',
        name: editingProduct.name || '',
        nameHi: editingProduct.nameHi || '',
        description: editingProduct.description || '',
        categoryId: Number(editingProduct.categoryId || categories[0]?.id || 1),
        brand: editingProduct.brand || 'Apna Essentials',
        price: Number(editingProduct.price || 0),
        originalPrice: Number(editingProduct.originalPrice || editingProduct.price || 0),
        stock: Number(editingProduct.stock ?? 0),
        imageUrl:
          editingProduct.imageUrl || '/src/assets/images/cat_daily_living_1795847832203.jpg',
        isFeatured: Boolean(editingProduct.isFeatured),
        isBestSeller: Boolean(editingProduct.isBestSeller),
        isTrending: Boolean(editingProduct.isTrending),
        isNewArrival: Boolean(editingProduct.isNewArrival),
        isSpecialOffer: Boolean(editingProduct.isSpecialOffer),
      };

      if (editingProduct.id) {
        await apiFetch(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          requireAuth: true,
          body: JSON.stringify(payload),
        });
        showToast('Product updated.', 'success');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          requireAuth: true,
          body: JSON.stringify(payload),
        });
        showToast('New product added to catalog.', 'success');
      }
      setEditingProduct(null);
      await loadProducts();
      await refreshCategories();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save product.', 'error');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE', requireAuth: true });
      showToast('Product deleted.', 'info');
      await loadProducts();
      await refreshCategories();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(newCategory),
      });
      setNewCategory({ name: '', nameHi: '', description: '' });
      showToast('Category created.', 'success');
      await refreshCategories();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create category.', 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          ...newCoupon,
          code: newCoupon.code.toUpperCase(),
          isActive: true,
        }),
      });
      setNewCoupon({
        code: '',
        description: '',
        discountType: 'percentage',
        discountValue: 10,
        minOrderAmount: 500,
        maxDiscount: 300,
      });
      showToast('Coupon created.', 'success');
      await loadCoupons();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create coupon.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({
          businessName: settingsDraft.businessName,
          businessNameHi: settingsDraft.businessNameHi,
          tagline: settingsDraft.tagline,
          logoUrl: settingsDraft.logoUrl,
          contactPhone: settingsDraft.contactPhone,
          whatsappNumber: settingsDraft.whatsappNumber,
          supportEmail: settingsDraft.supportEmail,
          address: settingsDraft.address,
          freeShippingThreshold: Number(settingsDraft.freeShippingThreshold),
          standardShippingCharge: Number(settingsDraft.standardShippingCharge),
          razorpayMode: settingsDraft.razorpayMode,
          codEnabled: settingsDraft.codEnabled,
          upiEnabled: settingsDraft.upiEnabled,
          upiId: settingsDraft.upiId,
          announcementText: settingsDraft.announcementText,
          announcementTextHi: settingsDraft.announcementTextHi,
        }),
      });
      await refreshSettings();
      showToast('Store settings saved to database.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Settings save failed.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const tabs: { key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'analytics', label: 'Overview', icon: BarChart3 },
    { key: 'orders', label: 'Orders', icon: ShoppingCart },
    { key: 'products', label: 'Products', icon: Package },
    { key: 'catalog', label: 'Categories & Coupons', icon: Tag },
    { key: 'customers', label: 'Customers', icon: Users },
    { key: 'settings', label: 'Store Settings', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
            Store Management Console
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {settings.businessName} Admin
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: ANALYTICS OVERVIEW */}
      {activeTab === 'analytics' && (
        <div className="mt-8 space-y-8">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            {[
              { label: 'Total Revenue', val: formatINR(analytics?.totalRevenue || 0) },
              { label: "Today's Sales", val: formatINR(analytics?.todaySales || 0) },
              { label: 'Total Orders', val: String(analytics?.totalOrders || 0) },
              { label: 'Pending Orders', val: String(analytics?.pendingOrders || 0) },
              { label: 'Completed Orders', val: String(analytics?.completedOrders || 0) },
              { label: 'Customers', val: String(analytics?.totalCustomers || 0) },
              { label: 'Products', val: String(analytics?.totalProducts || 0) },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between"
              >
                <p className="text-xs text-slate-500 font-medium">{kpi.label}</p>
                <p className="mt-2 text-xl font-bold font-mono text-slate-900 tabular-nums">
                  {kpi.val}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Recent Store Orders</h2>
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Manage All Orders
              </button>
            </div>
            {!analytics || analytics.recentOrders.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No customer orders yet. Real orders placed at checkout appear here instantly.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 pr-4">Order #</th>
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5 pr-4">Payment</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.recentOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3 pr-4 font-mono text-xs font-semibold">{ord.orderNumber}</td>
                        <td className="py-3 pr-4">
                          {ord.customerName} · <span className="text-xs text-slate-500">{ord.shippingCity}</span>
                        </td>
                        <td className="py-3 pr-4 uppercase text-xs">
                          {ord.paymentMethod} ({ord.paymentStatus})
                        </td>
                        <td className="py-3 pr-4 capitalize text-xs font-semibold">{ord.orderStatus}</td>
                        <td className="py-3 text-right font-mono font-semibold tabular-nums">
                          {formatINR(ord.grandTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ORDER MANAGEMENT */}
      {activeTab === 'orders' && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-1 gap-3 max-w-xl">
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order #, name, phone, city..."
                className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Orders CSV</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {orders.length === 0 ? (
              <p className="p-10 text-center text-sm text-slate-500">
                No orders match the current search or filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Order</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4">Total</th>
                      <th className="py-3 px-4">Update Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-mono text-xs font-bold text-slate-900">{ord.orderNumber}</p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                          </p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{ord.customerName}</p>
                          <p className="text-xs text-slate-500 font-mono">{ord.customerPhone}</p>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span className="uppercase font-semibold">{ord.paymentMethod}</span>
                          <span className="mx-1">·</span>
                          <span className="capitalize text-slate-600">{ord.paymentStatus}</span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold tabular-nums">
                          {formatINR(ord.grandTotal)}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={ord.orderStatus}
                            onChange={(e) => handleStatusUpdate(ord.id, e.target.value)}
                            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white capitalize font-medium"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirm Order</option>
                            <option value="processing">Process Order</option>
                            <option value="shipped">Ship Order</option>
                            <option value="delivered">Deliver Order</option>
                            <option value="cancelled">Cancel Order</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(ord)}
                            className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            View / Print
                          </button>
                          <a
                            href={buildWhatsAppSupportUrl(
                              ord.customerPhone,
                              `Hello ${ord.customerName}, update on your ${settings.businessName} Order #${ord.orderNumber}: current status is ${ord.orderStatus.toUpperCase()}.`
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-200 rounded hover:bg-emerald-50"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Printable Order Invoice Modal */}
          {selectedOrder && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
              <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
                <div className="flex items-start justify-between pb-4 border-b border-slate-200">
                  <div>
                    <p className="text-xs font-semibold text-blue-700 uppercase">Tax Invoice / Dispatch Slip</p>
                    <h3 className="text-xl font-bold text-slate-900 font-mono mt-0.5">
                      {selectedOrder.orderNumber}
                    </h3>
                  </div>
                  <div className="no-print flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-700">
                  <div>
                    <p className="font-bold text-slate-900 mb-1">Seller</p>
                    <p>{settings.businessName}</p>
                    <p>{settings.address}</p>
                    <p className="font-mono mt-0.5">{settings.contactPhone}</p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 mb-1">Ship To</p>
                    <p className="font-semibold">{selectedOrder.customerName}</p>
                    <p>{selectedOrder.shippingAddress}</p>
                    <p>
                      {selectedOrder.shippingCity}, {selectedOrder.shippingState} -{' '}
                      {selectedOrder.shippingPinCode}
                    </p>
                    <p className="font-mono mt-0.5">
                      {selectedOrder.customerPhone} · {selectedOrder.customerEmail}
                    </p>
                  </div>
                </div>

                <div className="border-y border-slate-200 py-3 divide-y divide-slate-100 text-sm">
                  {selectedOrder.items.map((it, i) => (
                    <div key={i} className="py-2 flex justify-between">
                      <div>
                        <p className="font-medium text-slate-900">{it.productName}</p>
                        <p className="text-xs text-slate-500">
                          {it.sku} · {it.variantLabel} · {it.quantity} × {formatINR(it.unitPrice)}
                        </p>
                      </div>
                      <span className="font-mono font-semibold tabular-nums">{formatINR(it.lineTotal)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="no-print flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-700">Payment Status:</span>
                    <select
                      value={selectedOrder.paymentStatus}
                      onChange={(e) =>
                        handleStatusUpdate(selectedOrder.id, selectedOrder.orderStatus, e.target.value)
                      }
                      className="px-2.5 py-1 border border-slate-300 rounded bg-white"
                    >
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="failed">Failed</option>
                      <option value="refunded">Refunded</option>
                    </select>
                  </div>
                  <div className="text-right text-sm space-y-1">
                    <p className="text-xs text-slate-500">
                      Subtotal {formatINR(selectedOrder.subtotal)} · Discount -{formatINR(selectedOrder.discountAmount)} · Shipping {formatINR(selectedOrder.shippingCharge)}
                    </p>
                    <p className="text-lg font-bold font-mono text-slate-900">
                      Grand Total: {formatINR(selectedOrder.grandTotal)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRODUCT MANAGEMENT */}
      {activeTab === 'products' && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <input
              type="search"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search products by name, SKU, or brand..."
              className="flex-1 max-w-md px-3.5 py-2 text-sm border border-slate-300 rounded-md"
            />
            <button
              type="button"
              onClick={() =>
                setEditingProduct({
                  sku: `APS-NEW-${Math.floor(100 + Math.random() * 900)}`,
                  name: '',
                  nameHi: '',
                  brand: 'Apna Essentials',
                  categoryId: categories[0]?.id || 1,
                  price: 999,
                  originalPrice: 1499,
                  stock: 25,
                  description: '',
                  imageUrl: '/src/assets/images/cat_daily_living_1795847832203.jpg',
                  isFeatured: false,
                  isBestSeller: false,
                  isTrending: false,
                  isNewArrival: true,
                  isSpecialOffer: false,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Product</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">SKU</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Stock</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((prod) => (
                    <tr key={prod.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900 max-w-xs truncate">
                        {prod.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">{prod.sku}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{prod.categoryName}</td>
                      <td className="py-3 px-4 font-mono font-semibold tabular-nums">
                        {formatINR(prod.price)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">{prod.stock}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => setEditingProduct(prod)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(prod.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 rounded hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Add / Edit Product Modal */}
          {editingProduct && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
              <form
                onSubmit={handleSaveProduct}
                className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <h3 className="text-lg font-bold text-slate-900">
                    {editingProduct.id ? 'Edit Product' : 'Add New Product'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="p-1 text-slate-500 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
                    <input
                      type="text"
                      required
                      value={editingProduct.name || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Hindi Name</label>
                    <input
                      type="text"
                      value={editingProduct.nameHi || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, nameHi: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">SKU *</label>
                    <input
                      type="text"
                      required
                      value={editingProduct.sku || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Brand *</label>
                    <input
                      type="text"
                      required
                      value={editingProduct.brand || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, brand: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
                    <select
                      value={editingProduct.categoryId || categories[0]?.id || 1}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, categoryId: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      {categories.map((c: Category) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Price (₹)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={editingProduct.price ?? 0}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">MRP (₹)</label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={editingProduct.originalPrice ?? 0}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            originalPrice: Number(e.target.value),
                          })
                        }
                        className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Stock</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={editingProduct.stock ?? 0}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })
                        }
                        className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Image URL or Upload (PNG/JPEG/WebP, max 2MB)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={editingProduct.imageUrl || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                      }
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleImageFileUpload(file);
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Description *</label>
                  <textarea
                    rows={3}
                    required
                    value={editingProduct.description || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                  {[
                    { key: 'isFeatured', label: 'Featured' },
                    { key: 'isBestSeller', label: 'Best Seller' },
                    { key: 'isTrending', label: 'Trending' },
                    { key: 'isNewArrival', label: 'New Arrival' },
                    { key: 'isSpecialOffer', label: 'Special Offer' },
                  ].map((flag) => (
                    <label key={flag.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editingProduct[flag.key as keyof Product])}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, [flag.key]: e.target.checked })
                        }
                      />
                      <span>{flag.label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-md cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-md cursor-pointer"
                  >
                    Save Product
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CATEGORIES & COUPONS */}
      {activeTab === 'catalog' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900">Manage Categories</h2>
            <form onSubmit={handleCreateCategory} className="space-y-3 pb-5 border-b border-slate-200">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Category Name (EN)"
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <input
                  type="text"
                  placeholder="Category Name (Hindi)"
                  value={newCategory.nameHi}
                  onChange={(e) => setNewCategory({ ...newCategory, nameHi: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <input
                type="text"
                placeholder="Short description"
                value={newCategory.description}
                onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Add Category
              </button>
            </form>

            <div className="divide-y divide-slate-100 text-sm max-h-80 overflow-y-auto">
              {categories.map((cat) => (
                <div key={cat.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-900">{cat.name}</p>
                    <p className="text-xs text-slate-500">{cat.nameHi}</p>
                  </div>
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {cat.productCount} products
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900">Manage Discount Coupons</h2>
            <form onSubmit={handleCreateCoupon} className="space-y-3 pb-5 border-b border-slate-200">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="CODE (e.g. DIWALI20)"
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono uppercase"
                />
                <select
                  value={newCoupon.discountType}
                  onChange={(e) =>
                    setNewCoupon({
                      ...newCoupon,
                      discountType: e.target.value as 'percentage' | 'flat',
                    })
                  }
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat Amount (₹)</option>
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Description"
                value={newCoupon.description}
                onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Value"
                  value={newCoupon.discountValue}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, discountValue: Number(e.target.value) })
                  }
                  className="px-2.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Min Order ₹"
                  value={newCoupon.minOrderAmount}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, minOrderAmount: Number(e.target.value) })
                  }
                  className="px-2.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Max Off ₹"
                  value={newCoupon.maxDiscount}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, maxDiscount: Number(e.target.value) })
                  }
                  className="px-2.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                Create Coupon
              </button>
            </form>

            <div className="divide-y divide-slate-100 text-sm">
              {coupons.map((cp) => (
                <div key={cp.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono font-bold text-slate-900">
                      {cp.code}{' '}
                      <span className="font-sans text-xs font-normal text-slate-500">
                        · Used {cp.usageCount}×
                      </span>
                    </p>
                    <p className="text-xs text-slate-600">{cp.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/coupons/${cp.id}`, {
                          method: 'PATCH',
                          requireAuth: true,
                          body: JSON.stringify({ isActive: !cp.isActive }),
                        });
                        await loadCoupons();
                      }}
                      className={`px-2.5 py-1 text-xs font-semibold rounded border cursor-pointer ${
                        cp.isActive
                          ? 'border-emerald-300 text-emerald-700 bg-emerald-50'
                          : 'border-slate-300 text-slate-500 bg-slate-50'
                      }`}
                    >
                      {cp.isActive ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/coupons/${cp.id}`, {
                          method: 'DELETE',
                          requireAuth: true,
                        });
                        await loadCoupons();
                      }}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CUSTOMERS */}
      {activeTab === 'customers' && (
        <div className="mt-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {customersList.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No registered customers yet.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {customersList.map((cust) => (
                <div key={cust.id} className="p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        {cust.fullName || 'Customer'}{' '}
                        <span className="text-xs font-normal text-slate-500">({cust.role})</span>
                      </p>
                      <p className="text-xs text-slate-600 font-mono mt-0.5">
                        {cust.email} {cust.phone ? `· ${cust.phone}` : ''}
                      </p>
                      {cust.city && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          {cust.addressLine}, {cust.city}, {cust.state} {cust.pinCode}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="font-mono font-semibold text-slate-900">
                        {cust.orderCount} orders · {formatINR(cust.totalSpend)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCustomerId(expandedCustomerId === cust.id ? null : cust.id)
                        }
                        className="px-3 py-1.5 border border-slate-300 rounded font-semibold hover:bg-slate-50 cursor-pointer"
                      >
                        {expandedCustomerId === cust.id ? 'Hide History' : 'Order History'}
                      </button>
                    </div>
                  </div>
                  {expandedCustomerId === cust.id && (
                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                      {cust.orders.length === 0 ? (
                        <p className="text-slate-500">No orders placed by this customer yet.</p>
                      ) : (
                        cust.orders.map((ord) => (
                          <div key={ord.id} className="flex justify-between py-1">
                            <span className="font-mono font-semibold">{ord.orderNumber}</span>
                            <span className="capitalize">{ord.orderStatus}</span>
                            <span className="font-mono font-semibold">{formatINR(ord.grandTotal)}</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: WEBSITE SETTINGS */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="mt-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 max-w-4xl"
        >
          <h2 className="text-lg font-bold text-slate-900">Storefront &amp; Payment Settings</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name (EN)</label>
              <input
                type="text"
                required
                value={settingsDraft.businessName}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, businessName: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Business Name (Hindi)</label>
              <input
                type="text"
                required
                value={settingsDraft.businessNameHi}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, businessNameHi: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
              <input
                type="text"
                required
                value={settingsDraft.contactPhone}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, contactPhone: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number</label>
              <input
                type="text"
                required
                value={settingsDraft.whatsappNumber}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Support Email</label>
              <input
                type="email"
                required
                value={settingsDraft.supportEmail}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Logo URL (Optional)</label>
              <input
                type="text"
                value={settingsDraft.logoUrl}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, logoUrl: e.target.value })}
                placeholder="https://... or /uploads/..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Business Address</label>
            <input
              type="text"
              required
              value={settingsDraft.address}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Free Shipping Threshold (₹)
              </label>
              <input
                type="number"
                min={0}
                value={settingsDraft.freeShippingThreshold}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, freeShippingThreshold: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Standard Shipping Charge (₹)
              </label>
              <input
                type="number"
                min={0}
                value={settingsDraft.standardShippingCharge}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, standardShippingCharge: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Razorpay Mode</label>
              <select
                value={settingsDraft.razorpayMode}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    razorpayMode: e.target.value as 'test' | 'live',
                  })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="test">Test Mode</option>
                <option value="live">Live Mode</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Direct UPI ID</label>
              <input
                type="text"
                value={settingsDraft.upiId}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, upiId: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md font-mono"
              />
            </div>
            <div className="flex items-end gap-6 pb-2 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsDraft.codEnabled}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, codEnabled: e.target.checked })}
                />
                <span>Enable COD</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsDraft.upiEnabled}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, upiEnabled: e.target.checked })}
                />
                <span>Enable UPI</span>
              </label>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Announcement Bar Text (English)
              </label>
              <input
                type="text"
                value={settingsDraft.announcementText}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Announcement Bar Text (Hindi)
              </label>
              <input
                type="text"
                value={settingsDraft.announcementTextHi}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, announcementTextHi: e.target.value })
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-6 py-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {savingSettings ? 'Saving Settings...' : 'Save Website Settings'}
          </button>
        </form>
      )}
    </div>
  );
}
