import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './config';
import { UserProfile, UserRole } from '../types/marketplace';

export const ADMIN_BOOTSTRAP_EMAIL = 'musamdpu@gmail.com';

const userDocLocks = new Map<string, Promise<unknown>>();

export async function ensureUserDocument(
  user: User,
  desiredRole: 'seeker' | 'provider' = 'seeker',
  fullNameOverride?: string
): Promise<UserProfile> {
  const prevLock = userDocLocks.get(user.uid) || Promise.resolve();
  const task = prevLock
    .catch(() => undefined)
    .then(async (): Promise<UserProfile> => {
      const path = `users/${user.uid}`;
      try {
        const ref = doc(db, 'users', user.uid);
        const safeRole: UserRole = desiredRole === 'provider' ? 'provider' : 'seeker';
        const safeName =
          (fullNameOverride || user.displayName || user.email?.split('@')[0] || 'TAG ME User')
            .trim()
            .slice(0, 120) || 'TAG ME User';
        const safeEmail =
          (user.email || `${user.uid}@tag.local`).trim().slice(0, 180) || `${user.uid}@tag.local`;

        if (!user.emailVerified) {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            return snap.data() as UserProfile;
          }
          return {
            uid: user.uid,
            fullName: safeName,
            email: safeEmail,
            phone: (user.phoneNumber || '').slice(0, 40),
            photoURL: (user.photoURL || '').slice(0, 500),
            role: safeRole,
            accountStatus: 'active',
            country: 'South Africa',
          };
        }

        const result = await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (snap.exists()) {
            const existing = snap.data() as UserProfile;
            if (existing.role === 'seeker' && desiredRole === 'provider') {
              tx.update(ref, {
                role: 'provider',
                updatedAt: serverTimestamp(),
              });
              return { ...existing, role: 'provider' as UserRole };
            }
            return existing;
          }

          const profile: UserProfile = {
            uid: user.uid,
            fullName: safeName,
            email: safeEmail,
            phone: (user.phoneNumber || '').slice(0, 40),
            photoURL: (user.photoURL || '').slice(0, 500),
            role: safeRole,
            accountStatus: 'active',
            country: 'South Africa',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          tx.set(ref, profile);
          return profile;
        });

        return result;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    });

  userDocLocks.set(user.uid, task);
  try {
    return await task;
  } finally {
    if (userDocLocks.get(user.uid) === task) {
      userDocLocks.delete(user.uid);
    }
  }
}

export async function signInWithGoogle(
  desiredRole: 'seeker' | 'provider' = 'seeker'
): Promise<{ user: User; profile: UserProfile }> {
  const cred = await signInWithPopup(auth, googleProvider);
  const profile = await ensureUserDocument(cred.user, desiredRole);
  return { user: cred.user, profile };
}

export async function registerWithEmail(params: {
  fullName: string;
  email: string;
  password: string;
  role: 'seeker' | 'provider';
}): Promise<{ user: User; verificationSent: boolean }> {
  const cred = await createUserWithEmailAndPassword(
    auth,
    params.email.trim(),
    params.password
  );
  await updateProfile(cred.user, { displayName: params.fullName.trim() });
  let verificationSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }
  return { user: cred.user, verificationSent };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ user: User; profile: UserProfile | null }> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  if (cred.user.emailVerified) {
    const profile = await ensureUserDocument(cred.user, 'seeker');
    return { user: cred.user, profile };
  }
  return { user: cred.user, profile: null };
}

export async function resolvePostAuthPath(
  user: User,
  profile: UserProfile | null,
  requestedRedirect?: string | null
): Promise<string> {
  if (
    requestedRedirect &&
    requestedRedirect.startsWith('/') &&
    !requestedRedirect.startsWith('//') &&
    !requestedRedirect.startsWith('/login') &&
    !requestedRedirect.startsWith('/register')
  ) {
    return requestedRedirect;
  }
  if (user.emailVerified) {
    if (
      user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase() ||
      profile?.role === 'admin'
    ) {
      return '/admin';
    }
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) return '/admin';
    } catch {
      // Ignore transient admin check failures and fall back to profile role
    }
  }
  if (profile?.role === 'provider') return '/provider-dashboard';
  return '/dashboard';
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerification(): Promise<void> {
  if (!auth.currentUser) throw new Error('No signed-in user.');
  await sendEmailVerification(auth.currentUser);
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

export function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method -> Email/Password). Use Google Sign-In below, or enable Email/Password in Firebase Console.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Check your details or reset your password.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In window was closed before completing sign-in.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Authentication error occurred.';
  }
}
