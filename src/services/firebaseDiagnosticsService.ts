import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { deleteStorageFileByUrl, uploadMarketplaceImage } from '../firebase/storage';
import { fetchMyProviderProfile } from './marketplaceService';

export interface DiagnosticCheckResult {
  id: string;
  name: string;
  category: 'auth' | 'firestore' | 'rules' | 'storage';
  status: 'passed' | 'failed';
  durationMs: number;
  detail: string;
}

function makeTinyPngFile(name: string): File {
  // Valid 1x1 transparent PNG binary
  const bytes = new Uint8Array([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0,
    0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 13, 73, 68, 65, 84, 120,
    156, 99, 96, 0, 0, 0, 2, 0, 1, 226, 33, 188, 51, 0, 0, 0, 0, 73, 69, 78, 68,
    174, 66, 96, 130,
  ]);
  return new File([bytes], name, { type: 'image/png' });
}

async function measureCheck(
  id: string,
  name: string,
  category: DiagnosticCheckResult['category'],
  fn: () => Promise<string>
): Promise<DiagnosticCheckResult> {
  const start = performance.now();
  try {
    const detail = await fn();
    return {
      id,
      name,
      category,
      status: 'passed',
      durationMs: Math.round(performance.now() - start),
      detail,
    };
  } catch (err) {
    return {
      id,
      name,
      category,
      status: 'failed',
      durationMs: Math.round(performance.now() - start),
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function runLiveFirebaseVerificationSuite(
  isAdmin: boolean
): Promise<DiagnosticCheckResult[]> {
  const results: DiagnosticCheckResult[] = [];

  // 1. Firebase Auth & User Profile Check
  results.push(
    await measureCheck(
      'auth-session',
      'Firebase Authentication & User Profile',
      'auth',
      async () => {
        const user = auth.currentUser;
        if (!user) throw new Error('No authenticated Firebase user session.');
        if (!user.emailVerified) {
          throw new Error('Signed-in user email is not verified (emailVerified=false).');
        }
        const userSnap = await getDocFromServer(doc(db, 'users', user.uid));
        if (!userSnap.exists()) {
          throw new Error(`Missing Firestore profile document at users/${user.uid}.`);
        }
        const profile = userSnap.data() as { role?: string; accountStatus?: string };
        return `Verified UID ${user.uid} (${user.email}) · role=${profile.role} · status=${profile.accountStatus}`;
      }
    )
  );

  // 2. Cloud Firestore Live Server Reachability
  results.push(
    await measureCheck(
      'firestore-ping',
      'Cloud Firestore Live Server Reachability',
      'firestore',
      async () => {
        await getDocFromServer(doc(db, 'test', 'connection'));
        const catSnap = await getDocs(query(collection(db, 'categories'), limit(50)));
        return `Server ping succeeded via getDocFromServer; found ${catSnap.size} category doc(s) in Cloud Firestore.`;
      }
    )
  );

  // 3. Real Firestore Persistence Round-Trip (Create -> Server Read -> Delete)
  results.push(
    await measureCheck(
      'firestore-crud',
      'Cloud Firestore Persistence Round-Trip',
      'firestore',
      async () => {
        const user = auth.currentUser;
        if (!user || !user.emailVerified) {
          throw new Error('Verified user required for persistence round-trip.');
        }

        const favId = `${user.uid}_diag_persistence`;
        const favRef = doc(db, 'favourites', favId);
        await setDoc(favRef, {
          favouriteId: favId,
          customerUid: user.uid,
          providerId: 'diag-probe-provider',
          providerName: 'Diagnostics Persistence Probe',
          primaryCategory: 'Verification',
          city: 'Johannesburg',
          createdAt: serverTimestamp(),
        });

        const serverSnap = await getDocFromServer(favRef);
        if (!serverSnap.exists()) {
          throw new Error('Written document was not returned by getDocFromServer.');
        }
        await deleteDoc(favRef);

        const afterDelete = await getDocFromServer(favRef);
        if (afterDelete.exists()) {
          throw new Error('Deleted document still exists on server.');
        }

        const notes: string[] = ['favourites create/server-read/delete passed'];

        if (isAdmin) {
          const catId = `diag-cat-${Date.now()}`;
          const catRef = doc(db, 'categories', catId);
          await setDoc(catRef, {
            categoryId: catId,
            name: 'Diagnostic Probe Category',
            slug: catId,
            description: 'Initial probe description',
            icon: 'Layers',
            subcategories: ['Probe Sub'],
            active: false,
            displayOrder: 999,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(catRef, {
            description: 'Updated probe description',
            updatedAt: serverTimestamp(),
          });
          const updatedSnap = await getDocFromServer(catRef);
          if (updatedSnap.data()?.description !== 'Updated probe description') {
            throw new Error('Admin category update did not persist.');
          }
          await deleteDoc(catRef);
          notes.push('admin categories create/update/server-read/delete passed');
        } else {
          const myProv = await fetchMyProviderProfile(user.uid).catch(() => null);
          if (myProv) {
            const svcId = `diag-svc-${Date.now()}`;
            const svcRef = doc(db, 'services', svcId);
            await setDoc(svcRef, {
              serviceId: svcId,
              providerId: myProv.providerId,
              ownerUid: user.uid,
              title: 'Diagnostic Probe Service',
              slug: svcId,
              description: 'Temporary service persistence test.',
              categoryId: 'cat-other',
              categoryName: 'Other Services',
              pricingModel: 'custom_quote',
              price: 0,
              currency: 'ZAR',
              status: 'paused',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await updateDoc(svcRef, {
              description: 'Updated diagnostic persistence test.',
              updatedAt: serverTimestamp(),
            });
            const svcSnap = await getDocFromServer(svcRef);
            if (svcSnap.data()?.description !== 'Updated diagnostic persistence test.') {
              throw new Error('Provider service update did not persist.');
            }
            await deleteDoc(svcRef);
            notes.push('provider services create/update/server-read/delete passed');
          }
        }

        return notes.join('; ');
      }
    )
  );

  // 4. Role-Based Security Rules Enforcement (Negative Checks)
  results.push(
    await measureCheck(
      'rules-rbac',
      'Security Rules & Role-Based Permission Rejection',
      'rules',
      async () => {
        const user = auth.currentUser;
        if (!user) throw new Error('Signed-in user required.');

        const rejectCases: Array<{ label: string; op: () => Promise<unknown> }> = [
          {
            label: 'forged ownerUid / self-verified provider create',
            op: () =>
              setDoc(doc(db, 'providers', `diag-forged-${Date.now()}`), {
                providerId: `diag-forged-${Date.now()}`,
                ownerUid: 'unauthorized_other_uid',
                providerType: 'independent',
                displayName: 'Forged Provider',
                slug: 'forged-provider',
                description: 'Should be rejected by Firestore security rules.',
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
                reviewCount: 99,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }),
          },
          {
            label: 'forged user profile role escalation',
            op: () =>
              setDoc(doc(db, 'users', `forged_user_${Date.now()}`), {
                uid: `forged_user_${Date.now()}`,
                fullName: 'Forged User',
                email: 'forged@example.co.za',
                role: 'admin',
                accountStatus: 'active',
                country: 'South Africa',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }),
          },
        ];

        for (const testCase of rejectCases) {
          let rejected = false;
          try {
            await testCase.op();
          } catch (err) {
            const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
            if (msg.includes('permission') || msg.includes('insufficient')) {
              rejected = true;
            } else {
              throw err;
            }
          }
          if (!rejected) {
            throw new Error(`Security gap: ${testCase.label} was NOT rejected.`);
          }
        }

        // Verify scoped query boundary works for active user
        await getDocs(
          query(collection(db, 'enquiries'), where('customerUid', '==', user.uid), limit(5))
        );

        return 'Forged ownerUid, admin escalation, and self-verification rejected with PERMISSION_DENIED; scoped user query succeeded.';
      }
    )
  );

  // 5. Firebase Storage Upload, Download & Delete Round-Trip
  results.push(
    await measureCheck(
      'storage-roundtrip',
      'Firebase Storage Upload, Fetch & Delete',
      'storage',
      async () => {
        const probeFile = makeTinyPngFile(`diag-${Date.now()}.png`);
        const url = await uploadMarketplaceImage(probeFile, 'users', 'diag');
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) {
          throw new Error(`Uploaded file returned HTTP ${res.status} on fetch.`);
        }
        const buf = await res.arrayBuffer();
        if (buf.byteLength === 0) {
          throw new Error('Fetched uploaded file had 0 bytes.');
        }
        await deleteStorageFileByUrl(url);
        return `Uploaded PNG (${probeFile.size} bytes), verified HTTP GET (${buf.byteLength} bytes), and deleted cleanly.`;
      }
    )
  );

  return results;
}
