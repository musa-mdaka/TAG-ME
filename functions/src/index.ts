import * as crypto from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onRequest } from 'firebase-functions/v2/https';

initializeApp();

const databaseId = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-tag-473a9683-206a-4d1a-9c09-b58dd2accdcc';
const db = getFirestore(databaseId);

/**
 * Recomputes authoritative provider ratingAverage and reviewCount whenever a review is created, updated, or deleted.
 */
export const onReviewWritten = onDocumentWritten(
  {
    document: 'reviews/{reviewId}',
    database: databaseId,
  },
  async (event) => {
    const afterData = event.data?.after?.data();
    const beforeData = event.data?.before?.data();
    const providerId = (afterData?.providerId || beforeData?.providerId) as string | undefined;

    if (!providerId) {
      return;
    }

    const reviewsSnap = await db
      .collection('reviews')
      .where('providerId', '==', providerId)
      .where('status', '==', 'published')
      .get();

    const ratings = reviewsSnap.docs
      .map((docSnap) => Number(docSnap.data().rating || 0))
      .filter((r) => r >= 1 && r <= 5);

    const reviewCount = ratings.length;
    const ratingAverage =
      reviewCount > 0
        ? Math.round((ratings.reduce((sum, r) => sum + r, 0) / reviewCount) * 10) / 10
        : 0;

    const providerRef = db.collection('providers').doc(providerId);
    const providerSnap = await providerRef.get();
    if (!providerSnap.exists) {
      return;
    }

    await providerRef.update({
      ratingAverage,
      reviewCount,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
);

/**
 * Synchronizes Firebase Auth custom claims whenever an admin record is added or removed.
 */
export const syncAdminClaim = onDocumentWritten(
  {
    document: 'admins/{uid}',
    database: databaseId,
  },
  async (event) => {
    const uid = event.params.uid;
    const isAdmin = Boolean(event.data?.after?.exists);
    try {
      const userRecord = await getAuth().getUser(uid);
      const existingClaims = userRecord.customClaims || {};
      await getAuth().setCustomUserClaims(uid, {
        ...existingClaims,
        admin: isAdmin,
      });
    } catch (error) {
      console.error('Failed to sync custom admin claim for', uid, error);
    }
  }
);

const VALID_PLANS = new Set(['free', 'growth', 'featured']);

function isValidHexSignature(provided: unknown, expectedHex: string): boolean {
  if (typeof provided !== 'string' || provided.length !== expectedHex.length) {
    return false;
  }
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Verifies Paystack webhook HMAC-SHA512 signatures and activates provider subscriptions server-side.
 */
export const paystackWebhook = onRequest(async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    res.status(503).json({ error: 'PAYSTACK_SECRET_KEY is not configured.' });
    return;
  }

  const signature = req.headers['x-paystack-signature'];
  const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body ?? {});
  const expectedHash = crypto.createHmac('sha512', secretKey).update(rawBody).digest('hex');

  if (!isValidHexSignature(signature, expectedHash)) {
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const event = req.body as {
    event?: string;
    data?: {
      metadata?: {
        providerId?: string;
        ownerUid?: string;
        plan?: 'free' | 'growth' | 'featured';
      };
    };
  };

  if (event?.event === 'charge.success' || event?.event === 'subscription.create') {
    const metadata = event.data?.metadata;
    const providerId = metadata?.providerId?.trim();
    const ownerUid = metadata?.ownerUid?.trim();
    const plan = metadata?.plan;

    if (providerId && ownerUid && plan && VALID_PLANS.has(plan)) {
      const providerRef = db.collection('providers').doc(providerId);
      const providerSnap = await providerRef.get();
      if (!providerSnap.exists || providerSnap.data()?.ownerUid !== ownerUid) {
        res.status(400).json({ error: 'Provider ownership mismatch.' });
        return;
      }

      const subscriptionId = `sub_${providerId}`;
      const subRef = db.collection('subscriptions').doc(subscriptionId);
      const existingSub = await subRef.get();

      await subRef.set(
        {
          subscriptionId,
          providerId,
          ownerUid,
          plan,
          status: 'active',
          ...(existingSub.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      if (plan === 'featured') {
        await providerRef.update({
          featured: true,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }
  }

  res.status(200).json({ received: true });
});
