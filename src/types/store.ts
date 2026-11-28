export type Language = 'en' | 'hi';

export interface StoreSettings {
  id: number;
  businessName: string;
  businessNameHi: string;
  tagline: string;
  logoUrl: string;
  contactPhone: string;
  whatsappNumber: string;
  supportEmail: string;
  address: string;
  freeShippingThreshold: number;
  standardShippingCharge: number;
  razorpayMode: 'test' | 'live';
  codEnabled: boolean;
  upiEnabled: boolean;
  upiId: string;
  announcementText: string;
  announcementTextHi: string;
  razorpayConfigured?: boolean;
  whatsappApiConfigured?: boolean;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  nameHi: string;
  description: string;
  imageUrl: string;
  iconName: string;
  displayOrder: number;
  isActive: boolean;
  productCount: number;
}

export interface ProductVariantGroup {
  name: string;
  options: string[];
}

export interface Product {
  id: number;
  sku: string;
  slug: string;
  name: string;
  nameHi: string;
  description: string;
  categoryId: number;
  categoryName: string;
  categoryNameHi: string;
  categorySlug: string;
  brand: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  stock: number;
  rating: number;
  ratingCount: number;
  isDemoRating: boolean;
  isDemoProduct: boolean;
  availability: 'in_stock' | 'low_stock' | 'out_of_stock' | string;
  imageUrl: string;
  galleryJson: string[];
  variantsJson: ProductVariantGroup[];
  isFeatured: boolean;
  isBestSeller: boolean;
  isTrending: boolean;
  isNewArrival: boolean;
  isSpecialOffer: boolean;
  createdAt?: string;
}

export interface CartItem {
  productId: number;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  price: number;
  originalPrice: number;
  imageUrl: string;
  variantLabel: string;
  quantity: number;
  stock: number;
}

export interface CustomerProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  role: string;
  createdAt?: string;
}

export interface OrderItemRecord {
  id?: number;
  productId: number | null;
  sku: string;
  productName: string;
  productImage: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPinCode: string;
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingCharge: number;
  grandTotal: number;
  paymentMethod: 'cod' | 'upi' | 'razorpay' | string;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded' | string;
  orderStatus: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | string;
  trackingNote: string;
  createdAt: string;
  updatedAt?: string;
  items: OrderItemRecord[];
  payment?: {
    id: number;
    provider: string;
    mode: string;
    razorpayOrderId: string | null;
    razorpayPaymentId: string | null;
    status: string;
    failureReason: string | null;
  } | null;
}

export interface CouponRecord {
  id: number;
  code: string;
  description: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  isActive: boolean;
  usageCount: number;
  createdAt?: string;
}

export interface AdminAnalytics {
  totalRevenue: number;
  todaySales: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  totalCustomers: number;
  totalProducts: number;
  recentOrders: OrderRecord[];
}
