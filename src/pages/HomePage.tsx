import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, MapPin, Search, ShieldCheck } from 'lucide-react';
import { POPULAR_SEARCHES } from '../data/marketplaceConstants';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { seedDefaultCategories, slugify } from '../services/marketplaceService';
import { CategoryIcon } from '../components/common/CategoryIcon';
import { ProviderCard } from '../components/providers/ProviderCard';
import { DeliveryType } from '../types/marketplace';

export function HomePage() {
  const { isAdmin } = useAuth();
  const {
    categories,
    providers,
    services,
    providerCount,
    serviceCount,
    settings,
    loading,
    error,
    refreshMarketplace,
  } = useMarketplace();
  const [queryText, setQueryText] = useState('');
  const [locationText, setLocationText] = useState('');
  const [deliveryType, setDeliveryType] = useState<'' | DeliveryType>('');
  const [heroImgError, setHeroImgError] = useState(false);
  const [seedingCats, setSeedingCats] = useState(false);
  const [seedError, setSeedError] = useState('');
  const navigate = useNavigate();

  useDocumentMeta({
    title: `${settings.platformName} — ${settings.tagline}`,
    description:
      'Discover trusted independent professionals, freelancers, and businesses across South Africa and beyond. Compare profiles, request quotes, and book directly on TAG.',
    canonicalPath: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: settings.platformName || 'TAG',
      description: settings.tagline || 'Find services. Connect. Get things done.',
      url: typeof window !== 'undefined' ? window.location.origin : 'https://tagmarketplace.co.za',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${typeof window !== 'undefined' ? window.location.origin : 'https://tagmarketplace.co.za'}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (queryText.trim()) params.set('q', queryText.trim());
    if (locationText.trim()) params.set('location', locationText.trim());
    if (deliveryType) params.set('delivery', deliveryType);
    navigate(`/search?${params.toString()}`);
  };

  const featuredList = providers.slice(0, 6);

  return (
    <div className="bg-[#F7F9FC]">
      {/* Hero Section */}
      <section className="bg-white border-b border-[#E5EAF0]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
              TAG Marketplace · South Africa
            </p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold text-[#162D50] tracking-tight leading-[1.12] text-balance">
              Whatever you need. Whoever you need. Find them here.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#5B6B82] leading-relaxed max-w-2xl">
              Discover trusted independent professionals, freelancers and businesses offering the services you need. Connect directly and get things done.
            </p>

            {/* Search Interface */}
            <form
              onSubmit={handleSearch}
              className="mt-7 rounded-xl bg-[#F7F9FC] border border-[#E5EAF0] p-3 sm:p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5 relative">
                  <label htmlFor="hero-query" className="sr-only">
                    What service are you looking for?
                  </label>
                  <Search className="w-4 h-4 text-[#5B6B82] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="hero-query"
                    type="text"
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="What service do you need?"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-lg bg-white border border-[#E5EAF0] text-sm text-[#172337] placeholder:text-[#718096] focus:outline-none focus:border-[#17A89B]"
                  />
                </div>

                <div className="sm:col-span-3 relative">
                  <label htmlFor="hero-location" className="sr-only">
                    Where do you need it?
                  </label>
                  <MapPin className="w-4 h-4 text-[#5B6B82] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="hero-location"
                    type="text"
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    placeholder="City or suburb"
                    className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-white border border-[#E5EAF0] text-sm text-[#172337] placeholder:text-[#718096] focus:outline-none focus:border-[#17A89B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="hero-delivery" className="sr-only">
                    Delivery mode
                  </label>
                  <select
                    id="hero-delivery"
                    value={deliveryType}
                    onChange={(e) => setDeliveryType(e.target.value as '' | DeliveryType)}
                    className="w-full h-full min-h-[42px] px-2.5 py-2.5 rounded-lg bg-white border border-[#E5EAF0] text-xs font-medium text-[#172337] focus:outline-none focus:border-[#17A89B]"
                  >
                    <option value="">Any delivery</option>
                    <option value="mobile">Mobile</option>
                    <option value="physical">On-site</option>
                    <option value="remote">Remote</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full h-full min-h-[42px] px-4 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Search
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5B6B82]">
                  <span className="font-semibold text-[#172337]">Popular:</span>
                  {POPULAR_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => navigate(`/search?q=${encodeURIComponent(term)}`)}
                      className="hover:text-[#162D50] hover:underline underline-offset-2 transition-colors cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
                <Link
                  to="/become-provider"
                  className="text-xs font-semibold text-[#162D50] hover:text-[#0F766E] whitespace-nowrap"
                >
                  List your services &rarr;
                </Link>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5">
            <div className="h-full min-h-[300px] rounded-xl overflow-hidden border border-[#E5EAF0] bg-[#162D50] relative">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/tag_marketplace_hero_1796934045841.jpg"
                  alt="Service professional reviewing plans with a customer in a daylight studio"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-white">
                  <span className="font-display text-2xl font-bold">
                    TAG — Find services. Connect. Get things done.
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#162D50]/85 via-[#162D50]/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-0 inset-x-0 p-6 text-white">
                <p className="text-xs font-medium text-white/80">
                  Any Trade · Any Profession · Local &amp; Remote
                </p>
                <p className="mt-1 font-display text-lg font-bold">
                  Compare profiles, request quotations, and schedule directly.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Category Discovery */}
      <section id="categories" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#162D50]">
              Browse Service Categories
            </h2>
            <p className="mt-1.5 text-sm text-[#5B6B82]">
              Explore professionals across trades, creative work, personal care, education, and business support.
            </p>
          </div>
          <Link
            to="/explore"
            className="text-sm font-semibold text-[#162D50] hover:text-[#0F766E] whitespace-nowrap"
          >
            View all services &rarr;
          </Link>
        </div>

        {error && (
          <div className="mt-6 rounded-xl bg-[#FDF0EF] border border-[#D9534F]/25 px-4 py-3 text-sm text-[#D9534F]">
            Firestore Error: {error}
          </div>
        )}

        {loading && categories.length === 0 ? (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-44 rounded-xl bg-white border border-[#E5EAF0] animate-pulse" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="mt-8 rounded-xl bg-white border border-[#E5EAF0] p-8 text-center">
            <p className="font-display text-base font-bold text-[#172337]">
              No categories published in Cloud Firestore yet
            </p>
            <p className="mt-1 text-sm text-[#5B6B82]">
              Service categories are loaded dynamically from your Firestore database.
            </p>
            {seedError && (
              <p role="alert" className="mt-3 text-xs text-[#D9534F]">
                {seedError}
              </p>
            )}
            {isAdmin && (
              <button
                type="button"
                disabled={seedingCats}
                onClick={async () => {
                  setSeedingCats(true);
                  setSeedError('');
                  try {
                    await seedDefaultCategories();
                    await refreshMarketplace();
                  } catch (err) {
                    setSeedError(
                      err instanceof Error ? err.message : 'Unable to publish categories.'
                    );
                  } finally {
                    setSeedingCats(false);
                  }
                }}
                className="mt-4 px-5 py-2.5 rounded-lg bg-[#162D50] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {seedingCats ? 'Publishing...' : 'Publish 12 Categories to Cloud Firestore'}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.categoryId}
                className="group rounded-xl bg-white border border-[#E5EAF0] hover:border-[#0F766E] p-5 transition-colors flex flex-col justify-between"
              >
                <Link to={`/services/${cat.slug}`} className="block">
                  <div className="w-10 h-10 rounded-lg bg-[#F7F9FC] border border-[#E5EAF0] text-[#162D50] group-hover:text-[#0F766E] flex items-center justify-center transition-colors">
                    <CategoryIcon name={cat.icon} className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-[#172337] group-hover:text-[#162D50]">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#5B6B82] line-clamp-2 leading-relaxed">
                    {cat.description}
                  </p>
                </Link>

                {cat.subcategories.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-[#E5EAF0] flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[#5B6B82]">
                    {cat.subcategories.slice(0, 3).map((sub, idx) => (
                      <span key={sub} className="inline-flex items-center gap-1.5">
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <Link
                          to={`/services/${cat.slug}/${slugify(sub)}`}
                          className="hover:text-[#0F766E] hover:underline truncate max-w-[135px]"
                        >
                          {sub}
                        </Link>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Featured & Marketplace Providers */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5EAF0] pb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#162D50]">
              Discover Providers on TAG
            </h2>
            <p className="mt-1 text-sm text-[#5B6B82] font-mono tabular-nums">
              {providerCount} published providers · {serviceCount} active service packages in Cloud Firestore
            </p>
          </div>
          <Link
            to="/explore"
            className="text-sm font-semibold text-[#162D50] hover:text-[#0F766E] whitespace-nowrap"
          >
            Search directory &rarr;
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 rounded-xl bg-white border border-[#E5EAF0] animate-pulse"
              />
            ))}
          </div>
        ) : featuredList.length === 0 ? (
          <div className="mt-8 rounded-xl bg-white border border-[#E5EAF0] p-10 text-center">
            <p className="font-display text-lg font-bold text-[#172337]">
              No published provider profiles yet
            </p>
            <p className="mt-1 text-sm text-[#5B6B82]">
              Be the first business or independent professional to publish a listing on TAG.
            </p>
            <Link
              to="/become-provider"
              className="mt-4 inline-block px-5 py-2.5 rounded-lg bg-[#162D50] text-white text-sm font-semibold"
            >
              List your services
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredList.map((prov) => (
              <ProviderCard
                key={prov.providerId}
                provider={prov}
                services={services.filter((s) => s.providerId === prov.providerId)}
              />
            ))}
          </div>
        )}
      </section>

      {/* How TAG Works */}
      <section id="how-it-works" className="bg-white border-y border-[#E5EAF0]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#162D50]">
              How TAG Works
            </h2>
            <p className="mt-2 text-sm text-[#5B6B82]">
              Built for fast discovery by customers and transparent business growth for providers.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="rounded-xl bg-[#F7F9FC] border border-[#E5EAF0] p-7">
              <h3 className="font-display text-lg font-bold text-[#162D50]">
                For Service Seekers
              </h3>
              <ol className="mt-5 space-y-4">
                <li className="flex gap-4">
                  <span className="font-mono tabular-nums text-sm font-bold text-[#0F766E]">
                    01.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#172337]">
                      Search for the service
                    </p>
                    <p className="text-sm text-[#5B6B82]">
                      Filter by category, suburb, city, delivery mode, or indicative pricing.
                    </p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <span className="font-mono tabular-nums text-sm font-bold text-[#0F766E]">
                    02.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#172337]">
                      Compare available providers
                    </p>
                    <p className="text-sm text-[#5B6B82]">
                      Review service listings, coverage areas, verification status, and genuine customer feedback.
                    </p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <span className="font-mono tabular-nums text-sm font-bold text-[#0F766E]">
                    03.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#172337]">
                      Contact, request a quote or book
                    </p>
                    <p className="text-sm text-[#5B6B82]">
                      Send an enquiry, compare formal quotations, or request a confirmed appointment slot.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            <div className="rounded-xl bg-[#F7F9FC] border border-[#E5EAF0] p-7">
              <h3 className="font-display text-lg font-bold text-[#162D50]">
                For Service Providers
              </h3>
              <ol className="mt-5 space-y-4">
                <li className="flex gap-4">
                  <span className="font-mono tabular-nums text-sm font-bold text-[#162D50]">
                    01.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#172337]">
                      Register your account
                    </p>
                    <p className="text-sm text-[#5B6B82]">
                      Sign up as an independent professional, freelancer, small business, or company.
                    </p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <span className="font-mono tabular-nums text-sm font-bold text-[#162D50]">
                    02.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#172337]">
                      Create your service profile
                    </p>
                    <p className="text-sm text-[#5B6B82]">
                      Publish multiple services, pricing models, portfolio work, and operating hours.
                    </p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <span className="font-mono tabular-nums text-sm font-bold text-[#162D50]">
                    03.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#172337]">
                      Get discovered and receive enquiries
                    </p>
                    <p className="text-sm text-[#5B6B82]">
                      Respond to quotes, confirm bookings without double-booking, and build real reviews.
                    </p>
                  </div>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Provider Acquisition & Trust and Safety */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-16 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 rounded-xl bg-[#162D50] text-white p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-[#5EEAD4]">
              For Professionals &amp; Businesses
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-balance">
              Your skills deserve to be discovered.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-200 leading-relaxed">
              Whether you&apos;re an independent professional, freelancer, small business or established company, TAG gives you a place to showcase your services and reach potential customers.
            </p>
          </div>
          <div className="mt-8">
            <Link
              to="/become-provider"
              className="inline-block px-6 py-3 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Become a provider
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl bg-white border border-[#E5EAF0] p-8">
          <div className="flex items-center gap-2 text-[#162D50]">
            <ShieldCheck className="w-5 h-5 text-[#17A89B]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold">Trust &amp; Transparency</h2>
          </div>
          <p className="mt-2 text-sm text-[#5B6B82] leading-relaxed">
            Verification badges are only awarded after administrator review. Unverified listings remain clearly distinguished so you can evaluate providers honestly.
          </p>
          <ul className="mt-5 space-y-3 text-sm text-[#172337]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#21865A] mt-0.5 shrink-0" />
              <span>Optional provider identity &amp; credential review workflow</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#21865A] mt-0.5 shrink-0" />
              <span>Genuine reviews tied directly to completed platform bookings</span>
            </li>
            <li className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#162D50] mt-0.5 shrink-0" />
              <span>Built-in reporting and moderation for listings, reviews, and messages</span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
