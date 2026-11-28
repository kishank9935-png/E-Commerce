import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiFetch } from '../lib/api';
import { DICTIONARY } from '../lib/i18n';
import type {
  CartItem,
  Category,
  CustomerProfile,
  Language,
  OrderRecord,
  Product,
  StoreSettings,
} from '../types/store';

const CART_STORAGE_KEY = 'apna_shopping_cart_v1';
const WISHLIST_STORAGE_KEY = 'apna_shopping_wishlist_v1';
const LANG_STORAGE_KEY = 'apna_shopping_lang_v1';

const DEFAULT_SETTINGS: StoreSettings = {
  id: 1,
  businessName: 'Apna Shopping Store',
  businessNameHi: 'अपना शॉपिंग स्टोर',
  tagline: 'Everyday Indian Retail, Delivered Nationwide',
  logoUrl: '',
  contactPhone: '+91 6392199296',
  whatsappNumber: '+91 6392199296',
  supportEmail: 'support@apnashoppingstore.in',
  address: '24 Civil Lines Commercial Complex, Lucknow, Uttar Pradesh 226001, India',
  freeShippingThreshold: 999,
  standardShippingCharge: 79,
  razorpayMode: 'test',
  codEnabled: true,
  upiEnabled: true,
  upiId: 'apnashoppingstore@upi',
  announcementText:
    'Free delivery across India on orders above ₹999 · WhatsApp Support: +91 6392199296',
  announcementTextHi:
    '₹999 से अधिक के ऑर्डर पर पूरे भारत में मुफ़्त डिलीवरी · व्हाट्सएप सहायता: +91 6392199296',
};

interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface StoreContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  settings: StoreSettings;
  refreshSettings: () => Promise<void>;
  categories: Category[];
  refreshCategories: () => Promise<void>;
  firebaseUser: User | null;
  authLoading: boolean;
  customer: CustomerProfile | null;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<CustomerProfile | null>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (product: Product, quantity?: number, variantLabel?: string) => void;
  updateCartQty: (productId: number, variantLabel: string, quantity: number) => void;
  removeFromCart: (productId: number, variantLabel: string) => void;
  clearCart: () => void;
  appliedCoupon: { code: string; discountAmount: number; description: string } | null;
  setAppliedCoupon: (
    coupon: { code: string; discountAmount: number; description: string } | null
  ) => void;
  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;
  lastOrderResult: { order: OrderRecord; whatsappFallbackUrl: string } | null;
  setLastOrderResult: (
    data: { order: OrderRecord; whatsappFallbackUrl: string } | null
  ) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
  toast: ToastMessage | null;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = readStoredJson<string>(LANG_STORAGE_KEY, 'en');
    return saved === 'hi' ? 'hi' : 'en';
  });

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => readStoredJson<CartItem[]>(CART_STORAGE_KEY, []));
  const [wishlistIds, setWishlistIds] = useState<number[]>(() =>
    readStoredJson<number[]>(WISHLIST_STORAGE_KEY, [])
  );
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    description: string;
  } | null>(null);
  const [lastOrderResult, setLastOrderResult] = useState<{
    order: OrderRecord;
    whatsappFallbackUrl: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, JSON.stringify(lang));
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key: string) => DICTIONARY[language][key] || DICTIONARY.en[key] || key,
    [language]
  );

  const refreshSettings = useCallback(async () => {
    try {
      const data = await apiFetch<StoreSettings>('/api/settings');
      setSettings(data);
    } catch (err) {
      console.error('Settings load error:', err);
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const data = await apiFetch<Category[]>('/api/categories');
      setCategories(data);
    } catch (err) {
      console.error('Categories load error:', err);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
    refreshCategories();
  }, [refreshSettings, refreshCategories]);

  // Persist cart to localStorage always, and sync to PostgreSQL when signed in
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
    if (firebaseUser) {
      apiFetch('/api/cart/sync', {
        method: 'PUT',
        body: JSON.stringify({
          items: cart.map((c) => ({
            productId: c.productId,
            variantLabel: c.variantLabel,
            quantity: c.quantity,
          })),
        }),
      }).catch(() => {});
    }
  }, [cart, firebaseUser]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setCustomer(null);
      setIsAdmin(false);
      return;
    }
    try {
      const me = await apiFetch<{ customer: CustomerProfile; isAdmin: boolean }>('/api/auth/me', {
        requireAuth: true,
      });
      setCustomer(me.customer);
      setIsAdmin(me.isAdmin);

      // Sync wishlist from DB
      const dbWishlist = await apiFetch<number[]>('/api/wishlist', { requireAuth: true }).catch(
        () => []
      );
      if (dbWishlist.length > 0) {
        setWishlistIds((prev) => Array.from(new Set([...prev, ...dbWishlist])));
      }

      // Merge DB cart if local cart is empty
      const dbCart = await apiFetch<CartItem[]>('/api/cart', { requireAuth: true }).catch(() => []);
      if (dbCart.length > 0) {
        setCart((prev) => (prev.length === 0 ? dbCart : prev));
      }
    } catch (err) {
      console.error('Failed to sync profile:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await refreshProfile();
      } else {
        setCustomer(null);
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, [refreshProfile]);

  const signInWithGoogle = useCallback(async (): Promise<CustomerProfile | null> => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
      const me = await apiFetch<{ customer: CustomerProfile; isAdmin: boolean }>('/api/auth/me', {
        requireAuth: true,
      });
      setCustomer(me.customer);
      setIsAdmin(me.isAdmin);
      showToast(`Signed in as ${me.customer.fullName || me.customer.email}`, 'success');
      return me.customer;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in cancelled or failed.';
      showToast(message, 'error');
      return null;
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setCustomer(null);
    setIsAdmin(false);
    showToast('You have been signed out.', 'info');
  }, [showToast]);

  const addToCart = useCallback(
    (product: Product, quantity = 1, variantLabel?: string) => {
      if (product.stock <= 0) {
        showToast('This product is currently out of stock.', 'error');
        return;
      }
      const chosenVariant =
        variantLabel ||
        (product.variantsJson?.[0]?.options?.[0]
          ? product.variantsJson.map((g) => `${g.name}: ${g.options[0]}`).join(' / ')
          : 'Standard');

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === product.id && i.variantLabel === chosenVariant
        );
        if (idx >= 0) {
          const next = [...prev];
          const nextQty = Math.min(product.stock, next[idx].quantity + quantity);
          next[idx] = { ...next[idx], quantity: nextQty };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            sku: product.sku,
            name: product.name,
            brand: product.brand,
            price: product.price,
            originalPrice: product.originalPrice,
            imageUrl: product.imageUrl,
            variantLabel: chosenVariant,
            quantity: Math.min(product.stock, quantity),
            stock: product.stock,
          },
        ];
      });
      showToast(`Added "${product.name}" to cart`, 'success');
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    (productId: number, variantLabel: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) =>
          prev.filter((i) => !(i.productId === productId && i.variantLabel === variantLabel))
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.variantLabel === variantLabel
            ? { ...i, quantity: Math.min(Math.max(1, quantity), Math.max(1, i.stock)) }
            : i
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: number, variantLabel: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.variantLabel === variantLabel))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCoupon(null);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      const exists = wishlistIds.includes(productId);
      setWishlistIds((prev) =>
        exists ? prev.filter((id) => id !== productId) : [...prev, productId]
      );
      showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist', 'info');
      if (auth.currentUser) {
        apiFetch('/api/wishlist/toggle', {
          method: 'POST',
          requireAuth: true,
          body: JSON.stringify({ productId }),
        }).catch(() => {});
      }
    },
    [wishlistIds, showToast]
  );

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cart]
  );

  return (
    <StoreContext.Provider
      value={{
        language,
        setLanguage,
        t,
        settings,
        refreshSettings,
        categories,
        refreshCategories,
        firebaseUser,
        authLoading,
        customer,
        isAdmin,
        signInWithGoogle,
        logout,
        refreshProfile,
        cart,
        cartCount,
        cartSubtotal,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        appliedCoupon,
        setAppliedCoupon,
        wishlistIds,
        toggleWishlist,
        lastOrderResult,
        setLastOrderResult,
        showToast,
        toast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
