import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { DEMO_PROVIDERS, DEMO_SERVICES } from '../data/demoCatalog';
import {
  fetchPublishedCatalogCounts,
  subscribeActiveCategories,
} from '../services/discoveryService';
import {
  fetchPlatformSettings,
  fetchPublishedProviders,
  fetchPublishedServices,
} from '../services/marketplaceService';
import {
  Category,
  PlatformSettings,
  ProviderProfile,
  ServiceListing,
} from '../types/marketplace';

interface MarketplaceContextValue {
  categories: Category[];
  providers: ProviderProfile[];
  services: ServiceListing[];
  providerCount: number;
  serviceCount: number;
  settings: PlatformSettings;
  loading: boolean;
  error: string | null;
  refreshMarketplace: () => Promise<void>;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [providerCount, setProviderCount] = useState(0);
  const [serviceCount, setServiceCount] = useState(0);
  const [settings, setSettings] = useState<PlatformSettings>({
    platformName: 'TAG ME',
    tagline: 'Find services. Connect. Get things done.',
    supportEmail: 'support@tagmarketplace.co.za',
    defaultCurrency: 'ZAR',
    supportedCountries: ['South Africa'],
    demoListingsEnabled: true,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshMarketplace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [provs, svcs, counts, cfg] = await Promise.all([
        fetchPublishedProviders(80),
        fetchPublishedServices(140),
        fetchPublishedCatalogCounts().catch(() => ({ providerCount: 0, serviceCount: 0 })),
        fetchPlatformSettings(),
      ]);

      let mergedProviders = provs;
      let mergedServices = svcs;

      if (cfg.demoListingsEnabled) {
        const liveProvIds = new Set(provs.map((p) => p.providerId));
        const liveSvcIds = new Set(svcs.map((s) => s.serviceId));
        mergedProviders = [
          ...provs,
          ...DEMO_PROVIDERS.filter((d) => !liveProvIds.has(d.providerId)),
        ];
        mergedServices = [
          ...svcs,
          ...DEMO_SERVICES.filter((d) => !liveSvcIds.has(d.serviceId)),
        ];
      } else {
        mergedProviders = provs.filter((p) => !p.isDemo);
        mergedServices = svcs.filter((s) => !s.isDemo);
      }

      setProviders(mergedProviders);
      setServices(mergedServices);
      setProviderCount(
        cfg.demoListingsEnabled
          ? Math.max(counts.providerCount, mergedProviders.length)
          : counts.providerCount || mergedProviders.length
      );
      setServiceCount(
        cfg.demoListingsEnabled
          ? Math.max(counts.serviceCount, mergedServices.length)
          : counts.serviceCount || mergedServices.length
      );
      setSettings(cfg);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load marketplace data from Cloud Firestore.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeActiveCategories(
      (cats) => setCategories(cats),
      (err) => setError(err.message)
    );
    void refreshMarketplace();
    return () => unsubscribe();
  }, [refreshMarketplace]);

  return (
    <MarketplaceContext.Provider
      value={{
        categories,
        providers,
        services,
        providerCount,
        serviceCount,
        settings,
        loading,
        error,
        refreshMarketplace,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace(): MarketplaceContextValue {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used inside MarketplaceProvider');
  return ctx;
}
