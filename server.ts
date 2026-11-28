import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import { z } from 'zod';
import { db } from './src/db/index.ts';
import {
  cartItems,
  categories,
  contactMessages,
  coupons,
  customers,
  newsletterSubscribers,
  orderItems,
  orders,
  payments,
  products,
  websiteSettings,
  wishlists,
} from './src/db/schema.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import {
  AuthRequest,
  optionalAuth,
  requireAdmin,
  requireAuth,
} from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function buildWhatsAppOrderLink(
  whatsappNumber: string,
  order: {
    orderNumber: string;
    customerName: string;
    grandTotal: number;
    paymentMethod: string;
    shippingCity: string;
  }
): string {
  const digits = whatsappNumber.replace(/\D/g, '') || '916392199296';
  const text = `Hello Apna Shopping Store! I placed Order #${order.orderNumber} (${order.customerName}, ${order.shippingCity}) for Rs.${order.grandTotal} via ${order.paymentMethod.toUpperCase()}. Please confirm dispatch details.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

async function sendWhatsAppBusinessNotificationIfConfigured(
  toPhone: string,
  messageBody: string
): Promise<boolean> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!accessToken || !phoneNumberId) {
    return false;
  }
  const cleanRecipient = toPhone.replace(/\D/g, '');
  if (cleanRecipient.length < 10) return false;
  const formattedTo = cleanRecipient.length === 10 ? `91${cleanRecipient}` : cleanRecipient;

  try {
    const resp = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: formattedTo,
          type: 'text',
          text: { body: messageBody },
        }),
      }
    );
    return resp.ok;
  } catch (err) {
    console.error('WhatsApp Business API call failed:', err);
    return false;
  }
}

function sanitizeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/uploads/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `APS-${y}${m}${d}-${suffix}`;
}

function computeCouponDiscount(
  coupon: typeof coupons.$inferSelect,
  subtotal: number
): { valid: boolean; discount: number; reason?: string } {
  if (!coupon.isActive) {
    return { valid: false, discount: 0, reason: 'This coupon code is no longer active.' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, discount: 0, reason: 'This coupon code has expired.' };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      discount: 0,
      reason: `Minimum order value of ₹${coupon.minOrderAmount} required for ${coupon.code}.`,
    };
  }
  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = Math.round((subtotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount > 0) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else {
    discount = coupon.discountValue;
  }
  discount = Math.min(discount, subtotal);
  return { valid: true, discount };
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(10).max(20),
  customerEmail: z.string().trim().email().max(150),
  shippingAddress: z.string().trim().min(5).max(300),
  shippingCity: z.string().trim().min(2).max(100),
  shippingState: z.string().trim().min(2).max(100),
  shippingPinCode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit Indian PIN code'),
  paymentMethod: z.enum(['cod', 'upi', 'razorpay']),
  couponCode: z.string().trim().max(40).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
        variantLabel: z.string().trim().max(120).optional().default('Standard'),
      })
    )
    .min(1)
    .max(50),
});

const productUpsertSchema = z.object({
  sku: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(200),
  nameHi: z.string().trim().max(200).optional().default(''),
  description: z.string().trim().min(5).max(3000),
  categoryId: z.number().int().positive(),
  brand: z.string().trim().min(1).max(100),
  price: z.number().int().min(1).max(10000000),
  originalPrice: z.number().int().min(1).max(10000000),
  stock: z.number().int().min(0).max(100000),
  rating: z.number().min(0).max(5).optional().default(4.5),
  imageUrl: z.string().trim().min(1).max(1000),
  galleryJson: z.array(z.string().trim().max(1000)).optional().default([]),
  variantsJson: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        options: z.array(z.string().trim().min(1).max(60)).min(1),
      })
    )
    .optional()
    .default([]),
  isFeatured: z.boolean().optional().default(false),
  isBestSeller: z.boolean().optional().default(false),
  isTrending: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(false),
  isSpecialOffer: z.boolean().optional().default(false),
});

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Serve safely uploaded admin product images
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(filename)) {
      return res.status(400).json({ error: 'Invalid filename.' });
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'File not found.' });
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(resolvedPath);
  });

  // ---------------------------------------------------------------------------
  // PUBLIC STOREFRONT ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/settings', async (_req: Request, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const rows = await db
        .select()
        .from(websiteSettings)
        .where(eq(websiteSettings.id, 1))
        .limit(1);
      const settings = rows[0];
      res.json({
        ...settings,
        razorpayConfigured: Boolean(
          process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
        ),
        whatsappApiConfigured: Boolean(
          process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
        ),
      });
    } catch (error) {
      console.error('GET /api/settings error:', error);
      res.status(500).json({ error: 'Failed to load store settings.' });
    }
  });

  app.get('/api/categories', async (_req: Request, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const catRows = await db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.displayOrder), asc(categories.id));

      const counts = await db
        .select({
          categoryId: products.categoryId,
          productCount: count(products.id),
        })
        .from(products)
        .groupBy(products.categoryId);

      const countMap: Record<number, number> = {};
      for (const row of counts) {
        countMap[row.categoryId] = Number(row.productCount);
      }

      res.json(
        catRows.map((c) => ({
          ...c,
          productCount: countMap[c.id] || 0,
        }))
      );
    } catch (error) {
      console.error('GET /api/categories error:', error);
      res.status(500).json({ error: 'Failed to load categories.' });
    }
  });

  app.get('/api/products', async (req: Request, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const q = String(req.query.q || '').trim();
      const categorySlug = String(req.query.category || '').trim();
      const brand = String(req.query.brand || '').trim();
      const minPrice = Number(req.query.minPrice || 0);
      const maxPrice = Number(req.query.maxPrice || 0);
      const minRating = Number(req.query.minRating || 0);
      const availability = String(req.query.availability || '').trim();
      const section = String(req.query.section || '').trim();
      const sort = String(req.query.sort || 'popularity').trim();
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(120, Math.max(1, Number(req.query.limit || 24)));
      const offset = (page - 1) * limit;

      const conditions = [];

      if (q) {
        const pattern = `%${q}%`;
        conditions.push(
          or(
            ilike(products.name, pattern),
            ilike(products.nameHi, pattern),
            ilike(products.brand, pattern),
            ilike(products.sku, pattern),
            ilike(products.description, pattern)
          )
        );
      }

      if (categorySlug && categorySlug !== 'all') {
        const matchedCat = await db
          .select({ id: categories.id })
          .from(categories)
          .where(eq(categories.slug, categorySlug))
          .limit(1);
        if (matchedCat.length > 0) {
          conditions.push(eq(products.categoryId, matchedCat[0].id));
        } else {
          return res.json({ products: [], total: 0, page, limit, brands: [] });
        }
      }

      if (brand && brand !== 'all') {
        conditions.push(eq(products.brand, brand));
      }
      if (Number.isFinite(minPrice) && minPrice > 0) {
        conditions.push(gte(products.price, minPrice));
      }
      if (Number.isFinite(maxPrice) && maxPrice > 0) {
        conditions.push(lte(products.price, maxPrice));
      }
      if (Number.isFinite(minRating) && minRating > 0) {
        conditions.push(gte(products.rating, minRating));
      }
      if (availability === 'in_stock') {
        conditions.push(gte(products.stock, 1));
      } else if (availability === 'out_of_stock') {
        conditions.push(eq(products.stock, 0));
      }

      if (section === 'featured') conditions.push(eq(products.isFeatured, true));
      if (section === 'bestseller') conditions.push(eq(products.isBestSeller, true));
      if (section === 'trending') conditions.push(eq(products.isTrending, true));
      if (section === 'new') conditions.push(eq(products.isNewArrival, true));
      if (section === 'offer') conditions.push(eq(products.isSpecialOffer, true));

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      let orderByClause;
      switch (sort) {
        case 'price_asc':
          orderByClause = [asc(products.price), asc(products.id)];
          break;
        case 'price_desc':
          orderByClause = [desc(products.price), asc(products.id)];
          break;
        case 'latest':
          orderByClause = [desc(products.createdAt), desc(products.id)];
          break;
        case 'rating':
          orderByClause = [desc(products.rating), desc(products.ratingCount)];
          break;
        case 'discount':
          orderByClause = [desc(products.discountPercent), asc(products.price)];
          break;
        case 'popularity':
        default:
          orderByClause = [desc(products.ratingCount), desc(products.isFeatured), asc(products.id)];
          break;
      }

      const [totalResult, rows, brandRows] = await Promise.all([
        db.select({ value: count() }).from(products).where(whereClause),
        db
          .select({
            id: products.id,
            sku: products.sku,
            slug: products.slug,
            name: products.name,
            nameHi: products.nameHi,
            description: products.description,
            categoryId: products.categoryId,
            categoryName: categories.name,
            categoryNameHi: categories.nameHi,
            categorySlug: categories.slug,
            brand: products.brand,
            price: products.price,
            originalPrice: products.originalPrice,
            discountPercent: products.discountPercent,
            stock: products.stock,
            rating: products.rating,
            ratingCount: products.ratingCount,
            isDemoRating: products.isDemoRating,
            isDemoProduct: products.isDemoProduct,
            availability: products.availability,
            imageUrl: products.imageUrl,
            galleryJson: products.galleryJson,
            variantsJson: products.variantsJson,
            isFeatured: products.isFeatured,
            isBestSeller: products.isBestSeller,
            isTrending: products.isTrending,
            isNewArrival: products.isNewArrival,
            isSpecialOffer: products.isSpecialOffer,
            createdAt: products.createdAt,
          })
          .from(products)
          .innerJoin(categories, eq(products.categoryId, categories.id))
          .where(whereClause)
          .orderBy(...orderByClause)
          .limit(limit)
          .offset(offset),
        db.selectDistinct({ brand: products.brand }).from(products).orderBy(asc(products.brand)),
      ]);

      res.json({
        products: rows,
        total: Number(totalResult[0]?.value || 0),
        page,
        limit,
        brands: brandRows.map((b) => b.brand),
      });
    } catch (error) {
      console.error('GET /api/products error:', error);
      res.status(500).json({ error: 'Failed to load products.' });
    }
  });

  app.get('/api/products/:slug', async (req: Request, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const slugParam = String(req.params.slug || '').trim();
      const rows = await db
        .select({
          id: products.id,
          sku: products.sku,
          slug: products.slug,
          name: products.name,
          nameHi: products.nameHi,
          description: products.description,
          categoryId: products.categoryId,
          categoryName: categories.name,
          categoryNameHi: categories.nameHi,
          categorySlug: categories.slug,
          brand: products.brand,
          price: products.price,
          originalPrice: products.originalPrice,
          discountPercent: products.discountPercent,
          stock: products.stock,
          rating: products.rating,
          ratingCount: products.ratingCount,
          isDemoRating: products.isDemoRating,
          isDemoProduct: products.isDemoProduct,
          availability: products.availability,
          imageUrl: products.imageUrl,
          galleryJson: products.galleryJson,
          variantsJson: products.variantsJson,
          isFeatured: products.isFeatured,
          isBestSeller: products.isBestSeller,
          isTrending: products.isTrending,
          isNewArrival: products.isNewArrival,
          isSpecialOffer: products.isSpecialOffer,
          createdAt: products.createdAt,
        })
        .from(products)
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(eq(products.slug, slugParam))
        .limit(1);

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Product not found.' });
      }

      const product = rows[0];
      const related = await db
        .select({
          id: products.id,
          sku: products.sku,
          slug: products.slug,
          name: products.name,
          nameHi: products.nameHi,
          description: products.description,
          categoryId: products.categoryId,
          categoryName: categories.name,
          categoryNameHi: categories.nameHi,
          categorySlug: categories.slug,
          brand: products.brand,
          price: products.price,
          originalPrice: products.originalPrice,
          discountPercent: products.discountPercent,
          stock: products.stock,
          rating: products.rating,
          ratingCount: products.ratingCount,
          isDemoRating: products.isDemoRating,
          isDemoProduct: products.isDemoProduct,
          availability: products.availability,
          imageUrl: products.imageUrl,
          galleryJson: products.galleryJson,
          variantsJson: products.variantsJson,
          isFeatured: products.isFeatured,
          isBestSeller: products.isBestSeller,
          isTrending: products.isTrending,
          isNewArrival: products.isNewArrival,
          isSpecialOffer: products.isSpecialOffer,
          createdAt: products.createdAt,
        })
        .from(products)
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(
          and(
            eq(products.categoryId, product.categoryId),
            sql`${products.id} != ${product.id}`
          )
        )
        .limit(4);

      res.json({ product, related });
    } catch (error) {
      console.error('GET /api/products/:slug error:', error);
      res.status(500).json({ error: 'Failed to load product details.' });
    }
  });

  app.get('/api/coupons/active', async (_req: Request, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const rows = await db
        .select({
          code: coupons.code,
          description: coupons.description,
          discountType: coupons.discountType,
          discountValue: coupons.discountValue,
          minOrderAmount: coupons.minOrderAmount,
          maxDiscount: coupons.maxDiscount,
        })
        .from(coupons)
        .where(eq(coupons.isActive, true))
        .orderBy(asc(coupons.minOrderAmount));
      res.json(rows);
    } catch (error) {
      console.error('GET /api/coupons/active error:', error);
      res.status(500).json({ error: 'Failed to load active coupons.' });
    }
  });

  app.post('/api/coupons/validate', async (req: Request, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const schema = z.object({
        code: z.string().trim().min(2).max(40),
        subtotal: z.number().min(0),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Enter a valid coupon code.' });
      }
      const codeUpper = parsed.data.code.toUpperCase();
      const rows = await db
        .select()
        .from(coupons)
        .where(eq(coupons.code, codeUpper))
        .limit(1);

      if (rows.length === 0) {
        return res.status(404).json({ error: 'Coupon code not found.' });
      }
      const evalResult = computeCouponDiscount(rows[0], parsed.data.subtotal);
      if (!evalResult.valid) {
        return res.status(400).json({ error: evalResult.reason });
      }
      res.json({
        code: rows[0].code,
        description: rows[0].description,
        discountAmount: evalResult.discount,
      });
    } catch (error) {
      console.error('POST /api/coupons/validate error:', error);
      res.status(500).json({ error: 'Could not validate coupon.' });
    }
  });

  // ---------------------------------------------------------------------------
  // CHECKOUT, ORDERS & RAZORPAY PAYMENT ROUTES
  // ---------------------------------------------------------------------------

  app.post('/api/orders', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const parsed = createOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Please check your checkout details.',
        });
      }

      const data = parsed.data;
      const [settingsRow] = await db
        .select()
        .from(websiteSettings)
        .where(eq(websiteSettings.id, 1))
        .limit(1);

      if (data.paymentMethod === 'cod' && settingsRow && !settingsRow.codEnabled) {
        return res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
      }
      if (data.paymentMethod === 'upi' && settingsRow && !settingsRow.upiEnabled) {
        return res.status(400).json({ error: 'UPI payment is currently disabled.' });
      }

      const productIds = Array.from(new Set(data.items.map((i) => i.productId)));
      const dbProducts = await db
        .select()
        .from(products)
        .where(inArray(products.id, productIds));

      const productMap = new Map(dbProducts.map((p) => [p.id, p]));
      let subtotal = 0;
      const preparedItems: {
        productId: number;
        sku: string;
        productName: string;
        productImage: string;
        variantLabel: string;
        unitPrice: number;
        quantity: number;
        lineTotal: number;
      }[] = [];

      for (const reqItem of data.items) {
        const prod = productMap.get(reqItem.productId);
        if (!prod) {
          return res.status(400).json({ error: 'One or more cart items are no longer available.' });
        }
        if (prod.stock < reqItem.quantity) {
          return res.status(400).json({
            error: `Only ${prod.stock} unit(s) available for ${prod.name}.`,
          });
        }
        const lineTotal = prod.price * reqItem.quantity;
        subtotal += lineTotal;
        preparedItems.push({
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          productImage: prod.imageUrl,
          variantLabel: reqItem.variantLabel || 'Standard',
          unitPrice: prod.price,
          quantity: reqItem.quantity,
          lineTotal,
        });
      }

      let discountAmount = 0;
      let appliedCouponCode: string | null = null;
      if (data.couponCode) {
        const [couponRow] = await db
          .select()
          .from(coupons)
          .where(eq(coupons.code, data.couponCode.toUpperCase()))
          .limit(1);
        if (couponRow) {
          const evalCoupon = computeCouponDiscount(couponRow, subtotal);
          if (evalCoupon.valid) {
            discountAmount = evalCoupon.discount;
            appliedCouponCode = couponRow.code;
          }
        }
      }

      const freeThreshold = settingsRow?.freeShippingThreshold ?? 999;
      const stdShipping = settingsRow?.standardShippingCharge ?? 79;
      const shippingCharge = subtotal - discountAmount >= freeThreshold ? 0 : stdShipping;
      const grandTotal = Math.max(1, subtotal - discountAmount + shippingCharge);
      const orderNumber = generateOrderNumber();

      // If Razorpay selected, enforce real server-side Razorpay Order creation
      let razorpayPayload: {
        keyId: string;
        orderId: string;
        amount: number;
        currency: string;
        mode: string;
      } | null = null;

      if (data.paymentMethod === 'razorpay') {
        const rzpKeyId = process.env.RAZORPAY_KEY_ID?.trim();
        const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
        if (!rzpKeyId || !rzpKeySecret) {
          return res.status(503).json({
            error:
              'Razorpay Online Payment requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to be configured in server Secrets. Please configure them or select Cash on Delivery / UPI.',
            code: 'RAZORPAY_NOT_CONFIGURED',
          });
        }

        const authString = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
        const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authString}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: grandTotal * 100, // in paise
            currency: 'INR',
            receipt: orderNumber,
            notes: {
              store: settingsRow?.businessName || 'Apna Shopping Store',
              customerEmail: data.customerEmail,
            },
          }),
        });

        const rzpData = (await rzpResp.json()) as { id?: string; error?: { description?: string } };
        if (!rzpResp.ok || !rzpData.id) {
          console.error('Razorpay order creation failed:', rzpData);
          return res.status(502).json({
            error:
              rzpData.error?.description ||
              'Unable to initialize Razorpay payment order. Please try again or use another payment option.',
          });
        }

        razorpayPayload = {
          keyId: rzpKeyId,
          orderId: rzpData.id,
          amount: grandTotal * 100,
          currency: 'INR',
          mode: settingsRow?.razorpayMode || (rzpKeyId.startsWith('rzp_live_') ? 'live' : 'test'),
        };
      }

      // Create order record in PostgreSQL
      const [createdOrder] = await db
        .insert(orders)
        .values({
          orderNumber,
          customerId: req.customerRecord?.id ?? null,
          customerUid: req.user?.uid ?? null,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          customerEmail: data.customerEmail,
          shippingAddress: data.shippingAddress,
          shippingCity: data.shippingCity,
          shippingState: data.shippingState,
          shippingPinCode: data.shippingPinCode,
          subtotal,
          discountAmount,
          couponCode: appliedCouponCode,
          shippingCharge,
          grandTotal,
          paymentMethod: data.paymentMethod,
          paymentStatus: 'pending',
          orderStatus: data.paymentMethod === 'razorpay' ? 'pending' : 'confirmed',
          trackingNote:
            data.paymentMethod === 'razorpay'
              ? 'Awaiting Razorpay payment verification.'
              : data.paymentMethod === 'upi'
                ? 'Order placed via UPI. Awaiting payment confirmation.'
                : 'Order confirmed for Cash on Delivery. Preparing for dispatch.',
        })
        .returning();

      // Insert order items
      await db.insert(orderItems).values(
        preparedItems.map((it) => ({
          orderId: createdOrder.id,
          ...it,
        }))
      );

      // Insert payment ledger record
      await db.insert(payments).values({
        orderId: createdOrder.id,
        provider: data.paymentMethod,
        mode:
          razorpayPayload?.mode ||
          settingsRow?.razorpayMode ||
          (process.env.RAZORPAY_MODE === 'live' ? 'live' : 'test'),
        razorpayOrderId: razorpayPayload?.orderId ?? null,
        amount: grandTotal,
        currency: 'INR',
        status:
          data.paymentMethod === 'razorpay'
            ? 'created'
            : data.paymentMethod === 'upi'
              ? 'pending_upi'
              : 'pending_cod',
      });

      // For COD / UPI immediately deduct stock, update coupon usage, clear cart, and trigger optional WhatsApp
      if (data.paymentMethod !== 'razorpay') {
        for (const it of preparedItems) {
          const prod = productMap.get(it.productId)!;
          const nextStock = Math.max(0, prod.stock - it.quantity);
          await db
            .update(products)
            .set({
              stock: nextStock,
              availability: nextStock > 10 ? 'in_stock' : nextStock > 0 ? 'low_stock' : 'out_of_stock',
              updatedAt: new Date(),
            })
            .where(eq(products.id, it.productId));
        }

        if (appliedCouponCode) {
          await db
            .update(coupons)
            .set({ usageCount: sql`${coupons.usageCount} + 1` })
            .where(eq(coupons.code, appliedCouponCode));
        }

        if (req.user?.uid) {
          await db.delete(cartItems).where(eq(cartItems.customerUid, req.user.uid));
        }

        const whatsappNum = settingsRow?.whatsappNumber || '+91 6392199296';
        await sendWhatsAppBusinessNotificationIfConfigured(
          whatsappNum,
          `New Order ${orderNumber} from ${data.customerName} (${data.customerPhone}) — Total ₹${grandTotal} via ${data.paymentMethod.toUpperCase()}.`
        );
      }

      const whatsappFallbackUrl = buildWhatsAppOrderLink(
        settingsRow?.whatsappNumber || '+91 6392199296',
        createdOrder
      );

      res.status(201).json({
        order: { ...createdOrder, items: preparedItems },
        razorpay: razorpayPayload,
        whatsappFallbackUrl,
      });
    } catch (error) {
      console.error('POST /api/orders error:', error);
      res.status(500).json({ error: 'Unable to place order right now. Please try again.' });
    }
  });

  app.post('/api/payments/razorpay/verify', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const schema = z.object({
        orderNumber: z.string().trim().min(3),
        razorpay_order_id: z.string().trim().min(3),
        razorpay_payment_id: z.string().trim().min(3),
        razorpay_signature: z.string().trim().min(10),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid payment verification payload.' });
      }

      const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
      if (!rzpKeySecret) {
        return res.status(503).json({ error: 'Razorpay verification secret is not configured.' });
      }

      const { orderNumber, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
        parsed.data;

      const expectedSignature = crypto
        .createHmac('sha256', rzpKeySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      const sigBuf = Buffer.from(razorpay_signature, 'utf8');
      const expBuf = Buffer.from(expectedSignature, 'utf8');
      const isSignatureValid =
        sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

      const [orderRow] = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, orderNumber))
        .limit(1);

      if (!orderRow) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      if (!isSignatureValid) {
        await db
          .update(payments)
          .set({
            status: 'failed',
            failureReason: 'Invalid cryptographic Razorpay signature',
            updatedAt: new Date(),
          })
          .where(eq(payments.orderId, orderRow.id));

        await db
          .update(orders)
          .set({
            paymentStatus: 'failed',
            trackingNote: 'Payment signature verification failed.',
            updatedAt: new Date(),
          })
          .where(eq(orders.id, orderRow.id));

        return res.status(400).json({ error: 'Payment signature verification failed.' });
      }

      // Signature verified! Update payment, order, and deduct inventory
      await db
        .update(payments)
        .set({
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
          status: 'verified',
          updatedAt: new Date(),
        })
        .where(eq(payments.orderId, orderRow.id));

      const [updatedOrder] = await db
        .update(orders)
        .set({
          paymentStatus: 'paid',
          orderStatus: 'confirmed',
          trackingNote: 'Online payment verified via Razorpay. Preparing for dispatch.',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderRow.id))
        .returning();

      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderRow.id));

      for (const item of items) {
        if (item.productId) {
          await db
            .update(products)
            .set({
              stock: sql`GREATEST(0, ${products.stock} - ${item.quantity})`,
              updatedAt: new Date(),
            })
            .where(eq(products.id, item.productId));
        }
      }

      if (orderRow.couponCode) {
        await db
          .update(coupons)
          .set({ usageCount: sql`${coupons.usageCount} + 1` })
          .where(eq(coupons.code, orderRow.couponCode));
      }

      if (req.user?.uid) {
        await db.delete(cartItems).where(eq(cartItems.customerUid, req.user.uid));
      }

      const [settingsRow] = await db
        .select()
        .from(websiteSettings)
        .where(eq(websiteSettings.id, 1))
        .limit(1);

      await sendWhatsAppBusinessNotificationIfConfigured(
        settingsRow?.whatsappNumber || '+91 6392199296',
        `Paid Razorpay Order ${updatedOrder.orderNumber} (${updatedOrder.customerName}) — ₹${updatedOrder.grandTotal} verified.`
      );

      res.json({
        verified: true,
        order: { ...updatedOrder, items },
        whatsappFallbackUrl: buildWhatsAppOrderLink(
          settingsRow?.whatsappNumber || '+91 6392199296',
          updatedOrder
        ),
      });
    } catch (error) {
      console.error('POST /api/payments/razorpay/verify error:', error);
      res.status(500).json({ error: 'Payment verification failed due to a server error.' });
    }
  });

  app.post('/api/payments/razorpay/fail', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        orderNumber: z.string().trim().min(3),
        reason: z.string().trim().max(300).optional().default('Payment cancelled or failed by gateway'),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid failure payload.' });
      }
      const [orderRow] = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, parsed.data.orderNumber))
        .limit(1);
      if (!orderRow) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      await db
        .update(payments)
        .set({
          status: 'failed',
          failureReason: parsed.data.reason,
          updatedAt: new Date(),
        })
        .where(eq(payments.orderId, orderRow.id));
      await db
        .update(orders)
        .set({
          paymentStatus: 'failed',
          trackingNote: `Payment failed: ${parsed.data.reason}`,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderRow.id));

      res.json({ recorded: true });
    } catch (error) {
      console.error('POST /api/payments/razorpay/fail error:', error);
      res.status(500).json({ error: 'Could not update failed payment status.' });
    }
  });

  app.get('/api/orders/track', async (req: Request, res: Response) => {
    try {
      const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
      const phone = normalizePhoneDigits(String(req.query.phone || '').trim());
      if (!orderNumber || phone.length < 10) {
        return res.status(400).json({
          error: 'Please enter both your Order Number and 10-digit Mobile Number.',
        });
      }

      const [orderRow] = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, orderNumber))
        .limit(1);

      if (!orderRow || normalizePhoneDigits(orderRow.customerPhone) !== phone) {
        return res.status(404).json({
          error: 'No order matched that Order Number and Mobile Number combination.',
        });
      }

      const items = await db
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderRow.id));

      res.json({
        orderNumber: orderRow.orderNumber,
        orderStatus: orderRow.orderStatus,
        paymentMethod: orderRow.paymentMethod,
        paymentStatus: orderRow.paymentStatus,
        trackingNote: orderRow.trackingNote,
        customerName: orderRow.customerName,
        shippingCity: orderRow.shippingCity,
        shippingState: orderRow.shippingState,
        shippingPinCode: orderRow.shippingPinCode,
        subtotal: orderRow.subtotal,
        discountAmount: orderRow.discountAmount,
        shippingCharge: orderRow.shippingCharge,
        grandTotal: orderRow.grandTotal,
        createdAt: orderRow.createdAt,
        updatedAt: orderRow.updatedAt,
        items,
      });
    } catch (error) {
      console.error('GET /api/orders/track error:', error);
      res.status(500).json({ error: 'Unable to track order right now.' });
    }
  });

  app.post('/api/contact', async (req: Request, res: Response) => {
    try {
      const schema = z.object({
        fullName: z.string().trim().min(2).max(120),
        email: z.string().trim().email().max(150),
        phone: z.string().trim().min(8).max(20),
        subject: z.string().trim().min(2).max(160),
        message: z.string().trim().min(5).max(2000),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please complete all contact fields accurately.' });
      }
      await db.insert(contactMessages).values(parsed.data);
      res.status(201).json({ success: true, message: 'Message received. Our team will respond shortly.' });
    } catch (error) {
      console.error('POST /api/contact error:', error);
      res.status(500).json({ error: 'Could not submit your inquiry.' });
    }
  });

  app.post('/api/newsletter', async (req: Request, res: Response) => {
    try {
      const schema = z.object({ email: z.string().trim().email().max(150) });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Enter a valid email address.' });
      }
      await db
        .insert(newsletterSubscribers)
        .values({ email: parsed.data.email.toLowerCase() })
        .onConflictDoNothing({ target: newsletterSubscribers.email });
      res.status(201).json({ success: true, message: 'Subscribed to store updates.' });
    } catch (error) {
      console.error('POST /api/newsletter error:', error);
      res.status(500).json({ error: 'Could not subscribe at the moment.' });
    }
  });

  // ---------------------------------------------------------------------------
  // AUTHENTICATED CUSTOMER ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    res.json({
      customer: req.customerRecord,
      isAdmin: Boolean(req.isAdmin),
    });
  });

  app.put('/api/auth/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const schema = z.object({
        fullName: z.string().trim().min(2).max(120),
        phone: z.string().trim().max(20).optional().default(''),
        addressLine: z.string().trim().max(300).optional().default(''),
        city: z.string().trim().max(100).optional().default(''),
        state: z.string().trim().max(100).optional().default(''),
        pinCode: z.string().trim().max(10).optional().default(''),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please provide valid profile details.' });
      }
      const [updated] = await db
        .update(customers)
        .set({
          ...parsed.data,
          updatedAt: new Date(),
        })
        .where(eq(customers.uid, req.user!.uid))
        .returning();

      res.json({ customer: updated });
    } catch (error) {
      console.error('PUT /api/auth/profile error:', error);
      res.status(500).json({ error: 'Failed to save profile details.' });
    }
  });

  app.get('/api/orders/my', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userOrders = await db
        .select()
        .from(orders)
        .where(eq(orders.customerUid, req.user!.uid))
        .orderBy(desc(orders.createdAt));

      if (userOrders.length === 0) {
        return res.json([]);
      }

      const orderIds = userOrders.map((o) => o.id);
      const items = await db
        .select()
        .from(orderItems)
        .where(inArray(orderItems.orderId, orderIds));

      const itemsByOrder = new Map<number, typeof items>();
      for (const it of items) {
        const list = itemsByOrder.get(it.orderId) || [];
        list.push(it);
        itemsByOrder.set(it.orderId, list);
      }

      res.json(
        userOrders.map((o) => ({
          ...o,
          items: itemsByOrder.get(o.id) || [],
        }))
      );
    } catch (error) {
      console.error('GET /api/orders/my error:', error);
      res.status(500).json({ error: 'Failed to load your order history.' });
    }
  });

  app.get('/api/wishlist', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          productId: wishlists.productId,
        })
        .from(wishlists)
        .where(eq(wishlists.customerUid, req.user!.uid));
      res.json(rows.map((r) => r.productId));
    } catch (error) {
      console.error('GET /api/wishlist error:', error);
      res.status(500).json({ error: 'Failed to load wishlist.' });
    }
  });

  app.post('/api/wishlist/toggle', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const schema = z.object({ productId: z.number().int().positive() });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid product ID.' });

      const existing = await db
        .select()
        .from(wishlists)
        .where(
          and(
            eq(wishlists.customerUid, req.user!.uid),
            eq(wishlists.productId, parsed.data.productId)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        await db.delete(wishlists).where(eq(wishlists.id, existing[0].id));
        return res.json({ wished: false });
      }
      await db
        .insert(wishlists)
        .values({ customerUid: req.user!.uid, productId: parsed.data.productId })
        .onConflictDoNothing();
      res.json({ wished: true });
    } catch (error) {
      console.error('POST /api/wishlist/toggle error:', error);
      res.status(500).json({ error: 'Failed to update wishlist.' });
    }
  });

  app.get('/api/cart', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          productId: cartItems.productId,
          variantLabel: cartItems.variantLabel,
          quantity: cartItems.quantity,
          name: products.name,
          slug: products.slug,
          sku: products.sku,
          price: products.price,
          originalPrice: products.originalPrice,
          imageUrl: products.imageUrl,
          stock: products.stock,
          brand: products.brand,
        })
        .from(cartItems)
        .innerJoin(products, eq(cartItems.productId, products.id))
        .where(eq(cartItems.customerUid, req.user!.uid));
      res.json(rows);
    } catch (error) {
      console.error('GET /api/cart error:', error);
      res.status(500).json({ error: 'Failed to load saved cart.' });
    }
  });

  app.put('/api/cart/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const schema = z.object({
        items: z
          .array(
            z.object({
              productId: z.number().int().positive(),
              variantLabel: z.string().trim().max(120).default('Standard'),
              quantity: z.number().int().min(1).max(20),
            })
          )
          .max(50),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid cart items.' });

      await db.delete(cartItems).where(eq(cartItems.customerUid, req.user!.uid));
      if (parsed.data.items.length > 0) {
        await db.insert(cartItems).values(
          parsed.data.items.map((item) => ({
            customerUid: req.user!.uid,
            productId: item.productId,
            variantLabel: item.variantLabel || 'Standard',
            quantity: item.quantity,
            updatedAt: new Date(),
          }))
        );
      }
      res.json({ synced: true });
    } catch (error) {
      console.error('PUT /api/cart/sync error:', error);
      res.status(500).json({ error: 'Failed to sync cart.' });
    }
  });

  // ---------------------------------------------------------------------------
  // PROTECTED ADMIN API ROUTES
  // ---------------------------------------------------------------------------

  app.get('/api/admin/analytics', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await ensureDatabaseSeeded();
      const [allOrders, custCount, prodCount] = await Promise.all([
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select({ value: count() }).from(customers),
        db.select({ value: count() }).from(products),
      ]);

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      let totalRevenue = 0;
      let todaySales = 0;
      let pendingOrders = 0;
      let completedOrders = 0;

      for (const ord of allOrders) {
        if (ord.orderStatus !== 'cancelled' && ord.paymentStatus !== 'failed') {
          totalRevenue += ord.grandTotal;
          if (new Date(ord.createdAt).getTime() >= todayStart.getTime()) {
            todaySales += ord.grandTotal;
          }
        }
        if (['pending', 'confirmed', 'processing', 'shipped'].includes(ord.orderStatus)) {
          pendingOrders += 1;
        }
        if (ord.orderStatus === 'delivered') {
          completedOrders += 1;
        }
      }

      res.json({
        totalRevenue,
        todaySales,
        totalOrders: allOrders.length,
        pendingOrders,
        completedOrders,
        totalCustomers: Number(custCount[0]?.value || 0),
        totalProducts: Number(prodCount[0]?.value || 0),
        recentOrders: allOrders.slice(0, 8),
      });
    } catch (error) {
      console.error('GET /api/admin/analytics error:', error);
      res.status(500).json({ error: 'Failed to load dashboard analytics.' });
    }
  });

  app.get('/api/admin/orders', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const q = String(req.query.q || '').trim();
      const status = String(req.query.status || '').trim();

      const conditions = [];
      if (q) {
        const pattern = `%${q}%`;
        conditions.push(
          or(
            ilike(orders.orderNumber, pattern),
            ilike(orders.customerName, pattern),
            ilike(orders.customerPhone, pattern),
            ilike(orders.customerEmail, pattern),
            ilike(orders.shippingCity, pattern)
          )
        );
      }
      if (status && status !== 'all') {
        conditions.push(eq(orders.orderStatus, status));
      }

      const orderRows = await db
        .select()
        .from(orders)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(orders.createdAt));

      if (orderRows.length === 0) {
        return res.json([]);
      }

      const orderIds = orderRows.map((o) => o.id);
      const [items, paymentRows] = await Promise.all([
        db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
        db.select().from(payments).where(inArray(payments.orderId, orderIds)),
      ]);

      const itemsMap = new Map<number, typeof items>();
      for (const it of items) {
        const arr = itemsMap.get(it.orderId) || [];
        arr.push(it);
        itemsMap.set(it.orderId, arr);
      }

      const paymentMap = new Map<number, typeof paymentRows[number]>();
      for (const p of paymentRows) {
        paymentMap.set(p.orderId, p);
      }

      res.json(
        orderRows.map((o) => ({
          ...o,
          items: itemsMap.get(o.id) || [],
          payment: paymentMap.get(o.id) || null,
        }))
      );
    } catch (error) {
      console.error('GET /api/admin/orders error:', error);
      res.status(500).json({ error: 'Failed to load orders.' });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid order ID.' });
      }
      const schema = z.object({
        orderStatus: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']),
        paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
        trackingNote: z.string().trim().max(300).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid status update payload.' });
      }

      const defaultNotes: Record<string, string> = {
        pending: 'Order received and awaiting confirmation.',
        confirmed: 'Order confirmed by Apna Shopping Store.',
        processing: 'Order is being packed at our fulfillment center.',
        shipped: 'Order has been handed over to courier partner for delivery.',
        delivered: 'Order delivered successfully.',
        cancelled: 'Order was cancelled.',
      };

      const updateValues: Partial<typeof orders.$inferInsert> = {
        orderStatus: parsed.data.orderStatus,
        trackingNote: parsed.data.trackingNote || defaultNotes[parsed.data.orderStatus],
        updatedAt: new Date(),
      };
      if (parsed.data.paymentStatus) {
        updateValues.paymentStatus = parsed.data.paymentStatus;
      }

      const [updated] = await db
        .update(orders)
        .set(updateValues)
        .where(eq(orders.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ error: 'Order not found.' });
      }

      res.json(updated);
    } catch (error) {
      console.error('PATCH /api/admin/orders/:id/status error:', error);
      res.status(500).json({ error: 'Failed to update order status.' });
    }
  });

  app.get('/api/admin/orders/export', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
      const headers = [
        'Order Number',
        'Date',
        'Customer Name',
        'Phone',
        'Email',
        'City',
        'State',
        'PIN Code',
        'Subtotal (INR)',
        'Discount (INR)',
        'Shipping (INR)',
        'Grand Total (INR)',
        'Payment Method',
        'Payment Status',
        'Order Status',
      ];
      const csvLines = [
        headers.join(','),
        ...rows.map((r) =>
          [
            r.orderNumber,
            new Date(r.createdAt).toISOString(),
            r.customerName,
            r.customerPhone,
            r.customerEmail,
            r.shippingCity,
            r.shippingState,
            r.shippingPinCode,
            r.subtotal,
            r.discountAmount,
            r.shippingCharge,
            r.grandTotal,
            r.paymentMethod,
            r.paymentStatus,
            r.orderStatus,
          ]
            .map(escapeCsvCell)
            .join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="apna-shopping-orders.csv"');
      res.send(csvLines.join('\n'));
    } catch (error) {
      console.error('GET /api/admin/orders/export error:', error);
      res.status(500).json({ error: 'Failed to export orders.' });
    }
  });

  app.post('/api/admin/upload-image', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const schema = z.object({
        dataUrl: z.string().min(30).max(3_500_000),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Invalid image payload.' });
      }
      const match = parsed.data.dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return res.status(400).json({ error: 'Only PNG, JPEG, and WebP images are allowed.' });
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 2 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image file size must be under 2 MB.' });
      }

      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      const filename = `prod_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        return res.status(403).json({ error: 'Invalid upload path.' });
      }
      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch (error) {
      console.error('POST /api/admin/upload-image error:', error);
      res.status(500).json({ error: 'Failed to upload image.' });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const parsed = productUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid product details.',
        });
      }
      const d = parsed.data;
      const safeImage = sanitizeImageUrl(d.imageUrl);
      if (!safeImage) {
        return res.status(400).json({ error: 'Provide a valid http(s) or uploaded image URL.' });
      }
      const discountPercent =
        d.originalPrice > d.price
          ? Math.round(((d.originalPrice - d.price) / d.originalPrice) * 100)
          : 0;
      const slug = `${d.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 56)}-${crypto.randomBytes(2).toString('hex')}`;

      const [created] = await db
        .insert(products)
        .values({
          sku: d.sku.toUpperCase(),
          slug,
          name: d.name,
          nameHi: d.nameHi || d.name,
          description: d.description,
          categoryId: d.categoryId,
          brand: d.brand,
          price: d.price,
          originalPrice: Math.max(d.price, d.originalPrice),
          discountPercent,
          stock: d.stock,
          rating: d.rating,
          ratingCount: 0,
          isDemoRating: true,
          isDemoProduct: false,
          availability: d.stock > 10 ? 'in_stock' : d.stock > 0 ? 'low_stock' : 'out_of_stock',
          imageUrl: safeImage,
          galleryJson: d.galleryJson.length > 0 ? d.galleryJson.map(sanitizeImageUrl).filter(Boolean) : [safeImage],
          variantsJson: d.variantsJson,
          isFeatured: d.isFeatured,
          isBestSeller: d.isBestSeller,
          isTrending: d.isTrending,
          isNewArrival: d.isNewArrival,
          isSpecialOffer: d.isSpecialOffer,
        })
        .returning();

      res.status(201).json(created);
    } catch (error) {
      console.error('POST /api/admin/products error:', error);
      res.status(500).json({ error: 'Could not create product. Ensure SKU is unique.' });
    }
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid ID.' });

      const parsed = productUpsertSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid product update payload.',
        });
      }
      const d = parsed.data;
      const safeImage = sanitizeImageUrl(d.imageUrl);
      if (!safeImage) {
        return res.status(400).json({ error: 'Provide a valid http(s) or uploaded image URL.' });
      }
      const discountPercent =
        d.originalPrice > d.price
          ? Math.round(((d.originalPrice - d.price) / d.originalPrice) * 100)
          : 0;

      const [updated] = await db
        .update(products)
        .set({
          sku: d.sku.toUpperCase(),
          name: d.name,
          nameHi: d.nameHi || d.name,
          description: d.description,
          categoryId: d.categoryId,
          brand: d.brand,
          price: d.price,
          originalPrice: Math.max(d.price, d.originalPrice),
          discountPercent,
          stock: d.stock,
          availability: d.stock > 10 ? 'in_stock' : d.stock > 0 ? 'low_stock' : 'out_of_stock',
          imageUrl: safeImage,
          galleryJson: d.galleryJson.length > 0 ? d.galleryJson.map(sanitizeImageUrl).filter(Boolean) : [safeImage],
          variantsJson: d.variantsJson,
          isFeatured: d.isFeatured,
          isBestSeller: d.isBestSeller,
          isTrending: d.isTrending,
          isNewArrival: d.isNewArrival,
          isSpecialOffer: d.isSpecialOffer,
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Product not found.' });
      res.json(updated);
    } catch (error) {
      console.error('PUT /api/admin/products/:id error:', error);
      res.status(500).json({ error: 'Failed to update product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid ID.' });
      await db.delete(products).where(eq(products.id, id));
      res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /api/admin/products/:id error:', error);
      res.status(500).json({ error: 'Failed to delete product.' });
    }
  });

  app.post('/api/admin/categories', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const schema = z.object({
        name: z.string().trim().min(2).max(100),
        nameHi: z.string().trim().max(100).optional().default(''),
        description: z.string().trim().max(300).optional().default(''),
        imageUrl: z.string().trim().optional().default('/src/assets/images/cat_daily_living_1795847832203.jpg'),
        displayOrder: z.number().int().optional().default(20),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid category fields.' });
      const slug = parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const [created] = await db
        .insert(categories)
        .values({
          slug,
          name: parsed.data.name,
          nameHi: parsed.data.nameHi || parsed.data.name,
          description: parsed.data.description,
          imageUrl: sanitizeImageUrl(parsed.data.imageUrl) || '/src/assets/images/cat_daily_living_1795847832203.jpg',
          displayOrder: parsed.data.displayOrder,
          isActive: true,
        })
        .returning();
      res.status(201).json(created);
    } catch (error) {
      console.error('POST /api/admin/categories error:', error);
      res.status(500).json({ error: 'Failed to create category.' });
    }
  });

  app.get('/api/admin/coupons', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
      res.json(rows);
    } catch (error) {
      console.error('GET /api/admin/coupons error:', error);
      res.status(500).json({ error: 'Failed to load coupons.' });
    }
  });

  app.post('/api/admin/coupons', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const schema = z.object({
        code: z.string().trim().min(3).max(32),
        description: z.string().trim().min(3).max(200),
        discountType: z.enum(['percentage', 'flat']),
        discountValue: z.number().int().min(1).max(100000),
        minOrderAmount: z.number().int().min(0).default(0),
        maxDiscount: z.number().int().min(0).default(0),
        isActive: z.boolean().default(true),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid coupon details.' });

      const [created] = await db
        .insert(coupons)
        .values({
          ...parsed.data,
          code: parsed.data.code.toUpperCase(),
        })
        .returning();
      res.status(201).json(created);
    } catch (error) {
      console.error('POST /api/admin/coupons error:', error);
      res.status(500).json({ error: 'Could not create coupon. Code may already exist.' });
    }
  });

  app.patch('/api/admin/coupons/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const schema = z.object({ isActive: z.boolean() });
      const parsed = schema.safeParse(req.body);
      if (!Number.isInteger(id) || !parsed.success) {
        return res.status(400).json({ error: 'Invalid coupon update.' });
      }
      const [updated] = await db
        .update(coupons)
        .set({ isActive: parsed.data.isActive })
        .where(eq(coupons.id, id))
        .returning();
      res.json(updated);
    } catch (error) {
      console.error('PATCH /api/admin/coupons/:id error:', error);
      res.status(500).json({ error: 'Failed to update coupon.' });
    }
  });

  app.delete('/api/admin/coupons/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid ID.' });
      await db.delete(coupons).where(eq(coupons.id, id));
      res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /api/admin/coupons/:id error:', error);
      res.status(500).json({ error: 'Failed to delete coupon.' });
    }
  });

  app.get('/api/admin/customers', requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const [custRows, orderRows] = await Promise.all([
        db.select().from(customers).orderBy(desc(customers.createdAt)),
        db.select().from(orders).orderBy(desc(orders.createdAt)),
      ]);

      const ordersByUid = new Map<string, typeof orderRows>();
      for (const ord of orderRows) {
        if (ord.customerUid) {
          const list = ordersByUid.get(ord.customerUid) || [];
          list.push(ord);
          ordersByUid.set(ord.customerUid, list);
        }
      }

      res.json(
        custRows.map((c) => {
          const cOrders = ordersByUid.get(c.uid) || [];
          const totalSpend = cOrders
            .filter((o) => o.orderStatus !== 'cancelled' && o.paymentStatus !== 'failed')
            .reduce((sum, o) => sum + o.grandTotal, 0);
          return {
            ...c,
            orderCount: cOrders.length,
            totalSpend,
            orders: cOrders,
          };
        })
      );
    } catch (error) {
      console.error('GET /api/admin/customers error:', error);
      res.status(500).json({ error: 'Failed to load customers.' });
    }
  });

  app.put('/api/admin/settings', requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const schema = z.object({
        businessName: z.string().trim().min(2).max(120),
        businessNameHi: z.string().trim().min(1).max(120),
        tagline: z.string().trim().max(200),
        logoUrl: z.string().trim().max(500).optional().default(''),
        contactPhone: z.string().trim().min(8).max(30),
        whatsappNumber: z.string().trim().min(8).max(30),
        supportEmail: z.string().trim().email().max(150),
        address: z.string().trim().min(5).max(300),
        freeShippingThreshold: z.number().int().min(0).max(100000),
        standardShippingCharge: z.number().int().min(0).max(5000),
        razorpayMode: z.enum(['test', 'live']),
        codEnabled: z.boolean(),
        upiEnabled: z.boolean(),
        upiId: z.string().trim().max(100),
        announcementText: z.string().trim().max(240),
        announcementTextHi: z.string().trim().max(240),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid store settings.',
        });
      }

      const [updated] = await db
        .update(websiteSettings)
        .set({
          ...parsed.data,
          logoUrl: parsed.data.logoUrl ? sanitizeImageUrl(parsed.data.logoUrl) : '',
          updatedAt: new Date(),
        })
        .where(eq(websiteSettings.id, 1))
        .returning();

      res.json({
        ...updated,
        razorpayConfigured: Boolean(
          process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
        ),
        whatsappApiConfigured: Boolean(
          process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
        ),
      });
    } catch (error) {
      console.error('PUT /api/admin/settings error:', error);
      res.status(500).json({ error: 'Failed to save website settings.' });
    }
  });

  // ---------------------------------------------------------------------------
  // VITE DEV / PRODUCTION STATIC FRONTEND SERVING
  // ---------------------------------------------------------------------------

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Apna Shopping Store server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
