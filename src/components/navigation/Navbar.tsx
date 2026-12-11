import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export function Navbar() {
  const { user, isAdmin, isProvider, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();

  const dashboardPath = isAdmin
    ? '/admin'
    : isProvider
      ? '/provider-dashboard'
      : '/dashboard';

  const leftNavItems = [
    {
      label: 'Explore',
      to: '/explore',
      active:
        pathname === '/explore' ||
        pathname === '/search' ||
        pathname.startsWith('/services/'),
    },
    {
      label: 'Categories',
      to: '/#categories',
      active: pathname === '/' && hash === '#categories',
    },
    {
      label: 'How It Works',
      to: '/#how-it-works',
      active: pathname === '/' && hash === '#how-it-works',
    },
  ];

  const rightLinks = [
    {
      label: 'List Services',
      to: '/become-provider',
      active: pathname === '/become-provider',
    },
    {
      label: 'Help',
      to: '/help',
      active: pathname === '/help',
    },
  ];

  return (
    <header className="sticky top-0 z-40 w-full px-3 sm:px-6 pt-3 pb-1 pointer-events-none">
      <div className="max-w-[1260px] mx-auto pointer-events-auto">
        <div className="apple-glass-pill h-14 px-3 sm:px-4 grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-3 transition-all duration-300">
          {/* Left Zone: Frosted Pill Tabs (Veltrix cadence) */}
          <nav
            aria-label="Primary discovery navigation"
            className="hidden md:flex items-center gap-1.5"
          >
            {leftNavItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-[0.06em] transition-all duration-200 whitespace-nowrap shrink-0 ${
                  item.active
                    ? 'bg-[#1D1D1F] text-white shadow-sm'
                    : 'bg-[#ECEFF4]/90 text-[#1D1D1F]/80 hover:bg-white hover:text-[#1D1D1F] border border-black/[0.05]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Center Zone: Geometric TAG ME Emblem + Wordmark */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-extrabold tracking-[0.06em] text-[#1D1D1F] whitespace-nowrap shrink-0 justify-self-start md:justify-self-center pl-1 md:pl-0"
          >
            <svg
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="w-6 h-6 shrink-0"
            >
              <rect x="2" y="2" width="10" height="10" rx="3" fill="#0B0F17" />
              <rect x="16" y="2" width="10" height="10" rx="5" fill="#0066CC" />
              <rect x="2" y="16" width="10" height="10" rx="5" fill="#F5B700" />
              <rect x="16" y="16" width="10" height="10" rx="3" fill="#0B0F17" />
            </svg>
            <span>TAG ME</span>
          </Link>

          {/* Right Zone: Clean Typography Links + Primary Obsidian Pill Action */}
          <div className="hidden md:flex items-center justify-end gap-5 shrink-0">
            {rightLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors whitespace-nowrap shrink-0 ${
                  item.active
                    ? 'text-[#0066CC]'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {item.label}
              </Link>
            ))}

            <span aria-hidden="true" className="h-4 w-px bg-black/[0.09]" />

            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0B0F17] hover:bg-[#1D1D1F] text-white text-[11px] font-semibold uppercase tracking-[0.06em] transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5B700]" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0B0F17] hover:bg-[#0066CC] text-white text-[11px] font-semibold uppercase tracking-[0.06em] transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5B700]" aria-hidden="true" />
                <span>Sign In</span>
              </Link>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden justify-self-end min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Frosted-Glass Pill Drawer */}
        {mobileOpen && (
          <div className="md:hidden mt-2 rounded-3xl bg-white/95 backdrop-blur-2xl border border-black/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.12)] px-4 py-4 space-y-1.5 tag-animate-fade-scale">
            {[...leftNavItems, ...rightLinks].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`block py-2.5 px-4 rounded-full text-sm font-medium transition-colors ${
                  item.active
                    ? 'bg-[#ECEFF4] text-[#1D1D1F] font-semibold'
                    : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                }`}
              >
                {item.label}
              </Link>
            ))}

            <div className="pt-2.5 mt-2 border-t border-black/[0.06] flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 px-4 rounded-full text-sm font-semibold text-[#1D1D1F] bg-[#F5F5F7]"
                  >
                    Customer Dashboard
                  </Link>
                  {isProvider && (
                    <Link
                      to="/provider-dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="block py-2.5 px-4 rounded-full text-sm font-semibold text-[#1D1D1F] bg-[#F5F5F7]"
                    >
                      Provider Dashboard
                    </Link>
                  )}
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="block py-2.5 px-4 rounded-full text-sm font-semibold text-[#0F766E] bg-[#F5F5F7]"
                    >
                      Admin Console
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      void signOut().then(() => navigate('/'));
                    }}
                    className="w-full text-left py-2.5 px-4 rounded-full text-sm font-medium text-[#D9534F] hover:bg-[#FDF0EF] cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 px-4 rounded-full text-center text-sm font-semibold bg-[#0B0F17] text-white"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 px-4 rounded-full text-center text-sm font-semibold border border-black/[0.1] text-[#1D1D1F]"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
