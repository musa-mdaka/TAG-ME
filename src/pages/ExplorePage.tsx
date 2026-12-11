import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { QueryDocumentSnapshot } from 'firebase/firestore';
import {
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { SA_PROVINCES } from '../data/marketplaceConstants';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import {
  discoverProvidersFromFirestore,
  discoverServicesFromFirestore,
} from '../services/discoveryService';
import { slugify } from '../services/marketplaceService';
import {
  mapCoordinatesToSACity,
  SA_GEO_HUBS,
  SearchResultItem,
  ServiceSearchResultItem,
} from '../services/searchService';
import { DeliveryType, ProviderType, SearchFilters } from '../types/marketplace';
import { ProviderCard } from '../components/providers/ProviderCard';
import { ServiceListingCard } from '../components/providers/ServiceListingCard';

const PAGE_SIZE_OPTIONS = [9, 18, 36] as const;

type DiscoveryMode = 'providers' | 'services';

export function ExplorePage() {
  const { categorySlug, subcategorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { categories, error: contextError } = useMarketplace();

  const matchedCategory = useMemo(
    () => categories.find((c) => c.slug === categorySlug),
    [categories, categorySlug]
  );

  const [mode, setMode] = useState<DiscoveryMode>(
    searchParams.get('mode') === 'services' ? 'services' : 'providers'
  );
  const [pageSize, setPageSize] = useState<number>(() => {
    const raw = Number(searchParams.get('limit') || 9);
    return PAGE_SIZE_OPTIONS.includes(raw as 9 | 18 | 36) ? raw : 9;
  });
  const [currentPage, setCurrentPage] = useState<number>(() =>
    Math.max(1, Number(searchParams.get('page') || 1) || 1)
  );

  const [filters, setFilters] = useState<SearchFilters>({
    query: searchParams.get('q') || '',
    location: searchParams.get('location') || '',
    category: matchedCategory?.name || searchParams.get('category') || '',
    subcategory: subcategorySlug
      ? subcategorySlug.replace(/-/g, ' ')
      : searchParams.get('subcategory') || '',
    province: searchParams.get('province') || '',
    city: searchParams.get('city') || '',
    deliveryType: (searchParams.get('delivery') as DeliveryType) || '',
    providerType: (searchParams.get('type') as ProviderType) || '',
    verifiedOnly: searchParams.get('verified') === '1',
    weekendOnly: searchParams.get('weekend') === '1',
    emergencyOnly: searchParams.get('emergency') === '1',
    minRating: Number(searchParams.get('rating') || 0),
    maxPrice: searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : null,
    sortBy: (searchParams.get('sort') as SearchFilters['sortBy']) || 'relevance',
  });

  // Live Firestore discovery state
  const [providerItems, setProviderItems] = useState<SearchResultItem[]>([]);
  const [serviceItems, setServiceItems] = useState<ServiceSearchResultItem[]>([]);
  const [allScannedProviders, setAllScannedProviders] = useState<SearchResultItem[] | null>(null);
  const [allScannedServices, setAllScannedServices] = useState<ServiceSearchResultItem[] | null>(null);
  const [cursorStack, setCursorStack] = useState<Array<QueryDocumentSnapshot | null>>([null]);
  const [hasMore, setHasMore] = useState(false);
  const [totalEstimated, setTotalEstimated] = useState<number | null>(null);
  const [queryLoading, setQueryLoading] = useState(true);
  const [queryError, setQueryError] = useState<string | null>(null);

  const [geoStatus, setGeoStatus] = useState<string>('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const didMountRef = useRef(false);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const requestIdRef = useRef(0);

  // Sync route-level category/subcategory slugs dynamically once Firestore categories arrive or change
  useEffect(() => {
    if (categorySlug && matchedCategory) {
      const matchedSub = subcategorySlug
        ? matchedCategory.subcategories.find((s) => slugify(s) === subcategorySlug) ||
          subcategorySlug.replace(/-/g, ' ')
        : '';
      setFilters((prev) => ({
        ...prev,
        category: matchedCategory.name,
        subcategory: matchedSub,
      }));
      setCurrentPage(1);
    } else if (!categorySlug && didMountRef.current) {
      setFilters((prev) => ({
        ...prev,
        category: searchParams.get('category') || '',
        subcategory: searchParams.get('subcategory') || '',
      }));
    }
  }, [categorySlug, subcategorySlug, matchedCategory]); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounced URL query synchronization
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams();
      if (mode === 'services') next.set('mode', 'services');
      if (filters.query.trim()) next.set('q', filters.query.trim());
      if (filters.location.trim()) next.set('location', filters.location.trim());
      if (!categorySlug && filters.category) next.set('category', filters.category);
      if (!subcategorySlug && filters.subcategory) next.set('subcategory', filters.subcategory);
      if (filters.province) next.set('province', filters.province);
      if (filters.city) next.set('city', filters.city);
      if (filters.deliveryType) next.set('delivery', filters.deliveryType);
      if (filters.providerType) next.set('type', filters.providerType);
      if (filters.verifiedOnly) next.set('verified', '1');
      if (filters.weekendOnly) next.set('weekend', '1');
      if (filters.emergencyOnly) next.set('emergency', '1');
      if (filters.minRating > 0) next.set('rating', String(filters.minRating));
      if (filters.maxPrice !== null && filters.maxPrice >= 0) {
        next.set('maxPrice', String(filters.maxPrice));
      }
      if (filters.sortBy !== 'relevance') next.set('sort', filters.sortBy);
      if (pageSize !== 9) next.set('limit', String(pageSize));
      if (currentPage > 1) next.set('page', String(currentPage));
      setSearchParams(next, { replace: true });
    }, 220);

    return () => window.clearTimeout(timer);
  }, [filters, mode, pageSize, currentPage, categorySlug, subcategorySlug, setSearchParams]);

  useDocumentMeta({
    title: filters.category
      ? filters.subcategory
        ? `${filters.subcategory} · ${filters.category} · TAG ME South Africa`
        : `${filters.category} Services · TAG ME South Africa`
      : filters.query
        ? `Search: ${filters.query} · TAG ME`
        : 'Explore Services · TAG ME Marketplace',
    description: filters.category
      ? `Browse ${filters.category} service providers across South Africa on TAG ME. Compare verified professionals, pricing, and availability.`
      : 'Search trusted independent professionals, trades, freelancers, and local businesses across South Africa on TAG ME.',
    canonicalPath: categorySlug
      ? subcategorySlug
        ? `/services/${categorySlug}/${subcategorySlug}`
        : `/services/${categorySlug}`
      : '/explore',
  });

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.name === filters.category),
    [categories, filters.category]
  );

  const provinceCities = useMemo(() => {
    const hubs = filters.province
      ? SA_GEO_HUBS.filter((h) => h.province === filters.province)
      : SA_GEO_HUBS;
    return hubs.map((h) => h.city);
  }, [filters.province]);

  // Execute live Cloud Firestore discovery whenever filters, mode, or pageSize change
  const runFirestoreSearch = useCallback(
    async (targetPage = 1, stackOverride?: Array<QueryDocumentSnapshot | null>) => {
      const myReqId = ++requestIdRef.current;
      setQueryLoading(true);
      setQueryError(null);

      try {
        if (mode === 'providers') {
          const stack = stackOverride || cursorStack;
          const cursorForPage = stack[targetPage - 1] ?? null;

          const res = await discoverProvidersFromFirestore({
            filters,
            pageSize,
            cursor: cursorForPage,
          });
          if (myReqId !== requestIdRef.current) return;

          if (res.allMatchedItems) {
            const startIdx = (targetPage - 1) * pageSize;
            setAllScannedProviders(res.allMatchedItems);
            setAllScannedServices(null);
            setProviderItems(res.allMatchedItems.slice(startIdx, startIdx + pageSize));
            setHasMore(startIdx + pageSize < res.allMatchedItems.length);
            setTotalEstimated(res.allMatchedItems.length);
          } else {
            setAllScannedProviders(null);
            setAllScannedServices(null);
            setProviderItems(res.items);
            setHasMore(res.hasMore);
            if (targetPage === 1 || res.totalEstimated !== null) {
              setTotalEstimated(res.totalEstimated);
            }
            if (res.nextCursor) {
              const nextStack = [...stack];
              nextStack[targetPage] = res.nextCursor;
              setCursorStack(nextStack);
            }
          }
        } else {
          const res = await discoverServicesFromFirestore({
            filters,
            pageSize,
          });
          if (myReqId !== requestIdRef.current) return;

          const all = res.allMatchedItems || res.items;
          const startIdx = (targetPage - 1) * pageSize;
          setAllScannedServices(all);
          setAllScannedProviders(null);
          setServiceItems(all.slice(startIdx, startIdx + pageSize));
          setHasMore(startIdx + pageSize < all.length);
          setTotalEstimated(all.length);
        }
      } catch (err) {
        if (myReqId !== requestIdRef.current) return;
        setQueryError(
          err instanceof Error ? err.message : 'Unable to fetch search results from Cloud Firestore.'
        );
      } finally {
        if (myReqId === requestIdRef.current) {
          setQueryLoading(false);
        }
      }
    },
    [filters, mode, pageSize, cursorStack]
  );

  // Trigger fresh Firestore page 1 search when filters, mode, or pageSize change (debounced for typing)
  useEffect(() => {
    const resetStack = [null];
    setCursorStack(resetStack);
    const delay = filters.query || filters.location ? 260 : 40;
    const timer = window.setTimeout(() => {
      void runFirestoreSearch(1, resetStack);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [filters, mode, pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  const goToPage = async (nextPage: number) => {
    if (nextPage < 1) return;
    setCurrentPage(nextPage);

    if (mode === 'providers' && allScannedProviders) {
      const startIdx = (nextPage - 1) * pageSize;
      setProviderItems(allScannedProviders.slice(startIdx, startIdx + pageSize));
      setHasMore(startIdx + pageSize < allScannedProviders.length);
    } else if (mode === 'services' && allScannedServices) {
      const startIdx = (nextPage - 1) * pageSize;
      setServiceItems(allScannedServices.slice(startIdx, startIdx + pageSize));
      setHasMore(startIdx + pageSize < allScannedServices.length);
    } else {
      await runFirestoreSearch(nextPage);
    }

    resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const updateFilter = (updater: (prev: SearchFilters) => SearchFilters) => {
    setCurrentPage(1);
    setFilters(updater);
  };

  const selectCategory = (catName: string) => {
    setCurrentPage(1);
    if (!catName) {
      setFilters((f) => ({ ...f, category: '', subcategory: '' }));
      if (categorySlug) navigate('/explore');
      return;
    }
    const found = categories.find((c) => c.name === catName);
    setFilters((f) => ({ ...f, category: catName, subcategory: '' }));
    if (found) {
      navigate(`/services/${found.slug}`);
    }
  };

  const selectSubcategory = (subName: string) => {
    setCurrentPage(1);
    setFilters((f) => ({ ...f, subcategory: subName }));
    if (activeCategoryObj) {
      if (subName) {
        navigate(`/services/${activeCategoryObj.slug}/${slugify(subName)}`);
      } else {
        navigate(`/services/${activeCategoryObj.slug}`);
      }
    }
  };

  const clearFilters = () => {
    setCurrentPage(1);
    setFilters({
      query: '',
      location: '',
      category: '',
      subcategory: '',
      province: '',
      city: '',
      deliveryType: '',
      providerType: '',
      verifiedOnly: false,
      weekendOnly: false,
      emergencyOnly: false,
      minRating: 0,
      maxPrice: null,
      sortBy: 'relevance',
    });
    setGeoStatus('');
    if (categorySlug) {
      navigate('/explore', { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const requestUserLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is unavailable.');
      return;
    }
    setGeoStatus('Detecting nearest South African hub...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = mapCoordinatesToSACity(pos.coords.latitude, pos.coords.longitude);
        updateFilter((prev) => ({
          ...prev,
          location: nearest.city,
          city: nearest.city,
          province: nearest.province,
        }));
        setGeoStatus(
          `Detected near ${nearest.city}, ${nearest.province} (~${nearest.distanceKm} km). Filtering matching local providers.`
        );
      },
      () => {
        setGeoStatus('Location access declined. Enter your city, suburb, or postal code manually.');
      },
      { timeout: 8000 }
    );
  };

  const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (filters.query.trim()) {
    activeChips.push({
      key: 'q',
      label: `Search: "${filters.query.trim()}"`,
      onClear: () => updateFilter((f) => ({ ...f, query: '' })),
    });
  }
  if (filters.category) {
    activeChips.push({
      key: 'cat',
      label: filters.category,
      onClear: () => selectCategory(''),
    });
  }
  if (filters.subcategory) {
    activeChips.push({
      key: 'sub',
      label: filters.subcategory,
      onClear: () => selectSubcategory(''),
    });
  }
  if (filters.province) {
    activeChips.push({
      key: 'prov',
      label: filters.province,
      onClear: () => updateFilter((f) => ({ ...f, province: '', city: '' })),
    });
  }
  if (filters.city) {
    activeChips.push({
      key: 'city',
      label: filters.city,
      onClear: () => updateFilter((f) => ({ ...f, city: '' })),
    });
  }
  if (filters.location.trim() && filters.location.trim() !== filters.city) {
    activeChips.push({
      key: 'loc',
      label: `Location: ${filters.location.trim()}`,
      onClear: () => updateFilter((f) => ({ ...f, location: '' })),
    });
  }
  if (filters.deliveryType) {
    const labelMap: Record<DeliveryType, string> = {
      mobile: 'Mobile',
      physical: 'On-site',
      remote: 'Remote',
    };
    activeChips.push({
      key: 'del',
      label: `Delivery: ${labelMap[filters.deliveryType]}`,
      onClear: () => updateFilter((f) => ({ ...f, deliveryType: '' })),
    });
  }
  if (filters.providerType) {
    activeChips.push({
      key: 'type',
      label: `Type: ${filters.providerType.replace('_', ' ')}`,
      onClear: () => updateFilter((f) => ({ ...f, providerType: '' })),
    });
  }
  if (filters.verifiedOnly) {
    activeChips.push({
      key: 'ver',
      label: 'Verified only',
      onClear: () => updateFilter((f) => ({ ...f, verifiedOnly: false })),
    });
  }
  if (filters.weekendOnly) {
    activeChips.push({
      key: 'wknd',
      label: 'Weekend available',
      onClear: () => updateFilter((f) => ({ ...f, weekendOnly: false })),
    });
  }
  if (filters.emergencyOnly) {
    activeChips.push({
      key: 'emerg',
      label: 'Emergency call-outs',
      onClear: () => updateFilter((f) => ({ ...f, emergencyOnly: false })),
    });
  }
  if (filters.minRating > 0) {
    activeChips.push({
      key: 'rate',
      label: `${filters.minRating}+ stars`,
      onClear: () => updateFilter((f) => ({ ...f, minRating: 0 })),
    });
  }
  if (filters.maxPrice !== null) {
    activeChips.push({
      key: 'price',
      label: `Max ZAR ${filters.maxPrice}`,
      onClear: () => updateFilter((f) => ({ ...f, maxPrice: null })),
    });
  }

  const totalPages =
    totalEstimated !== null ? Math.max(1, Math.ceil(totalEstimated / pageSize)) : null;

  const displayedCount = mode === 'providers' ? providerItems.length : serviceItems.length;

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Search & Discovery Header */}
      <div className="apple-card p-5 sm:p-7 tag-animate-fade-up">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1D1D1F] tracking-[-0.025em]">
              {filters.category
                ? filters.subcategory
                  ? `${filters.subcategory} · ${filters.category}`
                  : `${filters.category} Services`
                : 'Explore Services on TAG ME'}
            </h1>
            <p className="mt-1 text-sm text-[#6E6E73]">
              Search by trade, service package, provider name, suburb, city, or postal code.
            </p>
          </div>

          {/* Segmented Pill Switcher: Providers vs Services */}
          <div
            role="tablist"
            aria-label="Search view mode"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F5F5F7] border border-black/[0.06]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'providers'}
              onClick={() => {
                setCurrentPage(1);
                setMode('providers');
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'providers'
                  ? 'bg-[#1D1D1F] text-white shadow-sm'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              Providers
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'services'}
              onClick={() => {
                setCurrentPage(1);
                setMode('services');
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'services'
                  ? 'bg-[#1D1D1F] text-white shadow-sm'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
              }`}
            >
              Service Packages
            </button>
          </div>
        </div>

        {/* Search & Location Inputs */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#6E6E73] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.query}
              onChange={(e) => updateFilter((f) => ({ ...f, query: e.target.value }))}
              placeholder="e.g. Geyser repair, graphic design, tutoring..."
              className="w-full pl-10 pr-9 py-2.5 rounded-full bg-[#F5F5F7] border border-black/[0.07] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0066CC]/12 focus:border-[#0066CC] transition-all"
            />
            {filters.query && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => updateFilter((f) => ({ ...f, query: '' }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="md:col-span-4 flex gap-2">
            <input
              type="text"
              value={filters.location}
              onChange={(e) => updateFilter((f) => ({ ...f, location: e.target.value }))}
              placeholder="Suburb, city, or postal code"
              className="w-full px-4 py-2.5 rounded-full bg-[#F5F5F7] border border-black/[0.07] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0066CC]/12 focus:border-[#0066CC] transition-all"
            />
            <button
              type="button"
              onClick={requestUserLocation}
              title="Use my browser location"
              aria-label="Request browser location"
              className="min-w-[44px] px-3 rounded-full border border-black/[0.08] bg-[#F5F5F7] hover:bg-white text-[#1D1D1F] flex items-center justify-center cursor-pointer transition-colors"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>

          <div className="md:col-span-3 flex gap-2">
            <select
              aria-label="Sort results"
              value={filters.sortBy}
              onChange={(e) =>
                updateFilter((f) => ({
                  ...f,
                  sortBy: e.target.value as SearchFilters['sortBy'],
                }))
              }
              className="w-full px-4 py-2.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0066CC]/12 focus:border-[#0066CC] transition-all"
            >
              <option value="relevance">Sort: Relevance</option>
              <option value="highest_rated">Highest Rated</option>
              <option value="most_reviewed">Most Reviewed</option>
              <option value="newest">Newest Listings</option>
              <option value="price_low">Lowest Starting Price</option>
            </select>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden min-w-[44px] px-3.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] text-[#1D1D1F] flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
              aria-label="Toggle filters"
              aria-expanded={mobileFiltersOpen}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="font-mono tabular-nums">{activeChips.length}</span>
            </button>
          </div>
        </div>

        {geoStatus && <p className="mt-2.5 text-xs text-[#0066CC] font-medium">{geoStatus}</p>}

        {/* Dynamic Firestore Categories Pill Bar */}
        {categories.length > 0 && (
          <div className="mt-5 pt-4 border-t border-black/[0.06] space-y-2.5">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => selectCategory('')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  !filters.category
                    ? 'bg-[#1D1D1F] text-white shadow-sm'
                    : 'bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => {
                const active = filters.category === cat.name;
                return (
                  <button
                    key={cat.categoryId}
                    type="button"
                    onClick={() => selectCategory(cat.name)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0066CC] text-white shadow-sm'
                        : 'bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {activeCategoryObj && activeCategoryObj.subcategories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                <span className="text-[11px] font-semibold text-[#6E6E73] pr-1 whitespace-nowrap shrink-0">
                  Subcategories:
                </span>
                <button
                  type="button"
                  onClick={() => selectSubcategory('')}
                  className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    !filters.subcategory
                      ? 'bg-[#0066CC]/12 text-[#0066CC] font-semibold'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  All
                </button>
                {activeCategoryObj.subcategories.map((sub) => {
                  const active = filters.subcategory.toLowerCase() === sub.toLowerCase();
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => selectSubcategory(sub)}
                      className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#0066CC]/12 text-[#0066CC] font-semibold'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Filters + Discovery Results Grid */}
      <div ref={resultsTopRef} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside
          className={`lg:col-span-3 apple-card p-5 sm:p-6 space-y-5 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#1D1D1F]">Filters</h2>
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#0066CC] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Clear all
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Category
            </label>
            <select
              value={filters.category}
              onChange={(e) => selectCategory(e.target.value)}
              className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:border-[#0066CC]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.categoryId} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {activeCategoryObj && activeCategoryObj.subcategories.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Subcategory
              </label>
              <select
                value={filters.subcategory}
                onChange={(e) => selectSubcategory(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:border-[#0066CC]"
              >
                <option value="">All Subcategories</option>
                {activeCategoryObj.subcategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Province
            </label>
            <select
              value={filters.province}
              onChange={(e) =>
                updateFilter((f) => ({ ...f, province: e.target.value, city: '' }))
              }
              className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:border-[#0066CC]"
            >
              <option value="">All Provinces</option>
              {SA_PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              City / Urban Hub
            </label>
            <select
              value={filters.city || ''}
              onChange={(e) => updateFilter((f) => ({ ...f, city: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:border-[#0066CC]"
            >
              <option value="">All Cities</option>
              {provinceCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Service Delivery Mode
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: '', label: 'Any' },
                  { id: 'mobile', label: 'Mobile' },
                  { id: 'physical', label: 'On-site' },
                  { id: 'remote', label: 'Remote' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id || 'any'}
                  type="button"
                  onClick={() => updateFilter((f) => ({ ...f, deliveryType: opt.id }))}
                  className={`px-3 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    filters.deliveryType === opt.id
                      ? 'bg-[#1D1D1F] border-[#1D1D1F] text-white'
                      : 'bg-[#F5F5F7] border-black/[0.06] text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Provider Type
            </label>
            <select
              value={filters.providerType}
              onChange={(e) =>
                updateFilter((f) => ({
                  ...f,
                  providerType: e.target.value as '' | ProviderType,
                }))
              }
              className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:border-[#0066CC]"
            >
              <option value="">All Provider Types</option>
              <option value="independent">Independent Professional</option>
              <option value="freelancer">Freelancer</option>
              <option value="small_business">Small Business</option>
              <option value="company">Registered Company</option>
              <option value="organisation">Organisation</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Minimum Rating
            </label>
            <select
              value={String(filters.minRating)}
              onChange={(e) =>
                updateFilter((f) => ({ ...f, minRating: Number(e.target.value) }))
              }
              className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm text-[#1D1D1F] focus:bg-white focus:outline-none focus:border-[#0066CC]"
            >
              <option value="0">Any Rating</option>
              <option value="3.5">3.5+ Stars</option>
              <option value="4">4.0+ Stars</option>
              <option value="4.5">4.5+ Stars</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Max Starting Price (ZAR)
            </label>
            <input
              type="number"
              min={0}
              value={filters.maxPrice ?? ''}
              onChange={(e) =>
                updateFilter((f) => ({
                  ...f,
                  maxPrice: e.target.value ? Number(e.target.value) : null,
                }))
              }
              placeholder="Any budget"
              className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#0066CC]"
            />
          </div>

          <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
            <label className="flex items-center gap-2.5 text-sm text-[#1D1D1F] cursor-pointer">
              <input
                type="checkbox"
                checked={filters.verifiedOnly}
                onChange={(e) =>
                  updateFilter((f) => ({ ...f, verifiedOnly: e.target.checked }))
                }
                className="rounded border-black/20 text-[#0066CC]"
              />
              <span>Verified providers only</span>
            </label>

            <label className="flex items-center gap-2.5 text-sm text-[#1D1D1F] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filters.weekendOnly)}
                onChange={(e) =>
                  updateFilter((f) => ({ ...f, weekendOnly: e.target.checked }))
                }
                className="rounded border-black/20 text-[#0066CC]"
              />
              <span>Weekend availability</span>
            </label>

            <label className="flex items-center gap-2.5 text-sm text-[#1D1D1F] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(filters.emergencyOnly)}
                onChange={(e) =>
                  updateFilter((f) => ({ ...f, emergencyOnly: e.target.checked }))
                }
                className="rounded border-black/20 text-[#0066CC]"
              />
              <span>Emergency call-outs</span>
            </label>
          </div>
        </aside>

        <div className="lg:col-span-9">
          {/* Active Filter Summary & Result Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="text-sm text-[#6E6E73]">
              <span className="font-mono tabular-nums font-semibold text-[#1D1D1F]">
                {totalEstimated !== null ? totalEstimated : displayedCount}
              </span>{' '}
              {mode === 'providers'
                ? totalEstimated === 1
                  ? 'provider found'
                  : 'providers found'
                : totalEstimated === 1
                  ? 'service package found'
                  : 'service packages found'}
              {totalPages !== null && totalPages > 1 && (
                <span className="ml-2 text-xs font-mono tabular-nums">
                  · Page {currentPage} of {totalPages}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-[#6E6E73]">
              <span>Per page:</span>
              <select
                aria-label="Results per page"
                value={pageSize}
                onChange={(e) => {
                  setCurrentPage(1);
                  setPageSize(Number(e.target.value));
                }}
                className="px-3 py-1.5 rounded-full border border-black/[0.08] bg-white font-mono tabular-nums text-[#1D1D1F]"
              >
                {PAGE_SIZE_OPTIONS.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeChips.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onClear}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-black/[0.08] hover:border-[#0066CC] text-xs font-medium text-[#1D1D1F] cursor-pointer transition-colors"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3 text-[#6E6E73]" />
                </button>
              ))}
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-[#0066CC] hover:underline px-2.5 py-1 cursor-pointer"
              >
                Reset all
              </button>
            </div>
          )}

          {(queryError || contextError) && (
            <div className="mb-5 rounded-2xl bg-[#FDF0EF] border border-[#D9534F]/25 px-4 py-3 text-sm text-[#D9534F] flex flex-wrap items-center justify-between gap-3">
              <span>Firestore Query Error: {queryError || contextError}</span>
              <button
                type="button"
                onClick={() => void runFirestoreSearch(currentPage)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#D9534F]/30 text-xs font-semibold text-[#D9534F] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            </div>
          )}

          {queryLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-80 rounded-3xl bg-white border border-black/[0.06] animate-pulse"
                />
              ))}
            </div>
          ) : displayedCount === 0 ? (
            <div className="apple-card p-12 text-center">
              <h3 className="font-display text-lg font-bold text-[#1D1D1F]">
                {mode === 'providers'
                  ? 'No matching service providers in Cloud Firestore'
                  : 'No matching service packages in Cloud Firestore'}
              </h3>
              <p className="mt-2 text-sm text-[#6E6E73] max-w-md mx-auto">
                Try broadening your city or province, adjusting budget or rating constraints, or clearing your search keywords.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              {mode === 'providers' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {providerItems.map(({ provider, services: provServices, matchedServices }) => (
                    <ProviderCard
                      key={provider.providerId}
                      provider={provider}
                      services={provServices}
                      matchedServices={matchedServices}
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {serviceItems.map(({ service, provider }) => (
                    <ServiceListingCard
                      key={service.serviceId}
                      service={service}
                      provider={provider}
                    />
                  ))}
                </div>
              )}

              {/* Responsive Firestore Pagination Bar */}
              {(currentPage > 1 || hasMore) && (
                <nav
                  aria-label="Search results pagination"
                  className="mt-8 pt-6 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-4"
                >
                  <p className="text-xs text-[#6E6E73] font-mono tabular-nums">
                    Showing page {currentPage}
                    {totalPages ? ` of ${totalPages}` : ''} ({displayedCount} items)
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => void goToPage(currentPage - 1)}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-black/[0.08] bg-white hover:bg-[#F5F5F7] disabled:opacity-50 text-xs font-semibold text-[#1D1D1F] cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Previous
                    </button>

                    {totalPages && totalPages <= 7 && (
                      <div className="hidden sm:flex items-center gap-1">
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                          <button
                            key={pg}
                            type="button"
                            onClick={() => void goToPage(pg)}
                            className={`min-w-[36px] h-9 px-2.5 rounded-full text-xs font-mono tabular-nums font-semibold cursor-pointer transition-all ${
                              pg === currentPage
                                ? 'bg-[#1D1D1F] text-white'
                                : 'border border-black/[0.08] bg-white text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {pg}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!hasMore}
                      onClick={() => void goToPage(currentPage + 1)}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-full border border-black/[0.08] bg-white hover:bg-[#F5F5F7] disabled:opacity-50 text-xs font-semibold text-[#1D1D1F] cursor-pointer transition-colors"
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
