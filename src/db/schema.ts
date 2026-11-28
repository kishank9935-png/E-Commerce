import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface ProductVariantGroup {
  name: string;
  options: string[];
}

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  nameHi: text('name_hi').notNull(),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
  iconName: text('icon_name').notNull().default('Package'),
  displayOrder: integer('display_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  sku: text('sku').notNull().unique(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  nameHi: text('name_hi').notNull().default(''),
  description: text('description').notNull(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'restrict' })
    .notNull(),
  brand: text('brand').notNull(),
  price: integer('price').notNull(),
  originalPrice: integer('original_price').notNull(),
  discountPercent: integer('discount_percent').notNull().default(0),
  stock: integer('stock').notNull().default(25),
  rating: real('rating').notNull().default(4.5),
  ratingCount: integer('rating_count').notNull().default(0),
  isDemoRating: boolean('is_demo_rating').notNull().default(true),
  isDemoProduct: boolean('is_demo_product').notNull().default(true),
  availability: text('availability').notNull().default('in_stock'),
  imageUrl: text('image_url').notNull(),
  galleryJson: jsonb('gallery_json').$type<string[]>().notNull().default([]),
  variantsJson: jsonb('variants_json').$type<ProductVariantGroup[]>().notNull().default([]),
  isFeatured: boolean('is_featured').notNull().default(false),
  isBestSeller: boolean('is_best_seller').notNull().default(false),
  isTrending: boolean('is_trending').notNull().default(false),
  isNewArrival: boolean('is_new_arrival').notNull().default(false),
  isSpecialOffer: boolean('is_special_offer').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  addressLine: text('address_line').notNull().default(''),
  city: text('city').notNull().default(''),
  state: text('state').notNull().default(''),
  pinCode: text('pin_code').notNull().default(''),
  role: text('role').notNull().default('customer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull().default('Store Admin'),
  role: text('role').notNull().default('admin'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coupons = pgTable('coupons', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull(),
  discountType: text('discount_type').notNull().default('percentage'), // 'percentage' | 'flat'
  discountValue: integer('discount_value').notNull(),
  minOrderAmount: integer('min_order_amount').notNull().default(0),
  maxDiscount: integer('max_discount').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  usageCount: integer('usage_count').notNull().default(0),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  customerUid: text('customer_uid'),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  shippingCity: text('shipping_city').notNull(),
  shippingState: text('shipping_state').notNull(),
  shippingPinCode: text('shipping_pin_code').notNull(),
  subtotal: integer('subtotal').notNull(),
  discountAmount: integer('discount_amount').notNull().default(0),
  couponCode: text('coupon_code'),
  shippingCharge: integer('shipping_charge').notNull().default(0),
  grandTotal: integer('grand_total').notNull(),
  paymentMethod: text('payment_method').notNull(), // 'cod' | 'upi' | 'razorpay'
  paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'paid' | 'failed' | 'refunded'
  orderStatus: text('order_status').notNull().default('pending'), // 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  trackingNote: text('tracking_note').notNull().default('Order received and awaiting confirmation.'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  sku: text('sku').notNull(),
  productName: text('product_name').notNull(),
  productImage: text('product_image').notNull(),
  variantLabel: text('variant_label').notNull().default('Standard'),
  unitPrice: integer('unit_price').notNull(),
  quantity: integer('quantity').notNull(),
  lineTotal: integer('line_total').notNull(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  provider: text('provider').notNull(), // 'razorpay' | 'cod' | 'upi'
  mode: text('mode').notNull().default('test'), // 'test' | 'live'
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  razorpaySignature: text('razorpay_signature'),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull().default('INR'),
  status: text('status').notNull().default('pending'), // 'created' | 'verified' | 'failed' | 'pending_cod' | 'pending_upi'
  failureReason: text('failure_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    customerUid: text('customer_uid').notNull(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('wishlists_uid_product_idx').on(table.customerUid, table.productId)]
);

export const cartItems = pgTable('cart_items', {
  id: serial('id').primaryKey(),
  customerUid: text('customer_uid').notNull(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  variantLabel: text('variant_label').notNull().default('Standard'),
  quantity: integer('quantity').notNull().default(1),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const websiteSettings = pgTable('website_settings', {
  id: integer('id').primaryKey(),
  businessName: text('business_name').notNull().default('Apna Shopping Store'),
  businessNameHi: text('business_name_hi').notNull().default('अपना शॉपिंग स्टोर'),
  tagline: text('tagline').notNull().default('Everyday Indian Retail, Delivered Nationwide'),
  logoUrl: text('logo_url').notNull().default(''),
  contactPhone: text('contact_phone').notNull().default('+91 6392199296'),
  whatsappNumber: text('whatsapp_number').notNull().default('+91 6392199296'),
  supportEmail: text('support_email').notNull().default('support@apnashoppingstore.in'),
  address: text('address').notNull().default('24 Civil Lines Commercial Complex, Lucknow, Uttar Pradesh 226001, India'),
  freeShippingThreshold: integer('free_shipping_threshold').notNull().default(999),
  standardShippingCharge: integer('standard_shipping_charge').notNull().default(79),
  razorpayMode: text('razorpay_mode').notNull().default('test'),
  codEnabled: boolean('cod_enabled').notNull().default(true),
  upiEnabled: boolean('upi_enabled').notNull().default(true),
  upiId: text('upi_id').notNull().default('apnashoppingstore@upi'),
  announcementText: text('announcement_text')
    .notNull()
    .default('Free delivery across India on orders above ₹999 · WhatsApp Support: +91 6392199296'),
  announcementTextHi: text('announcement_text_hi')
    .notNull()
    .default('₹999 से अधिक के ऑर्डर पर पूरे भारत में मुफ़्त डिलीवरी · व्हाट्सएप सहायता: +91 6392199296'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  items: many(orderItems),
  payments: many(payments),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));
