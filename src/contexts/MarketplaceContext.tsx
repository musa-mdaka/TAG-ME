import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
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
    platformName: 'TAG',
    tagline: 'Find services. Connect. Get things done.',
    supportEmail: 'support@tagmarketplace.co.za',
    defaultCurrency: 'ZAR',
    supportedCountries: ['South Africa'],
    demoListingsEnabled: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshMarketplace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [provs, svcs, counts, cfg] = await Promise.all([
        fetchPublishedProviders(60),
        fetchPublishedServices(100),
        fetchPublishedCatalogCounts().catch(() => ({ providerCount: 0, serviceCount: 0 })),
        fetchPlatformSettings(),
      ]);
      setProviders(provs);
      setServices(svcs);
      setProviderCount(counts.providerCount || provs.length);
      setServiceCount(counts.serviceCount || svcs.length);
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
