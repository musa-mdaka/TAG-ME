import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  ensureUserDocument,
  signOutUser,
} from '../firebase/auth';
import { UserProfile } from '../types/marketplace';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  isProvider: boolean;
  isSuspended: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  const loadUserContext = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setIsAdminDoc(false);
      return;
    }
    try {
      const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (userSnap.exists()) {
        setProfile(userSnap.data() as UserProfile);
      } else if (firebaseUser.emailVerified) {
        const created = await ensureUserDocument(firebaseUser, 'seeker');
        setProfile(created);
      } else {
        setProfile({
          uid: firebaseUser.uid,
          fullName: firebaseUser.displayName || 'Unverified User',
          email: firebaseUser.email || '',
          role: 'seeker',
          accountStatus: 'active',
          country: 'South Africa',
        });
      }

      if (firebaseUser.emailVerified) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          setIsAdminDoc(adminSnap.exists());
        } catch {
          setIsAdminDoc(false);
        }
      } else {
        setIsAdminDoc(false);
      }
    } catch {
      setProfile(null);
      setIsAdminDoc(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      void loadUserContext(firebaseUser).finally(() => {
        setAuthReady(true);
      });
    });
    return unsub;
  }, [loadUserContext]);

  const refreshProfile = useCallback(async () => {
    await auth.currentUser?.reload();
    const current = auth.currentUser;
    setUser(current);
    await loadUserContext(current);
  }, [loadUserContext]);

  const signOut = useCallback(async () => {
    await signOutUser();
    setUser(null);
    setProfile(null);
    setIsAdminDoc(false);
  }, []);

  const isAdmin =
    Boolean(user?.emailVerified) &&
    (user?.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase() ||
      isAdminDoc ||
      profile?.role === 'admin');

  const isProvider = profile?.role === 'provider' || isAdmin;
  const isSuspended = profile?.accountStatus === 'suspended';

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        isProvider,
        isSuspended,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
