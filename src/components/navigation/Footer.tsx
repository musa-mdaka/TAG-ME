import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="bg-white border-t border-[#E5EAF0] mt-20">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <Link to="/" className="font-display text-xl font-extrabold text-[#162D50]">
              TAG
            </Link>
            <p className="mt-2.5 text-sm text-[#5B6B82] leading-relaxed">
              Find services. Connect. Get things done. Universal service discovery for independent professionals and businesses across South Africa.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#172337]">Marketplace</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#5B6B82]">
              <li>
                <Link to="/explore" className="hover:text-[#162D50]">
                  Explore Services
                </Link>
              </li>
              <li>
                <Link to="/#categories" className="hover:text-[#162D50]">
                  Browse Categories
                </Link>
              </li>
              <li>
                <Link to="/become-provider" className="hover:text-[#162D50]">
                  Become a Provider
                </Link>
              </li>
              <li>
                <Link to="/#how-it-works" className="hover:text-[#162D50]">
                  How TAG Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#172337]">Trust &amp; Support</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#5B6B82]">
              <li>
                <Link to="/trust-safety" className="hover:text-[#162D50]">
                  Safety Information
                </Link>
              </li>
              <li>
                <Link to="/provider-guidelines" className="hover:text-[#162D50]">
                  Provider Guidelines
                </Link>
              </li>
              <li>
                <Link to="/help" className="hover:text-[#162D50]">
                  Help Centre &amp; Contact
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#172337]">Legal</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#5B6B82]">
              <li>
                <Link to="/privacy" className="hover:text-[#162D50]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#162D50]">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <span className="text-xs text-[#5B6B82]">
                  Initial Market: South Africa (ZAR · Africa/Johannesburg)
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E5EAF0] flex flex-wrap items-center justify-between gap-4 text-xs text-[#5B6B82]">
          <span>&copy; {new Date().getFullYear()} TAG Marketplace. All rights reserved.</span>
          <span>Find services. Connect. Get things done.</span>
        </div>
      </div>
    </footer>
  );
}
