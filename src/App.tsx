import { lazy, Suspense } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { Briefcase, LayoutDashboard, Search, Shield } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { MarketplaceProvider } from './contexts/MarketplaceContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { FloatingAtmosphere } from './components/motion/FloatingAtmosphere';
import { MouseCursor } from './components/motion/MouseCursor';
import { SmoothScrollProvider } from './components/motion/SmoothScrollProvider';
import { Footer } from './components/navigation/Footer';
import { Navbar } from './components/navigation/Navbar';
import { HomePage } from './pages/HomePage';

const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const ProviderProfilePage = lazy(() =>
  import('./pages/ProviderProfilePage').then((m) => ({ default: m.ProviderProfilePage }))
);
const BecomeProviderPage = lazy(() =>
  import('./pages/BecomeProviderPage').then((m) => ({ default: m.BecomeProviderPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const CustomerDashboard = lazy(() =>
  import('./pages/CustomerDashboard').then((m) => ({ default: m.CustomerDashboard }))
);
const ProviderDashboard = lazy(() =>
  import('./pages/ProviderDashboard').then((m) => ({ default: m.ProviderDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const FirebaseDiagnosticsPanel = lazy(() =>
  import('./components/admin/FirebaseDiagnosticsPanel').then((m) => ({
    default: m.FirebaseDiagnosticsPanel,
  }))
);
const InfoPage = lazy(() =>
  import('./pages/InfoPage').then((m) => ({ default: m.InfoPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

function RouteSkeleton() {
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12" role="status" aria-label="Loading page">
      <div className="h-60 rounded-3xl bg-white/80 border border-black/[0.06] animate-pulse shadow-sm" />
    </div>
  );
}

function MobileBottomNav() {
  const { user, isProvider, isAdmin } = useAuth();
  const { pathname } = useLocation();
  if (!user) return null;

  const isExplore = pathname === '/explore' || pathname === '/search' || pathname.startsWith('/services/');
  const isDash = pathname === '/dashboard';
  const isProvDash = pathname === '/provider-dashboard';
  const isAdminDash = pathname === '/admin';

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-3 inset-x-3 z-30 apple-glass-pill px-2 py-1 flex items-center justify-around"
    >
      <Link
        to="/explore"
        aria-current={isExplore ? 'page' : undefined}
        className={`flex flex-col items-center justify-center gap-0.5 min-h-[42px] min-w-[56px] px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
          isExplore ? 'bg-[#1D1D1F] text-white font-semibold' : 'text-[#6E6E73]'
        }`}
      >
        <Search className="w-4 h-4" aria-hidden="true" />
        <span>Explore</span>
      </Link>
      <Link
        to="/dashboard"
        aria-current={isDash ? 'page' : undefined}
        className={`flex flex-col items-center justify-center gap-0.5 min-h-[42px] min-w-[56px] px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
          isDash ? 'bg-[#1D1D1F] text-white font-semibold' : 'text-[#6E6E73]'
        }`}
      >
        <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
        <span>Dashboard</span>
      </Link>
      {isProvider && (
        <Link
          to="/provider-dashboard"
          aria-current={isProvDash ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[42px] min-w-[56px] px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
            isProvDash ? 'bg-[#1D1D1F] text-white font-semibold' : 'text-[#6E6E73]'
          }`}
        >
          <Briefcase className="w-4 h-4" aria-hidden="true" />
          <span>Provider</span>
        </Link>
      )}
      {isAdmin && (
        <Link
          to="/admin"
          aria-current={isAdminDash ? 'page' : undefined}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[42px] min-w-[56px] px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
            isAdminDash ? 'bg-[#1D1D1F] text-white' : 'text-[#0F766E]'
          }`}
        >
          <Shield className="w-4 h-4" aria-hidden="true" />
          <span>Admin</span>
        </Link>
      )}
    </nav>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { authReady, user } = useAuth();
  const location = useLocation();
  if (!authReady) {
    return <RouteSkeleton />;
  }
  if (!user) {
    const target = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?redirect=${encodeURIComponent(target)}`} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MarketplaceProvider>
          <BrowserRouter>
            <SmoothScrollProvider>
              <MouseCursor />
              <FloatingAtmosphere />
              <div className="relative z-10 min-h-screen flex flex-col bg-transparent text-[#1D1D1F]">
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-full focus:bg-[#1D1D1F] focus:text-white focus:text-sm focus:font-semibold"
                >
                  Skip to main content
                </a>
                <Navbar />
                <main id="main-content" className="flex-1 pb-20 md:pb-0">
                  <Suspense fallback={<RouteSkeleton />}>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/explore" element={<ExplorePage />} />
                    <Route path="/search" element={<ExplorePage />} />
                    <Route path="/services/:categorySlug" element={<ExplorePage />} />
                    <Route
                      path="/services/:categorySlug/:subcategorySlug"
                      element={<ExplorePage />}
                    />
                    <Route path="/provider/:slugOrId" element={<ProviderProfilePage />} />
                    <Route path="/become-provider" element={<BecomeProviderPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />

                    <Route
                      path="/dashboard"
                      element={
                        <ProtectedRoute>
                          <CustomerDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/provider-dashboard"
                      element={
                        <ProtectedRoute>
                          <ProviderDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute>
                          <AdminDashboard />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/firebase-diagnostics"
                      element={
                        <ProtectedRoute>
                          <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8">
                            <FirebaseDiagnosticsPanel />
                          </div>
                        </ProtectedRoute>
                      }
                    />

                    <Route
                      path="/trust-safety"
                      element={
                        <InfoPage
                          title="Trust & Safety Information"
                          subtitle="How TAG ME protects service seekers and independent professionals."
                          sections={[
                            {
                              heading: 'Transparent Verification',
                              body: 'Verification badges are granted only after an administrator reviews submitted credentials. Unverified profiles never display a verified badge.',
                            },
                            {
                              heading: 'Genuine Booking Reviews',
                              body: 'Reviews can only be submitted once per completed platform booking, preventing unverified or duplicate ratings.',
                            },
                            {
                              heading: 'Reporting & Moderation',
                              body: 'Any signed-in user can report suspicious listings, reviews, or conversations directly to TAG ME moderation.',
                            },
                          ]}
                        />
                      }
                    />
                    <Route
                      path="/provider-guidelines"
                      element={
                        <InfoPage
                          title="Provider Guidelines"
                          subtitle="Standards for representing your skills and services accurately on TAG ME."
                          sections={[
                            {
                              heading: 'Accurate Scope & Pricing',
                              body: 'State clearly whether pricing is fixed, starting-from, hourly, daily, or by custom quotation.',
                            },
                            {
                              heading: 'Credential Honesty',
                              body: 'Regulated trades and licensed professions must only reference active qualifications.',
                            },
                            {
                              heading: 'Respecting Privacy',
                              body: 'Keep customer addresses, phone numbers, and enquiries strictly confidential.',
                            },
                          ]}
                        />
                      }
                    />
                    <Route
                      path="/help"
                      element={
                        <InfoPage
                          title="Help Centre & Contact"
                          subtitle="Support resources for customers and service providers across South Africa."
                          sections={[
                            {
                              heading: 'Getting Started as a Seeker',
                              body: 'Search by service or suburb, review provider storefronts, and sign in to send enquiries, request quotations, or book slots.',
                            },
                            {
                              heading: 'Listing Your Business',
                              body: 'Open List Services in the top bar to complete the 7-step provider onboarding flow.',
                            },
                            {
                              heading: 'Contact Support',
                              body: 'Email support@tagmarketplace.co.za for account assistance or moderation inquiries.',
                            },
                          ]}
                        />
                      }
                    />
                    <Route
                      path="/privacy"
                      element={
                        <InfoPage
                          title="Privacy Policy"
                          subtitle="How TAG ME handles account details, enquiries, and provider records."
                          sections={[
                            {
                              heading: 'Private Account Data',
                              body: 'Personal email addresses and phone numbers are isolated to your private account record and authorised participants during active enquiries.',
                            },
                            {
                              heading: 'Location Permission',
                              body: 'Browser geolocation is only requested when you explicitly click the location button during search.',
                            },
                          ]}
                        />
                      }
                    />
                    <Route
                      path="/terms"
                      element={
                        <InfoPage
                          title="Terms & Conditions"
                          subtitle="Marketplace terms governing the use of TAG ME."
                          sections={[
                            {
                              heading: 'Direct Service Agreements',
                              body: 'TAG ME connects service seekers and independent providers. Accepting a quotation or booking initiates a service arrangement between the customer and provider.',
                            },
                            {
                              heading: 'Demonstration Listings',
                              body: 'Preview listings clearly marked as Demo Listings are illustrative placeholders and not active commercial providers.',
                            },
                          ]}
                        />
                      }
                    />

                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </main>
                <Footer />
                <MobileBottomNav />
              </div>
            </SmoothScrollProvider>
          </BrowserRouter>
        </MarketplaceProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
