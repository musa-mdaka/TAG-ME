import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="bg-gradient-to-b from-white/80 to-[#EDF2F9] border-t border-black/[0.06] mt-24">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 font-display text-xl font-extrabold tracking-[0.06em] text-[#1D1D1F]"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="w-5 h-5">
                <rect x="2" y="2" width="8" height="8" rx="2.5" fill="#0B0F17" />
                <rect x="14" y="2" width="8" height="8" rx="4" fill="#0066CC" />
                <rect x="2" y="14" width="8" height="8" rx="4" fill="#F5B700" />
                <rect x="14" y="14" width="8" height="8" rx="2.5" fill="#0B0F17" />
              </svg>
              <span>TAG ME</span>
            </Link>
            <p className="mt-3 text-sm text-[#6E6E73] leading-relaxed">
              Find services. Connect. Get things done. Universal service discovery for independent professionals and businesses across South Africa.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1D1D1F]">
              Marketplace
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#6E6E73]">
              <li>
                <Link to="/explore" className="hover:text-[#0066CC] transition-colors">
                  Explore Services
                </Link>
              </li>
              <li>
                <Link to="/#categories" className="hover:text-[#0066CC] transition-colors">
                  Browse Categories
                </Link>
              </li>
              <li>
                <Link to="/become-provider" className="hover:text-[#0066CC] transition-colors">
                  Become a Provider
                </Link>
              </li>
              <li>
                <Link to="/#how-it-works" className="hover:text-[#0066CC] transition-colors">
                  How TAG ME Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1D1D1F]">
              Trust &amp; Support
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#6E6E73]">
              <li>
                <Link to="/trust-safety" className="hover:text-[#0066CC] transition-colors">
                  Safety Information
                </Link>
              </li>
              <li>
                <Link to="/provider-guidelines" className="hover:text-[#0066CC] transition-colors">
                  Provider Guidelines
                </Link>
              </li>
              <li>
                <Link to="/help" className="hover:text-[#0066CC] transition-colors">
                  Help Centre &amp; Contact
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1D1D1F]">
              Legal
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#6E6E73]">
              <li>
                <Link to="/privacy" className="hover:text-[#0066CC] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#0066CC] transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <span className="inline-block text-xs text-[#6E6E73]">
                  Initial Market: South Africa (ZAR · Africa/Johannesburg)
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-4 text-xs text-[#6E6E73]">
          <span>&copy; {new Date().getFullYear()} TAG ME Marketplace. All rights reserved.</span>
          <span>Find services. Connect. Get things done.</span>
        </div>
      </div>
    </footer>
  );
}
