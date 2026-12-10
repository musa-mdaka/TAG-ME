import {
  ProviderProfile,
  SearchFilters,
  ServiceListing,
} from '../types/marketplace';

export interface SearchResultItem {
  provider: ProviderProfile;
  services: ServiceListing[];
  matchedServices?: ServiceListing[];
  minPrice: number | null;
  relevance: number;
}

export interface ServiceSearchResultItem {
  service: ServiceListing;
  provider: ProviderProfile | null;
  relevance: number;
}

export interface SearchService {
  search(
    providers: ProviderProfile[],
    services: ServiceListing[],
    filters: SearchFilters
  ): SearchResultItem[];
}

export interface SAGeoHub {
  city: string;
  province: string;
  lat: number;
  lng: number;
}

export const SA_GEO_HUBS: SAGeoHub[] = [
  { city: 'Johannesburg', province: 'Gauteng', lat: -26.2041, lng: 28.0473 },
  { city: 'Sandton', province: 'Gauteng', lat: -26.1076, lng: 28.0567 },
  { city: 'Pretoria', province: 'Gauteng', lat: -25.7479, lng: 28.2293 },
  { city: 'Cape Town', province: 'Western Cape', lat: -33.9249, lng: 18.4241 },
  { city: 'George', province: 'Western Cape', lat: -33.9648, lng: 22.4617 },
  { city: 'Durban', province: 'KwaZulu-Natal', lat: -29.8587, lng: 31.0218 },
  { city: 'Pietermaritzburg', province: 'KwaZulu-Natal', lat: -29.6006, lng: 30.3794 },
  { city: 'Gqeberha', province: 'Eastern Cape', lat: -33.9608, lng: 25.6022 },
  { city: 'East London', province: 'Eastern Cape', lat: -33.0153, lng: 27.9116 },
  { city: 'Bloemfontein', province: 'Free State', lat: -29.0852, lng: 26.1596 },
  { city: 'Polokwane', province: 'Limpopo', lat: -23.9045, lng: 29.4689 },
  { city: 'Mbombela', province: 'Mpumalanga', lat: -25.4753, lng: 30.9694 },
  { city: 'Rustenburg', province: 'North West', lat: -25.6544, lng: 27.2559 },
  { city: 'Kimberley', province: 'Northern Cape', lat: -28.7282, lng: 24.7499 },
];

export function toTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'object' && ts !== null) {
    if ('toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
      return (ts as { toMillis: () => number }).toMillis();
    }
    if ('seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
      return (ts as { seconds: number }).seconds * 1000;
    }
  }
  return 0;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function mapCoordinatesToSACity(
  lat: number,
  lng: number
): { city: string; province: string; distanceKm: number } {
  let closest = SA_GEO_HUBS[0];
  let bestDist = Number.MAX_SAFE_INTEGER;
  for (const hub of SA_GEO_HUBS) {
    const dist = haversineKm(lat, lng, hub.lat, hub.lng);
    if (dist < bestDist) {
      bestDist = dist;
      closest = hub;
    }
  }
  return {
    city: closest.city,
    province: closest.province,
    distanceKm: Math.round(bestDist),
  };
}

export function evaluateProviderMatch(
  provider: ProviderProfile,
  provServices: ServiceListing[],
  filters: SearchFilters
): SearchResultItem | null {
  const q = filters.query.trim().toLowerCase();
  const loc = filters.location.trim().toLowerCase();
  const cityFilter = (filters.city || '').trim().toLowerCase();

  const minPrice = provServices.reduce<number | null>((acc, s) => {
    if (typeof s.price !== 'number' || s.price <= 0) return acc;
    return acc === null ? s.price : Math.min(acc, s.price);
  }, null);

  if (
    filters.category &&
    !provider.categories.includes(filters.category) &&
    provider.primaryCategory !== filters.category &&
    !provServices.some((s) => s.categoryName === filters.category)
  ) {
    return null;
  }

  if (
    filters.subcategory &&
    !(provider.subcategories || []).some(
      (s) => s.toLowerCase() === filters.subcategory.toLowerCase() || s.toLowerCase().includes(filters.subcategory.toLowerCase())
    ) &&
    !provServices.some((s) =>
      (s.subcategory || '').toLowerCase().includes(filters.subcategory.toLowerCase())
    )
  ) {
    return null;
  }

  if (filters.province && provider.province !== filters.province) return null;

  if (cityFilter) {
    const cityHaystack = [provider.city, provider.suburb, ...(provider.serviceAreas || [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!cityHaystack.includes(cityFilter)) return null;
  }

  if (
    filters.deliveryType &&
    !provider.serviceDeliveryTypes.includes(filters.deliveryType) &&
    !provServices.some((s) => (s.deliveryTypes || []).includes(filters.deliveryType as never))
  ) {
    return null;
  }

  if (filters.providerType && provider.providerType !== filters.providerType) {
    return null;
  }
  if (filters.verifiedOnly && provider.verificationStatus !== 'verified') {
    return null;
  }
  if (filters.weekendOnly && !provider.weekendAvailable) {
    return null;
  }
  if (filters.emergencyOnly && !provider.emergencyAvailable) {
    return null;
  }
  if (filters.minRating > 0 && provider.ratingAverage < filters.minRating) {
    return null;
  }
  if (
    filters.maxPrice !== null &&
    filters.maxPrice >= 0 &&
    minPrice !== null &&
    minPrice > filters.maxPrice
  ) {
    return null;
  }
  if (filters.maxPrice !== null && filters.maxPrice >= 0 && minPrice === null && provServices.length > 0) {
    // Allow custom quotation listings only if no numeric price exceeds budget
  }

  if (loc) {
    const locHaystack = [
      provider.city,
      provider.suburb,
      provider.province,
      provider.postalCode,
      ...(provider.serviceAreas || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!locHaystack.includes(loc)) return null;
  }

  let relevance = provider.featured ? 15 : 0;
  if (provider.verificationStatus === 'verified') relevance += 10;
  if (provider.ratingAverage >= 4.5 && provider.reviewCount > 0) relevance += 5;

  let matchedServices: ServiceListing[] = [];

  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    const textHaystack = [
      provider.displayName,
      provider.headline,
      provider.description,
      provider.primaryCategory,
      ...provider.categories,
      ...(provider.subcategories || []),
      ...provServices.map((s) => `${s.title} ${s.description} ${s.subcategory || ''}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const allMatch = terms.every((t) => textHaystack.includes(t));
    if (!allMatch) return null;

    if (provider.displayName.toLowerCase().includes(q)) relevance += 20;
    if (provider.primaryCategory.toLowerCase().includes(q)) relevance += 12;
    if ((provider.headline || '').toLowerCase().includes(q)) relevance += 8;

    matchedServices = provServices.filter((svc) => {
      const svcHaystack = `${svc.title} ${svc.description} ${svc.subcategory || ''}`.toLowerCase();
      return terms.some((t) => svcHaystack.includes(t));
    });
    if (matchedServices.length > 0) relevance += 8;
  }

  return {
    provider,
    services: provServices,
    matchedServices,
    minPrice,
    relevance,
  };
}

export function sortSearchResults(
  items: SearchResultItem[],
  sortBy: SearchFilters['sortBy']
): SearchResultItem[] {
  const copy = [...items];
  copy.sort((a, b) => {
    switch (sortBy) {
      case 'highest_rated': {
        const diff = b.provider.ratingAverage - a.provider.ratingAverage;
        if (diff !== 0) return diff;
        return b.provider.reviewCount - a.provider.reviewCount;
      }
      case 'most_reviewed': {
        const diff = b.provider.reviewCount - a.provider.reviewCount;
        if (diff !== 0) return diff;
        return b.provider.ratingAverage - a.provider.ratingAverage;
      }
      case 'price_low':
        return (
          (a.minPrice ?? Number.MAX_SAFE_INTEGER) -
          (b.minPrice ?? Number.MAX_SAFE_INTEGER)
        );
      case 'newest': {
        const timeDiff =
          toTimestampMs(b.provider.createdAt) - toTimestampMs(a.provider.createdAt);
        if (timeDiff !== 0) return timeDiff;
        return a.provider.displayName.localeCompare(b.provider.displayName);
      }
      case 'relevance':
      default: {
        const relDiff = b.relevance - a.relevance;
        if (relDiff !== 0) return relDiff;
        return b.provider.ratingAverage - a.provider.ratingAverage;
      }
    }
  });
  return copy;
}

export function filterAndSortServiceResults(
  services: ServiceListing[],
  providerMap: Map<string, ProviderProfile>,
  filters: SearchFilters
): ServiceSearchResultItem[] {
  const q = filters.query.trim().toLowerCase();
  const loc = filters.location.trim().toLowerCase();
  const cityFilter = (filters.city || '').trim().toLowerCase();

  const matches: ServiceSearchResultItem[] = [];

  for (const svc of services) {
    const provider = providerMap.get(svc.providerId) || null;
    if (!provider || provider.profileStatus !== 'published') continue;

    if (
      filters.category &&
      svc.categoryName !== filters.category &&
      !provider.categories.includes(filters.category)
    ) {
      continue;
    }

    if (
      filters.subcategory &&
      !(svc.subcategory || '').toLowerCase().includes(filters.subcategory.toLowerCase()) &&
      !(provider.subcategories || []).some((s) =>
        s.toLowerCase().includes(filters.subcategory.toLowerCase())
      )
    ) {
      continue;
    }

    if (filters.province && provider.province !== filters.province) continue;

    if (cityFilter) {
      const cityHaystack = [provider.city, provider.suburb, ...(provider.serviceAreas || [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!cityHaystack.includes(cityFilter)) continue;
    }

    if (loc) {
      const locHaystack = [
        provider.city,
        provider.suburb,
        provider.province,
        provider.postalCode,
        ...(provider.serviceAreas || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!locHaystack.includes(loc)) continue;
    }

    const svcDelivery =
      svc.deliveryTypes && svc.deliveryTypes.length > 0
        ? svc.deliveryTypes
        : provider.serviceDeliveryTypes;
    if (filters.deliveryType && !svcDelivery.includes(filters.deliveryType)) continue;
    if (filters.providerType && provider.providerType !== filters.providerType) continue;
    if (filters.verifiedOnly && provider.verificationStatus !== 'verified') continue;
    if (filters.weekendOnly && !provider.weekendAvailable) continue;
    if (filters.emergencyOnly && !provider.emergencyAvailable) continue;
    if (filters.minRating > 0 && provider.ratingAverage < filters.minRating) continue;

    if (
      filters.maxPrice !== null &&
      filters.maxPrice >= 0 &&
      typeof svc.price === 'number' &&
      svc.price > 0 &&
      svc.price > filters.maxPrice
    ) {
      continue;
    }

    let relevance = provider.featured ? 12 : 0;
    if (provider.verificationStatus === 'verified') relevance += 8;

    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      const haystack = [
        svc.title,
        svc.description,
        svc.categoryName,
        svc.subcategory,
        provider.displayName,
        provider.city,
        provider.suburb,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (!terms.every((t) => haystack.includes(t))) continue;
      if (svc.title.toLowerCase().includes(q)) relevance += 25;
      if ((svc.subcategory || '').toLowerCase().includes(q)) relevance += 10;
    }

    matches.push({ service: svc, provider, relevance });
  }

  matches.sort((a, b) => {
    switch (filters.sortBy) {
      case 'highest_rated':
        return (b.provider?.ratingAverage || 0) - (a.provider?.ratingAverage || 0);
      case 'most_reviewed':
        return (b.provider?.reviewCount || 0) - (a.provider?.reviewCount || 0);
      case 'price_low': {
        const pa = typeof a.service.price === 'number' && a.service.price > 0 ? a.service.price : Number.MAX_SAFE_INTEGER;
        const pb = typeof b.service.price === 'number' && b.service.price > 0 ? b.service.price : Number.MAX_SAFE_INTEGER;
        return pa - pb;
      }
      case 'newest':
        return toTimestampMs(b.service.createdAt) - toTimestampMs(a.service.createdAt);
      case 'relevance':
      default:
        return b.relevance - a.relevance;
    }
  });

  return matches;
}

export class FirestoreClientSearchService implements SearchService {
  search(
    providers: ProviderProfile[],
    services: ServiceListing[],
    filters: SearchFilters
  ): SearchResultItem[] {
    const servicesByProvider = new Map<string, ServiceListing[]>();
    for (const svc of services) {
      const list = servicesByProvider.get(svc.providerId) || [];
      list.push(svc);
      servicesByProvider.set(svc.providerId, list);
    }

    const matched = providers
      .map((provider) =>
        evaluateProviderMatch(
          provider,
          servicesByProvider.get(provider.providerId) || [],
          filters
        )
      )
      .filter((x): x is SearchResultItem => x !== null);

    return sortSearchResults(matched, filters.sortBy);
  }
}

export const searchService: SearchService = new FirestoreClientSearchService();
