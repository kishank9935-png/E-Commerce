import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  adminUsers,
  categories,
  coupons,
  products,
  websiteSettings,
} from './schema.ts';
import { buildSeedProducts, SEED_CATEGORIES, SEED_COUPONS } from './seed-data.ts';

let seedPromise: Promise<void> | null = null;
let seededDone = false;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (seededDone) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      // 1. Ensure default website_settings row (id = 1)
      await db
        .insert(websiteSettings)
        .values({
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
          razorpayMode: process.env.RAZORPAY_MODE === 'live' ? 'live' : 'test',
          codEnabled: true,
          upiEnabled: true,
          upiId: 'apnashoppingstore@upi',
          announcementText:
            'Free delivery across India on orders above ₹999 · WhatsApp Support: +91 6392199296',
          announcementTextHi:
            '₹999 से अधिक के ऑर्डर पर पूरे भारत में मुफ़्त डिलीवरी · व्हाट्सएप सहायता: +91 6392199296',
        })
        .onConflictDoNothing({ target: websiteSettings.id });

      // 2. Ensure initial super admin email exists
      await db
        .insert(adminUsers)
        .values({
          email: 'kishank9935@gmail.com',
          fullName: 'Store Owner',
          role: 'super_admin',
          isActive: true,
        })
        .onConflictDoNothing({ target: adminUsers.email });

      // 3. Seed categories if empty
      const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
      if (Number(catCount) === 0) {
        await db
          .insert(categories)
          .values(SEED_CATEGORIES)
          .onConflictDoNothing({ target: categories.slug });
      }

      // 4. Seed 108 demo products if empty
      const [{ value: prodCount }] = await db.select({ value: count() }).from(products);
      if (Number(prodCount) === 0) {
        const allCats = await db.select().from(categories);
        const catIdBySlug: Record<string, number> = {};
        for (const c of allCats) {
          catIdBySlug[c.slug] = c.id;
        }
        const productRows = buildSeedProducts(catIdBySlug).filter((p) => Boolean(p.categoryId));
        if (productRows.length > 0) {
          // Insert in chunks of 36 for clean batched PostgreSQL inserts
          for (let i = 0; i < productRows.length; i += 36) {
            await db
              .insert(products)
              .values(productRows.slice(i, i + 36))
              .onConflictDoNothing({ target: products.sku });
          }
        }
      }

      // 5. Seed demo coupons if empty
      const [{ value: couponCount }] = await db.select({ value: count() }).from(coupons);
      if (Number(couponCount) === 0) {
        await db
          .insert(coupons)
          .values(SEED_COUPONS)
          .onConflictDoNothing({ target: coupons.code });
      }

      seededDone = true;
    } catch (error) {
      seedPromise = null;
      console.error('Database seed failed:', error);
      throw new Error('Failed to initialize store catalog data.', { cause: error });
    }
  })();

  return seedPromise;
}
