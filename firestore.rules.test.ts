/**
 * Standalone Firestore Security Rules Emulator Test Suite
 *
 * Run locally with Firebase Emulator + @firebase/rules-unit-testing installed:
 *   npm i -D @firebase/rules-unit-testing
 *   firebase emulators:exec --only firestore "npx tsx --test firestore.rules.test.ts"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

test.before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'tag-marketplace-rules-test',
    firestore: {
      rules: fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8'),
    },
  });
});

test.after(async () => {
  await testEnv.cleanup();
});

test.beforeEach(async () => {
  await testEnv.clearFirestore();
});

test('blocks unverified users from creating provider profiles or bookings', async () => {
  const unverified = testEnv.authenticatedContext('user_unverified', {
    email: 'test@example.co.za',
    email_verified: false,
  });

  await assertFails(
    setDoc(doc(unverified.firestore(), 'providers', 'prov_1'), {
      providerId: 'prov_1',
      ownerUid: 'user_unverified',
      displayName: 'Unverified Trade',
      slug: 'unverified-trade',
      description: 'Should fail rules check',
      primaryCategory: 'Home and Property',
      categories: ['Home and Property'],
      country: 'South Africa',
      province: 'Gauteng',
      city: 'Johannesburg',
      serviceDeliveryTypes: ['mobile'],
      providerType: 'independent',
      verificationStatus: 'not_submitted',
      profileStatus: 'published',
      featured: false,
      ratingAverage: 0,
      reviewCount: 0,
    })
  );
});

test('prevents non-owners from mutating another provider profile or escalating verification', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', 'owner_1'), {
      uid: 'owner_1',
      fullName: 'Owner One',
      email: 'owner@example.co.za',
      role: 'provider',
      accountStatus: 'active',
      country: 'South Africa',
    });
    await setDoc(doc(db, 'users', 'attacker_1'), {
      uid: 'attacker_1',
      fullName: 'Attacker',
      email: 'attacker@example.co.za',
      role: 'seeker',
      accountStatus: 'active',
      country: 'South Africa',
    });
    await setDoc(doc(db, 'providers', 'prov_owner'), {
      providerId: 'prov_owner',
      ownerUid: 'owner_1',
      displayName: 'Legit Pro',
      slug: 'legit-pro',
      description: 'Valid professional provider',
      primaryCategory: 'Home and Property',
      categories: ['Home and Property'],
      country: 'South Africa',
      province: 'Gauteng',
      city: 'Johannesburg',
      serviceDeliveryTypes: ['mobile'],
      providerType: 'independent',
      verificationStatus: 'not_submitted',
      profileStatus: 'published',
      featured: false,
      ratingAverage: 0,
      reviewCount: 0,
    });
  });

  const ownerCtx = testEnv.authenticatedContext('owner_1', {
    email: 'owner@example.co.za',
    email_verified: true,
  });
  const attackerCtx = testEnv.authenticatedContext('attacker_1', {
    email: 'attacker@example.co.za',
    email_verified: true,
  });

  // Owner cannot self-verify
  await assertFails(
    updateDoc(doc(ownerCtx.firestore(), 'providers', 'prov_owner'), {
      verificationStatus: 'verified',
    })
  );

  // Attacker cannot overwrite owner's provider profile
  await assertFails(
    updateDoc(doc(attackerCtx.firestore(), 'providers', 'prov_owner'), {
      headline: 'Hacked',
    })
  );
});

test('keeps verificationSubmissions private to owner and admin', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'verificationSubmissions', 'prov_1'), {
      providerId: 'prov_1',
      ownerUid: 'owner_1',
      providerName: 'Owner Co',
      credentialNote: 'CIPC certificate',
      documentURLs: ['https://firebasestorage.googleapis.com/example.pdf'],
      status: 'pending_review',
    });
  });

  const ownerCtx = testEnv.authenticatedContext('owner_1', { email_verified: true });
  const strangerCtx = testEnv.authenticatedContext('stranger_1', { email_verified: true });
  const adminCtx = testEnv.authenticatedContext('admin_1', {
    email: 'Musamdpu@gmail.com',
    email_verified: true,
  });

  await assertSucceeds(getDoc(doc(ownerCtx.firestore(), 'verificationSubmissions', 'prov_1')));
  await assertFails(getDoc(doc(strangerCtx.firestore(), 'verificationSubmissions', 'prov_1')));
  await assertSucceeds(getDoc(doc(adminCtx.firestore(), 'verificationSubmissions', 'prov_1')));
});
