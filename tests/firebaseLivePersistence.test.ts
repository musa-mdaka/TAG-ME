import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  getCountFromServer,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  terminate,
  where,
} from 'firebase/firestore';
import { getStorage, ref } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig, `live-persistence-test-${Date.now()}`);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const auth = getAuth(app);
const storage = getStorage(app);

function assertPermissionDenied(err: unknown, context: string): void {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : String(err);
  assert.ok(
    code.includes('permission-denied') || msg.toLowerCase().includes('permission'),
    `${context}: expected permission-denied, got code="${code}" message="${msg}"`
  );
}

test.after(async () => {
  await terminate(db);
  await deleteApp(app);
});

test('Firebase SDK config points to provisioned TAG project, database, and storage bucket', () => {
  assert.ok(firebaseConfig.projectId);
  assert.ok(firebaseConfig.firestoreDatabaseId);
  assert.ok(firebaseConfig.storageBucket);
  assert.equal(auth.app.options.projectId, firebaseConfig.projectId);
  assert.equal(storage.app.options.storageBucket, firebaseConfig.storageBucket);
  const sampleRef = ref(storage, 'users/test-uid/avatar.png');
  assert.equal(sampleRef.bucket, firebaseConfig.storageBucket);
});

test('Live Cloud Firestore server ping succeeds via /test/connection', async () => {
  const snap = await getDocFromServer(doc(db, 'test', 'connection'));
  assert.equal(typeof snap.exists(), 'boolean');
});

test('Live Cloud Firestore public catalog queries, counts, and cursor pagination execute against real database', async () => {
  const [catsSnap, provsSnap, svcsSnap, settingsSnap, provCountSnap, svcCountSnap] =
    await Promise.all([
      getDocs(query(collection(db, 'categories'), where('active', '==', true), limit(50))),
      getDocs(
        query(
          collection(db, 'providers'),
          where('profileStatus', '==', 'published'),
          orderBy(documentId(), 'asc'),
          limit(10)
        )
      ),
      getDocs(
        query(
          collection(db, 'services'),
          where('status', '==', 'published'),
          orderBy(documentId(), 'asc'),
          limit(10)
        )
      ),
      getDocFromServer(doc(db, 'platformSettings', 'config')),
      getCountFromServer(
        query(collection(db, 'providers'), where('profileStatus', '==', 'published'))
      ),
      getCountFromServer(query(collection(db, 'services'), where('status', '==', 'published'))),
    ]);

  assert.ok(catsSnap.size >= 0);
  assert.ok(provsSnap.size >= 0);
  assert.ok(svcsSnap.size >= 0);
  assert.equal(typeof settingsSnap.exists(), 'boolean');
  assert.equal(typeof provCountSnap.data().count, 'number');
  assert.equal(typeof svcCountSnap.data().count, 'number');

  if (!provsSnap.empty) {
    const lastDoc = provsSnap.docs[provsSnap.docs.length - 1];
    const page2 = await getDocs(
      query(
        collection(db, 'providers'),
        where('profileStatus', '==', 'published'),
        orderBy(documentId(), 'asc'),
        startAfter(lastDoc),
        limit(10)
      )
    );
    assert.ok(page2.size >= 0);
  }
});

test('Live Cloud Firestore security rules reject unauthenticated writes and private reads', async () => {
  const unauthorizedWrites: Array<{ label: string; op: () => Promise<unknown> }> = [
    {
      label: 'users role escalation write',
      op: () =>
        setDoc(doc(db, 'users', 'unauth_probe_user'), {
          uid: 'unauth_probe_user',
          fullName: 'Unauth Probe',
          email: 'unauth@example.co.za',
          role: 'admin',
          accountStatus: 'active',
          country: 'South Africa',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
    },
    {
      label: 'providers unauthenticated write',
      op: () =>
        setDoc(doc(db, 'providers', 'unauth_probe_prov'), {
          providerId: 'unauth_probe_prov',
          ownerUid: 'unauth_probe_user',
          providerType: 'independent',
          displayName: 'Unauthorized Probe',
          slug: 'unauthorized-probe',
          description: 'Must be rejected by deployed firestore.rules.',
          primaryCategory: 'Home and Property',
          categories: ['Home and Property'],
          country: 'South Africa',
          province: 'Gauteng',
          city: 'Johannesburg',
          serviceDeliveryTypes: ['mobile'],
          verificationStatus: 'verified',
          profileStatus: 'published',
          featured: true,
          ratingAverage: 5,
          reviewCount: 10,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
    },
    {
      label: 'bookings unauthenticated write',
      op: () =>
        setDoc(doc(db, 'bookings', 'unauth_probe_booking'), {
          bookingId: 'unauth_probe_booking',
          customerUid: 'unauth_probe_user',
          customerName: 'Unauth Probe',
          providerId: 'prov_1',
          providerOwnerUid: 'owner_1',
          providerName: 'Legit Pro',
          serviceTitle: 'Probe',
          dateStr: '2026-12-25',
          timeSlot: '09:30',
          timezone: 'Africa/Johannesburg',
          status: 'requested',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
    },
    {
      label: 'verificationSubmissions unauthenticated write',
      op: () =>
        setDoc(doc(db, 'verificationSubmissions', 'unauth_probe_verif'), {
          providerId: 'unauth_probe_verif',
          ownerUid: 'unauth_probe_user',
          providerName: 'Probe',
          credentialNote: 'Fake doc',
          documentURLs: [],
          status: 'verified',
          submittedAt: serverTimestamp(),
        }),
    },
    {
      label: 'admins escalation write',
      op: () =>
        setDoc(doc(db, 'admins', 'unauth_probe_admin'), {
          uid: 'unauth_probe_admin',
          email: 'unauth@example.co.za',
          grantedBy: 'self',
          createdAt: serverTimestamp(),
        }),
    },
  ];

  for (const item of unauthorizedWrites) {
    let rejectedErr: unknown = null;
    try {
      await item.op();
    } catch (err) {
      rejectedErr = err;
    }
    assert.ok(rejectedErr !== null, `${item.label} should fail`);
    assertPermissionDenied(rejectedErr, item.label);
  }

  let privateUserReadErr: unknown = null;
  try {
    await getDocFromServer(doc(db, 'users', 'private_user_probe'));
  } catch (err) {
    privateUserReadErr = err;
  }
  assert.ok(privateUserReadErr !== null, 'Private users doc read should fail when unauthenticated');
  assertPermissionDenied(privateUserReadErr, 'private users doc read');

  let privateDossierReadErr: unknown = null;
  try {
    await getDocs(query(collection(db, 'verificationSubmissions'), limit(1)));
  } catch (err) {
    privateDossierReadErr = err;
  }
  assert.ok(privateDossierReadErr !== null, 'Private verificationSubmissions list should fail when unauthenticated');
  assertPermissionDenied(privateDossierReadErr, 'private verificationSubmissions list');
});

test('Live Firebase Auth endpoint responds cleanly for project API key', async () => {
  let authErrCode = '';
  try {
    await signInWithEmailAndPassword(auth, 'nonexistent-probe@tag-test.invalid', 'invalid-password-123');
  } catch (err) {
    authErrCode =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
  }
  assert.ok(
    authErrCode.startsWith('auth/'),
    `Expected live Firebase Auth error code (auth/*), got "${authErrCode}"`
  );
  assert.notEqual(authErrCode, 'auth/network-request-failed');
  assert.notEqual(authErrCode, 'auth/invalid-api-key');
});
