import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Compass, ShieldCheck, Sparkles } from 'lucide-react';
import { DEMO_IMAGES } from '../../data/demoCatalog';
import { Category, DeliveryType, ProviderProfile, ServiceListing } from '../../types/marketplace';
import { formatServicePrice } from '../../utils/formatters';

interface GuidedPathFinderProps {
  categories: Category[];
  providers: ProviderProfile[];
  services: ServiceListing[];
}

type BranchIntent = 'find' | 'offer';
type OfferStage = 'solo' | 'business' | 'team';

const CITIES = ['Johannesburg', 'Cape Town', 'Pretoria', 'Durban'] as const;

export function GuidedPathFinder({
  categories,
  providers,
  services,
}: GuidedPathFinderProps) {
  const [intent, setIntent] = useState<BranchIntent>('find');
  const [delivery, setDelivery] = useState<'' | DeliveryType>('physical');
  const [selectedCity, setSelectedCity] = useState<string>('Johannesburg');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [offerStage, setOfferStage] = useState<OfferStage>('solo');
  const [bgFailed, setBgFailed] = useState(false);

  const categoryChoices = useMemo(() => categories.slice(0, 5), [categories]);

  const activeCategoryName = useMemo(() => {
    if (selectedCategory) return selectedCategory;
    return categoryChoices[0]?.name || 'Home & Maintenance';
  }, [selectedCategory, categoryChoices]);

  const matchingProviders = useMemo(() => {
    return providers.filter((p) => {
      const catMatch =
        !selectedCategory ||
        p.primaryCategory.toLowerCase() === selectedCategory.toLowerCase() ||
        p.categories?.some((c) => c.toLowerCase() === selectedCategory.toLowerCase());
      const delMatch =
        !delivery || (p.serviceDeliveryTypes || []).includes(delivery);
      const cityMatch =
        !selectedCity ||
        p.city.toLowerCase().includes(selectedCity.toLowerCase()) ||
        p.serviceAreas?.some((a) => a.toLowerCase().includes(selectedCity.toLowerCase()));
      return catMatch && (delMatch || cityMatch);
    });
  }, [providers, selectedCategory, delivery, selectedCity]);

  const spotlightProvider = matchingProviders[0] || providers[0];
  const spotlightService = spotlightProvider
    ? services.find((s) => s.providerId === spotlightProvider.providerId)
    : undefined;

  const findTargetUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedCategory) params.set('category', selectedCategory);
    if (selectedCity) params.set('location', selectedCity);
    if (delivery) params.set('delivery', delivery);
    return `/search?${params.toString()}`;
  }, [selectedCategory, selectedCity, delivery]);

  const categoryCount = useMemo(
    () =>
      providers.filter(
        (p) =>
          p.primaryCategory.toLowerCase() === activeCategoryName.toLowerCase() ||
          p.categories?.some((c) => c.toLowerCase() === activeCategoryName.toLowerCase())
      ).length,
    [providers, activeCategoryName]
  );

  return (
    <div
      data-cursor-label="Explore"
      className="veltrix-sky-window relative overflow-hidden p-4 sm:p-8 lg:p-10"
    >
      {/* Sunlit Photography & Botanical Color Atmosphere */}
      {!bgFailed && (
        <img
          src={DEMO_IMAGES.hero}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-30 mix-blend-overlay pointer-events-none select-none"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-12 w-72 h-72 rounded-full bg-[#F5B700]/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-8 w-80 h-80 rounded-full bg-[#38BDF8]/30 blur-3xl"
      />

      {/* Frosted Single-Surface Veltrix Workspace Frame */}
      <div className="relative veltrix-glass-panel p-5 sm:p-8">
        {/* Top Bar Inside Frame */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-black/[0.07]">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F5B700]" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1D1D1F]/70">
              Interactive Path · Live Directory
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Choose your journey on TAG ME"
            className="inline-flex items-center p-1 rounded-full bg-[#ECEFF4] border border-black/[0.06]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={intent === 'find'}
              onClick={() => setIntent('find')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                intent === 'find'
                  ? 'bg-[#0B0F17] text-white shadow-sm'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              Find a Service
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={intent === 'offer'}
              onClick={() => setIntent('offer')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                intent === 'offer'
                  ? 'bg-[#0B0F17] text-white shadow-sm'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              Offer Services
            </button>
          </div>
        </div>

        {/* Dynamic Branch Body */}
        {intent === 'find' ? (
          <div className="pt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1D1D1F] tracking-[-0.02em]">
                  Tell us how you&apos;d like to connect
                </h2>
                <p className="mt-1 text-sm text-[#6E6E73]">
                  Pick a delivery mode, city, and specialty to preview matching professionals right away.
                </p>
              </div>

              {/* Delivery Mode Choice */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6E6E73]">
                  01 · Delivery Mode
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { value: 'physical', label: 'On-site Pro' },
                      { value: 'mobile', label: 'Comes to Me' },
                      { value: 'remote', label: 'Remote Online' },
                      { value: '', label: 'Any Mode' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setDelivery(opt.value)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        delivery === opt.value
                          ? 'bg-[#0066CC] text-white shadow-sm'
                          : 'bg-[#F4F6FA] text-[#1D1D1F] hover:bg-[#E7ECF4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* City Choice */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6E6E73]">
                  02 · City Hub
                </p>
                <div className="flex flex-wrap gap-2">
                  {CITIES.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setSelectedCity(city)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                        selectedCity === city
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-white border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Branch */}
              {categoryChoices.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6E6E73]">
                    03 · Category Focus
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                        selectedCategory === ''
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-white border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      All Specialties
                    </button>
                    {categoryChoices.map((cat) => (
                      <button
                        key={cat.categoryId}
                        type="button"
                        onClick={() => setSelectedCategory(cat.name)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                          selectedCategory === cat.name
                            ? 'bg-[#0F766E] text-white'
                            : 'bg-white border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Clean Live Outcome Panel (No nested clutter) */}
            <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#F8FAFD] to-[#EDF4FC] border border-black/[0.07] p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0066CC] inline-flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    Live Match Summary
                  </span>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#21865A]">
                    {matchingProviders.length > 0
                      ? `${matchingProviders.length} ready`
                      : `${providers.length} in directory`}
                  </span>
                </div>

                {/* Veltrix-style clean waveform accent */}
                <svg
                  viewBox="0 0 280 56"
                  fill="none"
                  aria-hidden="true"
                  className="w-full h-14 mt-4"
                >
                  <defs>
                    <linearGradient id="veltrixArea" x1="0" y1="0" x2="0" y2="56">
                      <stop offset="0%" stopColor="#F5B700" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#F5B700" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 44 C 45 40, 70 30, 115 33 C 155 36, 185 18, 225 14 C 248 12, 265 16, 280 10 L 280 56 L 0 56 Z"
                    fill="url(#veltrixArea)"
                  />
                  <path
                    d="M0 44 C 45 40, 70 30, 115 33 C 155 36, 185 18, 225 14 C 248 12, 265 16, 280 10"
                    stroke="#0B0F17"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle cx="225" cy="14" r="4" fill="#F5B700" stroke="#0B0F17" strokeWidth="1.5" />
                </svg>

                {spotlightProvider ? (
                  <div className="mt-3 pt-3 border-t border-black/[0.06]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73]">
                      Featured Match · {spotlightProvider.city}
                    </p>
                    <p className="mt-1 font-display text-lg font-bold text-[#1D1D1F]">
                      {spotlightProvider.displayName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6E6E73] line-clamp-2">
                      {spotlightProvider.headline || spotlightProvider.primaryCategory}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="font-mono tabular-nums font-semibold text-[#1D1D1F]">
                        {spotlightService
                          ? formatServicePrice(spotlightService)
                          : 'Custom quotation'}
                      </span>
                      {spotlightProvider.verificationStatus === 'verified' && (
                        <span className="inline-flex items-center gap-1 text-[#21865A] font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Verified
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-[#6E6E73]">
                    Search published providers across {selectedCity} or browse all categories.
                  </p>
                )}
              </div>

              <Link
                to={findTargetUrl}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#0B0F17] hover:bg-[#0066CC] text-white text-xs font-semibold uppercase tracking-[0.06em] transition-all cursor-pointer shadow-sm"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5B700]" aria-hidden="true" />
                <span>Explore {selectedCity} Matches</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="pt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1D1D1F] tracking-[-0.02em]">
                  Launch your storefront in minutes
                </h2>
                <p className="mt-1 text-sm text-[#6E6E73]">
                  Choose your operating style to preview how customers discover you on TAG ME.
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6E6E73]">
                  01 · Business Setup
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'solo', label: 'Solo Freelancer' },
                      { id: 'business', label: 'Registered Business' },
                      { id: 'team', label: 'Multi-City Team' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setOfferStage(st.id)}
                      className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        offerStage === st.id
                          ? 'bg-[#0066CC] text-white shadow-sm'
                          : 'bg-[#F4F6FA] text-[#1D1D1F] hover:bg-[#E7ECF4]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {categoryChoices.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#6E6E73]">
                    02 · Primary Category
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {categoryChoices.map((cat) => (
                      <button
                        key={cat.categoryId}
                        type="button"
                        onClick={() => setSelectedCategory(cat.name)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                          activeCategoryName === cat.name
                            ? 'bg-[#1D1D1F] text-white'
                            : 'bg-white border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-[#0B0F17] text-white p-6 flex flex-col justify-between gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#93C5FD]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Provider Preview
                </span>
                <h3 className="mt-2 font-display text-xl font-bold">
                  {offerStage === 'solo'
                    ? 'Independent Storefront'
                    : offerStage === 'business'
                      ? 'Verified Business Profile'
                      : 'Team Booking Hub'}
                </h3>
                <ul className="mt-4 space-y-2 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#F5B700] shrink-0" />
                    <span>Direct quote builder &amp; availability calendar</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#F5B700] shrink-0" />
                    <span>
                      Live in <strong className="text-white">{activeCategoryName}</strong> ({categoryCount} peers)
                    </span>
                  </li>
                </ul>
              </div>

              <Link
                to="/become-provider"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#0066CC] hover:bg-[#0052A3] text-white text-xs font-semibold uppercase tracking-[0.06em] transition-all cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5B700]" aria-hidden="true" />
                <span>Start Provider Onboarding</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
