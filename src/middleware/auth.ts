import { Request, Response, NextFunction } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { adminUsers, customers } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  customerRecord?: typeof customers.$inferSelect;
  isAdmin?: boolean;
}

const DEFAULT_OWNER_EMAIL = 'kishank9935@gmail.com';

export function getEnvAdminEmails(): string[] {
  const envList = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([DEFAULT_OWNER_EMAIL, ...envList]));
}

export async function isEmailOrUidAdmin(uid: string, email?: string | null): Promise<boolean> {
  const normalizedEmail = (email || '').trim().toLowerCase();
  if (normalizedEmail && getEnvAdminEmails().includes(normalizedEmail)) {
    return true;
  }
  try {
    if (normalizedEmail) {
      const byEmail = await db
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.email, normalizedEmail))
        .limit(1);
      if (byEmail.length > 0 && byEmail[0].isActive) {
        return true;
      }
    }
    const byUid = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.uid, uid))
      .limit(1);
    return byUid.length > 0 && byUid[0].isActive;
  } catch (error) {
    console.error('Admin verification lookup failed:', error);
    return false;
  }
}

export async function syncCustomerFromToken(decoded: DecodedIdToken) {
  const email = (decoded.email || '').trim().toLowerCase();
  const displayName = decoded.name || email.split('@')[0] || 'Customer';
  const adminFlag = await isEmailOrUidAdmin(decoded.uid, email);

  try {
    const existing = await db
      .select()
      .from(customers)
      .where(eq(customers.uid, decoded.uid))
      .limit(1);

    if (existing.length > 0) {
      if (adminFlag && existing[0].role !== 'admin') {
        const updated = await db
          .update(customers)
          .set({ role: 'admin', updatedAt: new Date() })
          .where(eq(customers.uid, decoded.uid))
          .returning();
        return { customer: updated[0], isAdmin: true };
      }
      return { customer: existing[0], isAdmin: adminFlag || existing[0].role === 'admin' };
    }

    const inserted = await db
      .insert(customers)
      .values({
        uid: decoded.uid,
        email,
        fullName: displayName,
        role: adminFlag ? 'admin' : 'customer',
      })
      .onConflictDoUpdate({
        target: customers.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    if (adminFlag && email) {
      await db
        .insert(adminUsers)
        .values({
          uid: decoded.uid,
          email,
          fullName: displayName,
          role: 'super_admin',
          isActive: true,
        })
        .onConflictDoUpdate({
          target: adminUsers.email,
          set: { uid: decoded.uid, isActive: true },
        });
    }

    return { customer: inserted[0], isAdmin: adminFlag };
  } catch (error) {
    console.error('Failed to sync customer record:', error);
    throw new Error('Authentication profile sync failed.', { cause: error });
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token missing.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const { customer, isAdmin } = await syncCustomerFromToken(decoded);
    req.customerRecord = customer;
    req.isAdmin = isAdmin;
    next();
  } catch (error) {
    console.error('Token verification failed:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return next();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const { customer, isAdmin } = await syncCustomerFromToken(decoded);
    req.customerRecord = customer;
    req.isAdmin = isAdmin;
  } catch {
    // Treat invalid optional tokens as guest
  }
  next();
};

export const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  await requireAuth(req, res, () => {
    if (!req.isAdmin) {
      return res.status(403).json({ error: 'Admin privileges are required to access this resource.' });
    }
    next();
  });
};
