import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export function Navbar() {
  const { user, isAdmin, isProvider, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const dashboardPath = isAdmin
    ? '/admin'
    : isProvider
      ? '/provider-dashboard'
      : '/dashboard';

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-xs border-b border-[#E5EAF0]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-2xl font-extrabold tracking-tight text-[#162D50] whitespace-nowrap shrink-0"
        >
          TAG
        </Link>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5B6B82]"
        >
          <Link
            to="/explore"
            className="hover:text-[#162D50] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
          >
            Explore Services
          </Link>
          <Link
            to="/#categories"
            className="hover:text-[#162D50] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
          >
            Categories
          </Link>
          <Link
            to="/#how-it-works"
            className="hover:text-[#162D50] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </Link>
          <Link
            to="/become-provider"
            className="hover:text-[#162D50] underline-offset-4 hover:underline transition-colors whitespace-nowrap shrink-0"
          >
            List Services
          </Link>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="hidden md:flex items-center shrink-0">
          {user ? (
            <Link
              to={dashboardPath}
              className="px-4 py-2 rounded-lg bg-[#162D50] hover:bg-[#243F61] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg bg-[#162D50] hover:bg-[#243F61] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#162D50] hover:bg-[#F7F9FC] transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5EAF0] bg-white px-4 py-4 space-y-2">
          <Link
            to="/explore"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#172337] hover:bg-[#F7F9FC]"
          >
            Explore Services
          </Link>
          <Link
            to="/#categories"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#172337] hover:bg-[#F7F9FC]"
          >
            Categories
          </Link>
          <Link
            to="/#how-it-works"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#172337] hover:bg-[#F7F9FC]"
          >
            How It Works
          </Link>
          <Link
            to="/become-provider"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#172337] hover:bg-[#F7F9FC]"
          >
            List Services
          </Link>
          <div className="pt-2 border-t border-[#E5EAF0] flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2.5 px-3 rounded-lg text-sm font-semibold text-[#162D50] bg-[#F7F9FC]"
                >
                  Customer Dashboard
                </Link>
                {isProvider && (
                  <Link
                    to="/provider-dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 px-3 rounded-lg text-sm font-semibold text-[#162D50] bg-[#F7F9FC]"
                  >
                    Provider Dashboard
                  </Link>
                )}
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="block py-2.5 px-3 rounded-lg text-sm font-semibold text-[#0F766E] bg-[#F7F9FC]"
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
                  className="w-full text-left py-2.5 px-3 rounded-lg text-sm font-medium text-[#D9534F] hover:bg-[#F7F9FC]"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2.5 px-3 rounded-lg text-center text-sm font-semibold bg-[#162D50] text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="block py-2.5 px-3 rounded-lg text-center text-sm font-semibold border border-[#E5EAF0] text-[#162D50]"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
