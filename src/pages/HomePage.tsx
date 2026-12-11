import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { POPULAR_SEARCHES } from '../data/marketplaceConstants';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { seedDefaultCategories } from '../services/marketplaceService';
import { CategoryIcon } from '../components/common/CategoryIcon';
import { GuidedPathFinder } from '../components/interactive/GuidedPathFinder';
import { SequentialMotionStory } from '../components/interactive/SequentialMotionStory';
import { ProviderCard } from '../components/providers/ProviderCard';
import { DeliveryType } from '../types/marketplace';

gsap.registerPlugin(ScrollTrigger);

const TICKER_CITIES = [
  'Johannesburg',
  'Cape Town',
  'Pretoria',
  'Durban',
  'Sandton',
  'Stellenbosch',
  'Gqeberha',
  'Bloemfontein',
];

const CATEGORY_TINTS = [
  'bg-[#EEF5FD] hover:bg-[#E2EEFC]',
  'bg-[#EDF7F3] hover:bg-[#DFEFE8]',
  'bg-[#FEF8E8] hover:bg-[#FCF0D2]',
  'bg-[#F1F2FA] hover:bg-[#E5E7F6]',
] as const;

const CATEGORY_ICON_ACCENTS = [
  'text-[#0066CC]',
  'text-[#0F766E]',
  'text-[#C9821E]',
  'text-[#1D1D1F]',
] as const;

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
  const [seedingCats, setSeedingCats] = useState(false);
  const [seedError, setSeedError] = useState('');
  const navigate = useNavigate();
  const pageRef = useRef<HTMLDivElement | null>(null);

  useDocumentMeta({
    title: `${settings.platformName} — ${settings.tagline}`,
    description:
      'Discover trusted independent professionals, freelancers, and businesses across South Africa and beyond. Compare profiles, request quotes, and book directly on TAG ME.',
    canonicalPath: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: settings.platformName || 'TAG ME',
      description: settings.tagline || 'Find services. Connect. Get things done.',
      url: typeof window !== 'undefined' ? window.location.origin : 'https://tagmarketplace.co.za',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${typeof window !== 'undefined' ? window.location.origin : 'https://tagmarketplace.co.za'}/search?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  });

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      gsap.from('[data-hero-reveal]', {
        y: 22,
        opacity: 0,
        duration: 0.78,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.utils.toArray<HTMLElement>('[data-scroll-section]').forEach((section) => {
        gsap.from(section, {
          y: 28,
          opacity: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: section,
            start: 'top 86%',
            once: true,
          },
        });
      });
    }, root);

    return () => ctx.revert();
  }, [loading]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (queryText.trim()) params.set('q', queryText.trim());
    if (locationText.trim()) params.set('location', locationText.trim());
    if (deliveryType) params.set('delivery', deliveryType);
    navigate(`/search?${params.toString()}`);
  };

  const featuredList = providers.slice(0, 6);

  const marqueeItems = useMemo(() => {
    const dynamicCats = categories.slice(0, 8).map((cat) => ({
      label: cat.name,
      to: `/services/${cat.slug}`,
    }));
    const fallbackTerms = POPULAR_SEARCHES.map((term) => ({
      label: term,
      to: `/search?q=${encodeURIComponent(term)}`,
    }));
    const cityLinks = TICKER_CITIES.map((city) => ({
      label: city,
      to: `/search?location=${encodeURIComponent(city)}`,
    }));
    const base =
      dynamicCats.length > 0 ? [...dynamicCats, ...cityLinks] : [...fallbackTerms, ...cityLinks];
    return [...base, ...base];
  }, [categories]);

  return (
    <div ref={pageRef} className="overflow-x-clip">
      {/* Veltrix Editorial Hero with Generous Whitespace & Refined Kerning/Leading */}
      <section className="relative pt-10 pb-14 sm:pt-16 sm:pb-20">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 text-center">
          <div
            data-hero-reveal
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/90 border border-black/[0.07] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E6E73] shadow-xs"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#0066CC]" aria-hidden="true" />
            <span>Universal Service Discovery · South Africa</span>
          </div>

          <h1
            data-hero-reveal
            className="mt-6 font-display text-[clamp(2.5rem,5.2vw,4.5rem)] tracking-[-0.038em] leading-[1.02] text-balance max-w-4xl mx-auto"
          >
            <span className="block font-semibold text-[#1D1D1F]">
              Every skill you need.
            </span>
            <span className="block font-light text-[#6E6E73] mt-1">
              One effortless connection.
            </span>
          </h1>

          <p
            data-hero-reveal
            className="mt-6 text-base sm:text-lg text-[#6E6E73] max-w-xl mx-auto leading-[1.65]"
          >
            Discover independent trades, specialists, and local studios. Compare verified profiles, explore quotes, and book directly.
          </p>

          {/* Concise Unified Floating Pill Search Dock */}
          <form
            data-hero-reveal
            onSubmit={handleSearch}
            className="mt-9 max-w-3xl mx-auto rounded-full bg-white/95 border border-black/[0.08] p-2 shadow-[0_18px_48px_rgba(11,15,23,0.07)]"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center">
              <div className="sm:col-span-5 relative">
                <label htmlFor="hero-query" className="sr-only">
                  What service are you looking for?
                </label>
                <Search className="w-4 h-4 text-[#6E6E73] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="hero-query"
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Plumber, designer, tutor..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-transparent text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:bg-[#F4F6FA] transition-colors"
                />
              </div>

              <div className="sm:col-span-3 relative sm:border-l sm:border-black/[0.07]">
                <label htmlFor="hero-location" className="sr-only">
                  Where do you need it?
                </label>
                <MapPin className="w-4 h-4 text-[#6E6E73] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="hero-location"
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder="City or suburb"
                  className="w-full pl-10 pr-3 py-2.5 rounded-full bg-transparent text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:bg-[#F4F6FA] transition-colors"
                />
              </div>

              <div className="sm:col-span-2 sm:border-l sm:border-black/[0.07]">
                <label htmlFor="hero-delivery" className="sr-only">
                  Delivery mode
                </label>
                <select
                  id="hero-delivery"
                  value={deliveryType}
                  onChange={(e) => setDeliveryType(e.target.value as '' | DeliveryType)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-full bg-transparent text-xs font-medium text-[#1D1D1F] focus:outline-none cursor-pointer"
                >
                  <option value="">Any mode</option>
                  <option value="mobile">Mobile</option>
                  <option value="physical">On-site</option>
                  <option value="remote">Remote</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full min-h-[42px] px-4 py-2.5 rounded-full bg-[#0B0F17] hover:bg-[#0066CC] text-white text-xs font-semibold uppercase tracking-[0.06em] transition-all duration-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F5B700]" aria-hidden="true" />
                  <span>Search</span>
                </button>
              </div>
            </div>
          </form>

          {/* Clean Dual Pill Actions + Quick Chips */}
          <div
            data-hero-reveal
            className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-[#6E6E73]"
          >
            {POPULAR_SEARCHES.slice(0, 4).map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => navigate(`/search?q=${encodeURIComponent(term)}`)}
                className="px-3.5 py-1.5 rounded-full bg-white/80 hover:bg-white border border-black/[0.07] hover:text-[#0066CC] transition-all cursor-pointer"
              >
                {term}
              </button>
            ))}
            <Link
              to="/become-provider"
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#EEF5FD] text-[#0066CC] font-semibold hover:bg-[#0066CC] hover:text-white transition-all"
            >
              <span>List your services</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Sunlit Veltrix Interactive Branching Window */}
          <div data-hero-reveal className="mt-12 text-left">
            <GuidedPathFinder
              categories={categories}
              providers={providers}
              services={services}
            />
          </div>
        </div>
      </section>

      {/* Flowing Atmospheric Pill Marquee */}
      <section aria-label="Popular specialties and cities" className="py-4 bg-white/75 border-y border-black/[0.05] backdrop-blur-md">
        <div className="tag-marquee max-w-[1400px] mx-auto">
          <div className="tag-marquee-track">
            {marqueeItems.map((item, idx) => (
              <Link
                key={`${item.label}-${idx}`}
                to={item.to}
                className="px-4 py-1.5 rounded-full bg-[#F4F6FA] hover:bg-[#0B0F17] hover:text-white border border-black/[0.06] text-xs font-medium text-[#1D1D1F] transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Open Colorful Category Showcase (Minimal Containers, High Whitespace) */}
      <section
        id="categories"
        data-scroll-section
        className="max-w-[1160px] mx-auto px-4 sm:px-6 py-20 sm:py-24"
      >
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0066CC]">
              Explore Specialties
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#1D1D1F] tracking-[-0.03em]">
              Browse service categories.
            </h2>
          </div>
          <Link
            to="/explore"
            className="px-5 py-2.5 rounded-full bg-white border border-black/[0.08] hover:border-[#0066CC]/40 text-xs font-semibold uppercase tracking-[0.06em] text-[#1D1D1F] hover:text-[#0066CC] whitespace-nowrap transition-all"
          >
            All Categories &rarr;
          </Link>
        </div>

        {error && (
          <div className="mt-6 rounded-2xl bg-[#FDF0EF] border border-[#D9534F]/25 px-4 py-3 text-sm text-[#D9534F]">
            Firestore Error: {error}
          </div>
        )}

        {loading && categories.length === 0 ? (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-36 rounded-3xl bg-white/80 animate-pulse"
              />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="mt-10 rounded-3xl bg-white/90 p-10 text-center">
            <p className="font-display text-lg font-semibold text-[#1D1D1F]">
              No categories published in Cloud Firestore yet
            </p>
            <p className="mt-1 text-sm text-[#6E6E73]">
              Service categories load dynamically from your Firestore database.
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
                className="mt-4 px-5 py-2.5 rounded-full bg-[#0B0F17] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {seedingCats ? 'Publishing...' : 'Publish 12 Categories to Cloud Firestore'}
              </button>
            )}
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat, idx) => (
              <Link
                key={cat.categoryId}
                to={`/services/${cat.slug}`}
                data-cursor-label="Browse"
                className={`group rounded-3xl p-6 transition-all duration-300 hover:-translate-y-1 ${
                  CATEGORY_TINTS[idx % CATEGORY_TINTS.length]
                }`}
              >
                <div className="flex items-center justify-between">
                  <CategoryIcon
                    name={cat.icon}
                    className={`w-6 h-6 transition-transform duration-300 group-hover:scale-110 ${
                      CATEGORY_ICON_ACCENTS[idx % CATEGORY_ICON_ACCENTS.length]
                    }`}
                  />
                  <ArrowUpRight className="w-4 h-4 text-[#6E6E73] opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <h3 className="mt-6 font-display text-lg font-semibold text-[#1D1D1F] tracking-[-0.02em]">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-xs text-[#6E6E73] line-clamp-2 leading-relaxed">
                  {cat.description}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Interactive Sequential Motion & How TAG ME Works */}
      <section
        id="how-it-works"
        data-scroll-section
        className="max-w-[1160px] mx-auto px-4 sm:px-6 pb-20 sm:pb-24 space-y-12"
      >
        <SequentialMotionStory />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-4 px-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F766E]">
              For Service Seekers
            </p>
            <h3 className="mt-2 font-display text-2xl font-semibold text-[#1D1D1F] tracking-[-0.025em]">
              Search, compare, book.
            </h3>
            <p className="mt-2 text-sm text-[#6E6E73] leading-relaxed max-w-md">
              Filter by suburb, city, or remote mode, review real quotes side-by-side, and schedule directly without middlemen.
            </p>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0066CC]">
              For Independent Pros &amp; Businesses
            </p>
            <h3 className="mt-2 font-display text-2xl font-semibold text-[#1D1D1F] tracking-[-0.025em]">
              List once, grow effortlessly.
            </h3>
            <p className="mt-2 text-sm text-[#6E6E73] leading-relaxed max-w-md">
              Showcase packages, transparent pricing models, and portfolio proof while managing every booking from one calm workspace.
            </p>
          </div>
        </div>
      </section>

      {/* Live Providers Band with Soft Glacier Color Surface */}
      <section
        data-scroll-section
        className="bg-gradient-to-b from-[#EAF1FA] to-[#F4F6FA] border-y border-black/[0.05] py-20 sm:py-24"
      >
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0066CC]">
                Active Directory
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#1D1D1F] tracking-[-0.03em]">
                Discover providers on TAG ME.
              </h2>
              <p className="mt-2 text-xs font-mono tabular-nums text-[#6E6E73]">
                {providerCount} published providers · {serviceCount} active service packages
              </p>
            </div>
            <Link
              to="/explore"
              className="px-5 py-2.5 rounded-full bg-[#0B0F17] hover:bg-[#0066CC] text-white text-xs font-semibold uppercase tracking-[0.06em] whitespace-nowrap transition-colors"
            >
              Search directory &rarr;
            </Link>
          </div>

          {loading ? (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-80 rounded-3xl bg-white/80 animate-pulse"
                />
              ))}
            </div>
          ) : featuredList.length === 0 ? (
            <div className="mt-10 rounded-3xl bg-white/90 p-10 text-center">
              <p className="font-display text-lg font-semibold text-[#1D1D1F]">
                No published provider profiles yet
              </p>
              <p className="mt-1 text-sm text-[#6E6E73]">
                Be the first business or independent professional to publish a listing on TAG ME.
              </p>
              <Link
                to="/become-provider"
                className="mt-5 inline-block px-6 py-2.5 rounded-full bg-[#0066CC] hover:bg-[#0052A3] text-white text-sm font-semibold transition-colors"
              >
                List your services
              </Link>
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredList.map((prov) => (
                <div key={prov.providerId} data-cursor-label="View">
                  <ProviderCard
                    provider={prov}
                    services={services.filter((s) => s.providerId === prov.providerId)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Final Obsidian Conversion + Open Trust Editorial */}
      <section
        data-scroll-section
        className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center"
      >
        <div className="lg:col-span-7 veltrix-dark-card relative overflow-hidden p-8 sm:p-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-[#0066CC]/30 blur-3xl tag-animate-orb"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#F5B700]/20 blur-3xl tag-animate-orb"
          />

          <div className="relative max-w-lg">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#93C5FD]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B700]" aria-hidden="true" />
              <span>For Professionals &amp; Studios</span>
            </span>
            <h2 className="mt-5 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-[1.08] text-balance">
              Your skills deserve to be discovered.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              Publish your portfolio, accept quote enquiries, and manage bookings in one clear workspace built for South African professionals.
            </p>
            <div className="mt-8">
              <Link
                to="/become-provider"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0066CC] hover:bg-[#0052A3] text-white text-xs font-semibold uppercase tracking-[0.06em] transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shadow-lg"
              >
                <span>Become a provider</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 px-2 sm:px-4 space-y-5">
          <div className="inline-flex items-center gap-2.5 text-[#1D1D1F]">
            <ShieldCheck className="w-5 h-5 text-[#21865A]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold tracking-[-0.025em]">
              Trust &amp; Transparency
            </h2>
          </div>
          <p className="text-sm text-[#6E6E73] leading-relaxed">
            Verification badges are only awarded after administrator credential review so every listing stays honest.
          </p>
          <ul className="space-y-3 text-sm text-[#1D1D1F]">
            <li className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#21865A] mt-1 shrink-0" />
              <span>Reviewed provider identity and credential checks</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#21865A] mt-1 shrink-0" />
              <span>Verified reviews linked to completed bookings</span>
            </li>
            <li className="flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-[#0066CC] mt-1 shrink-0" />
              <span>Built-in moderation and reporting controls</span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
