import {
  collection,
  doc,
  documentId,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  startAfter,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import { DEMO_PROVIDERS, DEMO_SERVICES } from '../data/demoCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import {
  Category,
  PlatformSettings,
  ProviderProfile,
  SearchFilters,
  ServiceListing,
} from '../types/marketplace';
import {
  evaluateProviderMatch,
  filterAndSortServiceResults,
  SearchResultItem,
  ServiceSearchResultItem,
  sortSearchResults,
} from './searchService';

export interface ProviderDiscoveryResponse {
  items: SearchResultItem[];
  allMatchedItems?: SearchResultItem[];
  nextCursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
  totalEstimated: number | null;
  queryMode: 'firestore_indexed' | 'firestore_cursor_scan';
}

export interface ServiceDiscoveryResponse {
  items: ServiceSearchResultItem[];
  allMatchedItems?: ServiceSearchResultItem[];
  nextCursor: QueryDocumentSnapshot | null;
  hasMore: boolean;
  totalEstimated: number | null;
  queryMode: 'firestore_indexed' | 'firestore_cursor_scan';
}

function isMissingIndexError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code).toLowerCase()
      : '';
  return code === 'failed-precondition' || msg.includes('requires an index');
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function shouldIncludeDemoListings(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'config'));
    if (!snap.exists()) return true;
    return Boolean((snap.data() as PlatformSettings).demoListingsEnabled);
  } catch {
    return true;
  }
}

/**
 * Real-time Cloud Firestore subscription for active Categories & Subcategories.
 */
export function subscribeActiveCategories(
  onData: (categories: Category[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'categories';
  const q = query(collection(db, path), where('active', '==', true), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as Category)
        .sort((a, b) => a.displayOrder - b.displayOrder);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Fetches server-side counts of published providers and published services from Cloud Firestore.
 */
export async function fetchPublishedCatalogCounts(): Promise<{
  providerCount: number;
  serviceCount: number;
}> {
  try {
    const [provCountSnap, svcCountSnap] = await Promise.all([
      getCountFromServer(
        query(collection(db, 'providers'), where('profileStatus', '==', 'published'))
      ),
      getCountFromServer(
        query(collection(db, 'services'), where('status', '==', 'published'))
      ),
    ]);
    return {
      providerCount: provCountSnap.data().count,
      serviceCount: svcCountSnap.data().count,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'providers');
  }
}

/**
 * Fetches published services for a batch of providerIds directly from Cloud Firestore.
 * Uses Firestore 'in' queries (chunked by 30) combined with status=='published' per firestore.rules.
 */
export async function fetchPublishedServicesForProviders(
  providerIds: string[]
): Promise<Map<string, ServiceListing[]>> {
  const map = new Map<string, ServiceListing[]>();
  const uniqueIds = Array.from(new Set(providerIds.filter(Boolean)));
  if (uniqueIds.length === 0) return map;

  const chunks = chunkArray(uniqueIds, 30);
  const path = 'services';

  try {
    await Promise.all(
      chunks.map(async (chunk) => {
        const q = query(
          collection(db, path),
          where('status', '==', 'published'),
          where('providerId', 'in', chunk)
        );
        const snap = await getDocs(q);
        for (const docSnap of snap.docs) {
          const svc = docSnap.data() as ServiceListing;
          const arr = map.get(svc.providerId) || [];
          arr.push(svc);
          map.set(svc.providerId, arr);
        }
      })
    );
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Hydrates ProviderProfile docs for a list of providerIds directly from Cloud Firestore.
 */
export async function fetchPublishedProvidersByIds(
  providerIds: string[]
): Promise<Map<string, ProviderProfile>> {
  const map = new Map<string, ProviderProfile>();
  const uniqueIds = Array.from(new Set(providerIds.filter(Boolean)));
  if (uniqueIds.length === 0) return map;

  const chunks = chunkArray(uniqueIds, 30);
  const path = 'providers';

  try {
    await Promise.all(
      chunks.map(async (chunk) => {
        const q = query(
          collection(db, path),
          where('profileStatus', '==', 'published'),
          where('providerId', 'in', chunk)
        );
        const snap = await getDocs(q);
        for (const docSnap of snap.docs) {
          const prov = docSnap.data() as ProviderProfile;
          map.set(prov.providerId, prov);
        }
      })
    );
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function canUseDirectServerSort(filters: SearchFilters): boolean {
  return (
    !filters.query.trim() &&
    !filters.location.trim() &&
    !(filters.city || '').trim() &&
    !filters.subcategory &&
    filters.maxPrice === null &&
    filters.sortBy !== 'price_low' &&
    filters.minRating === 0 &&
    !filters.weekendOnly &&
    !filters.emergencyOnly &&
    !(filters.category && filters.deliveryType)
  );
}

/**
 * Primary Firestore Provider Search & Discovery Engine.
 * - Uses direct Firestore indexed pushdown queries + `startAfter` cursor pagination when applicable.
 * - Seamlessly merges curated demonstration listings when `demoListingsEnabled` is active in PlatformSettings.
 */
export async function discoverProvidersFromFirestore(params: {
  filters: SearchFilters;
  pageSize: number;
  cursor?: QueryDocumentSnapshot | null;
}): Promise<ProviderDiscoveryResponse> {
  const { filters, pageSize, cursor } = params;
  const path = 'providers';
  const includeDemo = await shouldIncludeDemoListings();

  if (!includeDemo && canUseDirectServerSort(filters)) {
    const constraints: QueryConstraint[] = [where('profileStatus', '==', 'published')];
    if (filters.category) {
      constraints.push(where('categories', 'array-contains', filters.category));
    } else if (filters.deliveryType) {
      constraints.push(where('serviceDeliveryTypes', 'array-contains', filters.deliveryType));
    }
    if (filters.province) constraints.push(where('province', '==', filters.province));
    if (filters.providerType) constraints.push(where('providerType', '==', filters.providerType));
    if (filters.verifiedOnly) constraints.push(where('verificationStatus', '==', 'verified'));

    switch (filters.sortBy) {
      case 'highest_rated':
        constraints.push(orderBy('ratingAverage', 'desc'), orderBy(documentId(), 'asc'));
        break;
      case 'most_reviewed':
        constraints.push(orderBy('reviewCount', 'desc'), orderBy(documentId(), 'asc'));
        break;
      case 'newest':
        constraints.push(orderBy('createdAt', 'desc'), orderBy(documentId(), 'desc'));
        break;
      case 'relevance':
      default:
        constraints.push(
          orderBy('featured', 'desc'),
          orderBy('ratingAverage', 'desc'),
          orderBy(documentId(), 'asc')
        );
        break;
    }

    const pagedConstraints = [...constraints];
    if (cursor) pagedConstraints.push(startAfter(cursor));
    pagedConstraints.push(limit(pageSize + 1));

    try {
      const snap = await getDocs(query(collection(db, path), ...pagedConstraints));
      const hasMore = snap.docs.length > pageSize;
      const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
      const providers = pageDocs
        .map((d) => d.data() as ProviderProfile)
        .filter((p) => !p.isDemo);
      const servicesMap = await fetchPublishedServicesForProviders(
        providers.map((p) => p.providerId)
      );

      let totalEstimated: number | null = null;
      if (!cursor) {
        try {
          const countSnap = await getCountFromServer(query(collection(db, path), ...constraints));
          totalEstimated = countSnap.data().count;
        } catch {
          totalEstimated = null;
        }
      }

      const items: SearchResultItem[] = providers.map((prov) => {
        const svcs = (servicesMap.get(prov.providerId) || []).filter((s) => !s.isDemo);
        const minPrice = svcs.reduce<number | null>((acc, s) => {
          if (typeof s.price !== 'number' || s.price <= 0) return acc;
          return acc === null ? s.price : Math.min(acc, s.price);
        }, null);
        return {
          provider: prov,
          services: svcs,
          matchedServices: [],
          minPrice,
          relevance: (prov.featured ? 15 : 0) + (prov.verificationStatus === 'verified' ? 10 : 0),
        };
      });

      return {
        items,
        nextCursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
        hasMore,
        totalEstimated,
        queryMode: 'firestore_indexed',
      };
    } catch (error) {
      if (!isMissingIndexError(error)) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
      // Fall through gracefully to index-free Cloud Firestore cursor scan
    }
  }

  // Stage B: Index-free Cloud Firestore cursor scan + optional curated demo catalog merge
  try {
    const matchedAll: SearchResultItem[] = [];
    const seenProviderIds = new Set<string>();
    let scanCursor: QueryDocumentSnapshot | null = null;
    const BATCH_LIMIT = 80;
    const MAX_BATCHES = 4;

    for (let batchIdx = 0; batchIdx < MAX_BATCHES; batchIdx++) {
      const batchConstraints: QueryConstraint[] = [
        where('profileStatus', '==', 'published'),
        orderBy(documentId(), 'asc'),
      ];
      if (scanCursor) batchConstraints.push(startAfter(scanCursor));
      batchConstraints.push(limit(BATCH_LIMIT));

      const snap = await getDocs(query(collection(db, path), ...batchConstraints));
      if (snap.empty) break;

      const batchProviders = snap.docs.map((d) => d.data() as ProviderProfile);
      const servicesMap = await fetchPublishedServicesForProviders(
        batchProviders.map((p) => p.providerId)
      );

      for (const prov of batchProviders) {
        if (!includeDemo && prov.isDemo) continue;
        seenProviderIds.add(prov.providerId);
        const liveSvcs = (servicesMap.get(prov.providerId) || []).filter(
          (s) => includeDemo || !s.isDemo
        );
        const evaluated = evaluateProviderMatch(prov, liveSvcs, filters);
        if (evaluated) matchedAll.push(evaluated);
      }

      scanCursor = snap.docs[snap.docs.length - 1];
      if (snap.docs.length < BATCH_LIMIT) break;
    }

    if (includeDemo) {
      for (const demoProv of DEMO_PROVIDERS) {
        if (seenProviderIds.has(demoProv.providerId)) continue;
        const demoSvcs = DEMO_SERVICES.filter(
          (s) => s.providerId === demoProv.providerId
        );
        const evaluated = evaluateProviderMatch(demoProv, demoSvcs, filters);
        if (evaluated) matchedAll.push(evaluated);
      }
    }

    const sorted = sortSearchResults(matchedAll, filters.sortBy);
    return {
      items: sorted.slice(0, pageSize),
      allMatchedItems: sorted,
      nextCursor: null,
      hasMore: sorted.length > pageSize,
      totalEstimated: sorted.length,
      queryMode: 'firestore_cursor_scan',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Firestore Service Listing Search & Discovery Engine.
 * Queries live published service packages from Cloud Firestore (`services`) and merges curated demo services when enabled.
 */
export async function discoverServicesFromFirestore(params: {
  filters: SearchFilters;
  pageSize: number;
  cursor?: QueryDocumentSnapshot | null;
}): Promise<ServiceDiscoveryResponse> {
  const { filters, pageSize } = params;
  const path = 'services';
  const includeDemo = await shouldIncludeDemoListings();

  try {
    const matchedAll: ServiceSearchResultItem[] = [];
    const seenServiceIds = new Set<string>();
    const demoProviderLookup = new Map(DEMO_PROVIDERS.map((p) => [p.providerId, p]));
    let scanCursor: QueryDocumentSnapshot | null = null;
    const BATCH_LIMIT = 80;
    const MAX_BATCHES = 4;

    for (let batchIdx = 0; batchIdx < MAX_BATCHES; batchIdx++) {
      const batchConstraints: QueryConstraint[] = [
        where('status', '==', 'published'),
        orderBy(documentId(), 'asc'),
      ];
      if (scanCursor) batchConstraints.push(startAfter(scanCursor));
      batchConstraints.push(limit(BATCH_LIMIT));

      const snap = await getDocs(query(collection(db, path), ...batchConstraints));
      if (snap.empty) break;

      const batchServices = snap.docs
        .map((d) => d.data() as ServiceListing)
        .filter((s) => includeDemo || !s.isDemo);
      for (const s of batchServices) seenServiceIds.add(s.serviceId);

      const providerMap = await fetchPublishedProvidersByIds(
        batchServices.map((s) => s.providerId)
      );
      if (includeDemo) {
        for (const s of batchServices) {
          if (!providerMap.has(s.providerId)) {
            const fallbackProv = demoProviderLookup.get(s.providerId);
            if (fallbackProv) providerMap.set(s.providerId, fallbackProv);
          }
        }
      }

      const batchMatches = filterAndSortServiceResults(batchServices, providerMap, filters);
      matchedAll.push(...batchMatches);

      scanCursor = snap.docs[snap.docs.length - 1];
      if (snap.docs.length < BATCH_LIMIT) break;
    }

    if (includeDemo) {
      const remainingDemoServices = DEMO_SERVICES.filter(
        (s) => !seenServiceIds.has(s.serviceId)
      );
      if (remainingDemoServices.length > 0) {
        const demoMatches = filterAndSortServiceResults(
          remainingDemoServices,
          demoProviderLookup,
          filters
        );
        matchedAll.push(...demoMatches);
      }
    }

    // Re-sort combined batches using requested sortBy
    const finalMap = new Map<string, ProviderProfile>();
    for (const item of matchedAll) {
      if (item.provider) finalMap.set(item.provider.providerId, item.provider);
    }
    const sorted = filterAndSortServiceResults(
      matchedAll.map((m) => m.service),
      finalMap,
      filters
    );

    return {
      items: sorted.slice(0, pageSize),
      allMatchedItems: sorted,
      nextCursor: null,
      hasMore: sorted.length > pageSize,
      totalEstimated: sorted.length,
      queryMode: 'firestore_cursor_scan',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
