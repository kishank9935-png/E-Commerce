import React, { useState } from 'react';
import {
  Grid,
  Heart,
  Home,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Link, useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppSupportUrl } from '../lib/i18n';

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname, navigate } = useRouter();
  const {
    language,
    setLanguage,
    t,
    settings,
    cartCount,
    wishlistIds,
    firebaseUser,
    isAdmin,
    toast,
  } = useStore();

  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  const brandName =
    language === 'hi' && settings.businessNameHi
      ? settings.businessNameHi
      : settings.businessName;

  const announcement =
    language === 'hi' && settings.announcementTextHi
      ? settings.announcementTextHi
      : settings.announcementText;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (q) {
      navigate(`/search?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/shop');
    }
  };

  const navItems = [
    { to: '/shop', label: t('shopAll') },
    { to: '/categories', label: t('categories') },
    { to: '/track-order', label: t('trackOrder') },
    { to: '/about', label: t('about') },
    { to: '/contact', label: t('contact') },
  ];

  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Slim Dismissible Announcement Bar (<= 36px) */}
      {showAnnouncement && !isAdminRoute && (
        <div className="no-print bg-slate-900 text-slate-100 text-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4">
            <p className="truncate font-medium">{announcement}</p>
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                    language === 'en' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <span className="text-slate-500">/</span>
                <button
                  type="button"
                  onClick={() => setLanguage('hi')}
                  className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                    language === 'hi' ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  हिंदी
                </button>
              </div>
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() => setShowAnnouncement(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Primary Header - Clean 3-Zone Top Bar */}
      <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:text-slate-900"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <Link
              to="/"
              className="flex items-center gap-2 font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={brandName}
                  className="h-7 w-auto object-contain"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Store className="w-5 h-5 text-blue-700 shrink-0" />
              )}
              <span>{brandName}</span>
            </Link>
          </div>

          {/* Zone 2: 5 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    active
                      ? 'text-slate-900 border-blue-700 font-semibold'
                      : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                to="/admin"
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  isAdminRoute
                    ? 'text-blue-700 border-blue-700 font-semibold'
                    : 'text-blue-700 border-transparent hover:border-blue-300'
                }`}
              >
                {t('adminPanel')}
              </Link>
            )}
          </nav>

          {/* Zone 3: Search + Compact Utility Affordances + Primary Cart Action */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search store"
              className="p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>

            <Link
              to="/wishlist"
              ariaLabel={t('wishlist')}
              className="hidden sm:inline-flex relative p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
            >
              <Heart className="w-5 h-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-900 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              to={firebaseUser ? '/account' : '/login'}
              ariaLabel={firebaseUser ? t('account') : t('signIn')}
              className="hidden sm:inline-flex p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
            >
              <UserIcon className="w-5 h-5" />
            </Link>

            <Link
              to="/cart"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t('cart')}</span>
              <span className="font-mono tabular-nums bg-blue-900/50 px-1.5 py-0.5 rounded text-xs">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>

        {/* Expandable Search Bar Row */}
        {searchOpen && (
          <div className="border-t border-slate-200 bg-slate-50">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('searchPlaceholder')}
                autoFocus
                className="flex-1 bg-white border border-slate-300 rounded-md px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-md hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 shadow-lg">
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="flex-1 border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-blue-700 text-white text-sm font-medium rounded-md"
              >
                Go
              </button>
            </form>
            <div className="grid grid-cols-2 gap-2 pt-1 text-sm font-medium">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-md text-slate-700 hover:bg-slate-100"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-md text-slate-700 hover:bg-slate-100"
              >
                {t('wishlist')} ({wishlistIds.length})
              </Link>
              <Link
                to={firebaseUser ? '/orders' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-md text-slate-700 hover:bg-slate-100"
              >
                {firebaseUser ? 'My Orders' : t('signIn')}
              </Link>
              <Link
                to="/faq"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-md text-slate-700 hover:bg-slate-100"
              >
                FAQ
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-md text-blue-700 bg-blue-50 font-semibold"
                >
                  {t('adminPanel')}
                </Link>
              )}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-500">Language / भाषा</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={`px-2.5 py-1 rounded ${
                    language === 'en' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('hi')}
                  className={`px-2.5 py-1 rounded ${
                    language === 'hi' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  हिंदी
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Page Content */}
      <main className="flex-1 pb-16 lg:pb-0">{children}</main>

      {/* Professional Multi-Column Footer */}
      {!isAdminRoute && (
        <footer className="no-print bg-slate-950 text-slate-300 border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            <div>
              <Link
                to="/"
                className="inline-flex items-center gap-2 font-display text-lg font-bold text-white"
              >
                <Store className="w-5 h-5 text-blue-400" />
                <span>{settings.businessName}</span>
              </Link>
              <p className="mt-3 text-sm text-slate-400 leading-relaxed">{settings.tagline}</p>
              <p className="mt-4 text-xs text-slate-400 leading-relaxed">{settings.address}</p>
              <div className="mt-4 flex flex-col gap-1.5 text-sm">
                <a
                  href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                  className="text-slate-200 hover:text-white font-mono"
                >
                  Phone: {settings.contactPhone}
                </a>
                <a
                  href={buildWhatsAppSupportUrl(settings.whatsappNumber)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp: {settings.whatsappNumber}</span>
                </a>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white tracking-wide mb-4">Shop</h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/shop" className="hover:text-white transition-colors">
                    Shop All Products
                  </Link>
                </li>
                <li>
                  <Link to="/categories" className="hover:text-white transition-colors">
                    Browse Categories
                  </Link>
                </li>
                <li>
                  <Link to="/shop?section=featured" className="hover:text-white transition-colors">
                    Featured Collection
                  </Link>
                </li>
                <li>
                  <Link to="/shop?section=offer" className="hover:text-white transition-colors">
                    Special Offers
                  </Link>
                </li>
                <li>
                  <Link to="/wishlist" className="hover:text-white transition-colors">
                    My Wishlist
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white tracking-wide mb-4">
                Customer Service
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/track-order" className="hover:text-white transition-colors">
                    Track Your Order
                  </Link>
                </li>
                <li>
                  <Link to="/account" className="hover:text-white transition-colors">
                    My Account
                  </Link>
                </li>
                <li>
                  <Link to="/orders" className="hover:text-white transition-colors">
                    My Orders
                  </Link>
                </li>
                <li>
                  <Link to="/faq" className="hover:text-white transition-colors">
                    Frequently Asked Questions
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-white transition-colors">
                    Contact Us
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    About Us
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white tracking-wide mb-4">Policies</h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link to="/shipping-policy" className="hover:text-white transition-colors">
                    Shipping Policy
                  </Link>
                </li>
                <li>
                  <Link to="/return-policy" className="hover:text-white transition-colors">
                    Return &amp; Refund Policy
                  </Link>
                </li>
                <li>
                  <Link to="/privacy-policy" className="hover:text-white transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-white transition-colors">
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Store Admin Portal</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-800/80">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
              <p>
                © {new Date().getFullYear()} {settings.businessName}. All rights reserved. Prices in
                Indian Rupees (₹).
              </p>
              <p>Payments supported: Cash on Delivery · UPI · Razorpay</p>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (56px height) */}
      {!isAdminRoute && (
        <nav
          aria-label="Mobile Bottom Navigation"
          className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white border-t border-slate-200 grid grid-cols-5 items-center text-[11px] font-medium text-slate-600"
        >
          <Link
            to="/"
            className={`flex flex-col items-center justify-center gap-0.5 h-full ${
              pathname === '/' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            <Home className="w-4 h-4" />
            <span>{t('home')}</span>
          </Link>
          <Link
            to="/shop"
            className={`flex flex-col items-center justify-center gap-0.5 h-full ${
              pathname === '/shop' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Shop</span>
          </Link>
          <Link
            to="/categories"
            className={`flex flex-col items-center justify-center gap-0.5 h-full ${
              pathname === '/categories' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            <Grid className="w-4 h-4" />
            <span>Categories</span>
          </Link>
          <Link
            to="/cart"
            className={`relative flex flex-col items-center justify-center gap-0.5 h-full ${
              pathname === '/cart' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {t('cart')} ({cartCount})
            </span>
          </Link>
          <Link
            to={firebaseUser ? '/account' : '/login'}
            className={`flex flex-col items-center justify-center gap-0.5 h-full ${
              pathname === '/account' || pathname === '/login' ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            <UserIcon className="w-4 h-4" />
            <span>{t('account')}</span>
          </Link>
        </nav>
      )}

      {/* Live Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm px-4 py-3 rounded-lg shadow-lg text-sm font-medium text-white transition-all ${
            toast.tone === 'error'
              ? 'bg-rose-700'
              : toast.tone === 'success'
                ? 'bg-slate-900'
                : 'bg-blue-700'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
