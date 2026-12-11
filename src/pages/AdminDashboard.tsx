import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminCategoriesPanel } from '../components/admin/AdminCategoriesPanel';
import { AdminProvidersPanel } from '../components/admin/AdminProvidersPanel';
import { AdminServicesPanel } from '../components/admin/AdminServicesPanel';
import { FirebaseDiagnosticsPanel } from '../components/admin/FirebaseDiagnosticsPanel';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import {
  adminFetchAllReviews,
  adminFetchOverviewStats,
  adminResolveReport,
  adminUpdateProviderModeration,
  adminUpdateReviewStatus,
  adminUpdateServiceStatus,
  adminUpdateUserStatus,
  fetchAdminReports,
  fetchAdmins,
  fetchAdminUsers,
  fetchAllProvidersForAdmin,
  fetchAllServicesForAdmin,
  fetchAllSubscriptionsForAdmin,
  fetchAllVerificationDossiers,
  fetchCategories,
  fetchPlatformSettings,
  grantAdminAccess,
  removeDemoCatalogFromFirestore,
  revokeAdminAccess,
  saveCategory,
  savePlatformSettings,
  seedDefaultCategories,
  seedDemoCatalogToFirestore,
} from '../services/marketplaceService';
import {
  AdminRecord,
  Category,
  PlatformSettings,
  ProviderProfile,
  ReportItem,
  Review,
  ServiceListing,
  SubscriptionRecord,
  UserProfile,
  VerificationSubmission,
} from '../types/marketplace';

type AdminTab =
  | 'overview'
  | 'providers'
  | 'services'
  | 'categories'
  | 'users'
  | 'admins'
  | 'subscriptions'
  | 'reports'
  | 'reviews'
  | 'diagnostics'
  | 'settings';

export function AdminDashboard() {
  const { user, isAdmin } = useAuth();
  const { refreshMarketplace } = useMarketplace();

  useDocumentMeta({
    title: 'Administration · TAG ME',
    noindex: true,
  });

  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState({
    users: 0,
    providers: 0,
    services: 0,
    enquiries: 0,
    bookings: 0,
    openReports: 0,
  });
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [dossiers, setDossiers] = useState<VerificationSubmission[]>([]);
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>({
    platformName: 'TAG ME',
    tagline: 'Find services. Connect. Get things done.',
    supportEmail: 'support@tagmarketplace.co.za',
    defaultCurrency: 'ZAR',
    supportedCountries: ['South Africa'],
    demoListingsEnabled: true,
  });
  const [countriesText, setCountriesText] = useState('South Africa');

  const [userSearch, setUserSearch] = useState('');
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAdmin = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [ov, us, pr, dos, svcs, cats, adms, subs, reps, revs, cfg] = await Promise.all([
        adminFetchOverviewStats().catch(() => ({
          users: 0,
          providers: 0,
          services: 0,
          enquiries: 0,
          bookings: 0,
          openReports: 0,
        })),
        fetchAdminUsers().catch(() => []),
        fetchAllProvidersForAdmin().catch(() => []),
        fetchAllVerificationDossiers().catch(() => []),
        fetchAllServicesForAdmin(100).catch(() => []),
        fetchCategories(true).catch(() => []),
        fetchAdmins().catch(() => []),
        fetchAllSubscriptionsForAdmin().catch(() => []),
        fetchAdminReports().catch(() => []),
        adminFetchAllReviews().catch(() => []),
        fetchPlatformSettings(),
      ]);
      setStats(ov);
      setUsers(us);
      setProviders(pr);
      setDossiers(dos);
      setServices(svcs);
      setCategories(cats);
      setAdmins(adms);
      setSubscriptions(subs);
      setReports(reps);
      setReviews(revs);
      setSettings(cfg);
      setCountriesText((cfg.supportedCountries || ['South Africa']).join(', '));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="apple-card p-8 tag-animate-fade-up">
          <h1 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-[#6E6E73]">
            This workspace is restricted to server-authorised marketplace administrators.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block px-6 py-3 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold transition-colors"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setNotice(null);
    try {
      await fn();
      setNotice({ type: 'ok', text: successText });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action could not be completed.',
      });
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const countries = countriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await runAction(async () => {
      await savePlatformSettings({
        ...settings,
        supportedCountries: countries.length > 0 ? countries : ['South Africa'],
      });
      await refreshMarketplace();
    }, 'Platform settings updated.');
  };

  const handleGrantAdmin = async (e: FormEvent) => {
    e.preventDefault();
    await runAction(async () => {
      await grantAdminAccess(newAdminUid, newAdminEmail);
      setNewAdminUid('');
      setNewAdminEmail('');
      await loadAdmin();
    }, 'Administrator access granted.');
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const TABS: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'providers', label: 'Providers & Verification' },
    { id: 'services', label: 'Services Moderation' },
    { id: 'categories', label: 'Categories' },
    { id: 'users', label: 'User Management' },
    { id: 'admins', label: 'Admins Registry' },
    { id: 'subscriptions', label: 'Subscriptions' },
    { id: 'reports', label: `Reports (${stats.openReports})` },
    { id: 'reviews', label: 'Review Moderation' },
    { id: 'diagnostics', label: 'Firebase Persistence' },
    { id: 'settings', label: 'Platform Settings' },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 tag-animate-fade-up">
      <div className="apple-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0066CC]">
            Protected Console
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#1D1D1F]">
            TAG ME Administration
          </h1>
        </div>
        <Link
          to="/dashboard"
          className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] transition-colors"
        >
          Back to User Workspace
        </Link>
      </div>

      {notice && (
        <div
          role={notice.type === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mt-5 rounded-2xl border px-4 py-3 text-xs font-medium ${
            notice.type === 'ok'
              ? 'bg-[#EAF6F0] border-[#21865A]/25 text-[#21865A]'
              : 'bg-[#FDF0EF] border-[#D9534F]/25 text-[#D9534F]'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside
          role="tablist"
          aria-label="Administration sections"
          className="lg:col-span-3 apple-card p-2.5 flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`lg:w-full text-left px-4 py-2.5 rounded-full text-sm font-medium cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                tab === t.id
                  ? 'bg-[#1D1D1F] text-white font-semibold shadow-sm'
                  : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </aside>

        <section className="lg:col-span-9">
          {loading ? (
            <div className="h-64 apple-card animate-pulse" />
          ) : tab === 'overview' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Registered Users', val: stats.users },
                  { label: 'Provider Profiles', val: stats.providers },
                  { label: 'Published Services', val: stats.services },
                  { label: 'Enquiries', val: stats.enquiries },
                  { label: 'Bookings', val: stats.bookings },
                  { label: 'Open Reports', val: stats.openReports },
                ].map((item) => (
                  <div key={item.label} className="apple-card apple-card-hover p-5">
                    <p className="text-xs font-medium text-[#6E6E73]">{item.label}</p>
                    <p className="mt-2 font-mono tabular-nums text-3xl font-bold text-[#1D1D1F]">
                      {item.val}
                    </p>
                  </div>
                ))}
              </div>

              <div className="apple-card p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="max-w-lg">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#0066CC]">
                    Marketplace Demo Catalog
                  </p>
                  <h2 className="mt-1 font-display text-lg font-bold text-[#1D1D1F]">
                    36 Demo Businesses · 72 Service Packages
                  </h2>
                  <p className="mt-1 text-xs text-[#6E6E73]">
                    3 businesses populated across all 12 categories. Sync them directly into Cloud Firestore or remove them cleanly before production launch.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(async () => {
                        const res = await seedDemoCatalogToFirestore();
                        await loadAdmin();
                        await refreshMarketplace();
                        void res;
                      }, 'All 36 demo businesses and 72 service packages synced to Cloud Firestore.')
                    }
                    className="px-4 py-2 rounded-full bg-[#0B0F17] hover:bg-[#0066CC] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Sync 36 Demo Businesses to Firestore
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(async () => {
                        await removeDemoCatalogFromFirestore();
                        await loadAdmin();
                        await refreshMarketplace();
                      }, 'Demo businesses removed from Cloud Firestore and demo mode disabled.')
                    }
                    className="px-4 py-2 rounded-full border border-[#D9534F]/40 text-xs font-semibold text-[#D9534F] hover:bg-[#FDF0EF] cursor-pointer transition-colors"
                  >
                    Remove Demo Listings
                  </button>
                </div>
              </div>
            </div>
          ) : tab === 'providers' ? (
            <AdminProvidersPanel
              providers={providers}
              dossiers={dossiers}
              onModerate={(provider, updates, reviewNote) =>
                runAction(async () => {
                  await adminUpdateProviderModeration(provider, updates, reviewNote);
                  await loadAdmin();
                  await refreshMarketplace();
                }, `Updated moderation status for ${provider.displayName}.`)
              }
            />
          ) : tab === 'services' ? (
            <AdminServicesPanel
              services={services}
              onUpdateStatus={(serviceId, status) =>
                runAction(async () => {
                  await adminUpdateServiceStatus(serviceId, status);
                  await loadAdmin();
                  await refreshMarketplace();
                }, `Service listing status changed to ${status}.`)
              }
            />
          ) : tab === 'categories' ? (
            <AdminCategoriesPanel
              categories={categories}
              onSaveCategory={(cat, isNew) =>
                runAction(async () => {
                  await saveCategory(cat, isNew);
                  await loadAdmin();
                  await refreshMarketplace();
                }, isNew ? `Category "${cat.name}" created.` : `Category "${cat.name}" updated.`)
              }
              onSeedDefaults={() =>
                runAction(async () => {
                  await seedDefaultCategories();
                  await loadAdmin();
                  await refreshMarketplace();
                }, 'Default 12 categories synced to Firestore.')
              }
            />
          ) : tab === 'users' ? (
            <div className="space-y-4">
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name, email, or role..."
                className="w-full px-5 py-3 rounded-full bg-white border border-black/[0.08] text-sm shadow-sm focus:outline-none focus:border-[#0066CC]"
              />
              <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
                {filteredUsers.map((u) => (
                  <div key={u.uid} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#1D1D1F]">{u.fullName}</p>
                      <p className="text-xs text-[#6E6E73]">
                        {u.email} · Role: {u.role} · Status: {u.accountStatus} · UID:{' '}
                        <span className="font-mono">{u.uid}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await adminUpdateUserStatus(
                            u.uid,
                            u.accountStatus === 'active' ? 'suspended' : 'active'
                          );
                          await loadAdmin();
                        }, `Account status updated for ${u.fullName}.`)
                      }
                      className="px-4 py-1.5 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] cursor-pointer transition-colors"
                    >
                      {u.accountStatus === 'active' ? 'Suspend User' : 'Restore User'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'admins' ? (
            <div className="space-y-6">
              <form
                onSubmit={handleGrantAdmin}
                className="apple-card p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
                  Grant Administrator Access
                </h2>
                <p className="text-xs text-[#6E6E73]">
                  Add a user&apos;s Firebase UID and verified email to grant console and moderation permissions via Firestore `/admins/&#123;uid&#125;`.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="admin-grant-uid" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                      Firebase User UID
                    </label>
                    <input
                      id="admin-grant-uid"
                      required
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      placeholder="Firebase User UID"
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono focus:bg-white focus:outline-none focus:border-[#0066CC]"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-grant-email" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                      Admin Email
                    </label>
                    <input
                      id="admin-grant-email"
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="user@domain.co.za"
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Grant Admin Access
                </button>
              </form>

              <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
                {admins.length === 0 ? (
                  <p className="p-6 text-sm text-[#6E6E73]">
                    No additional `/admins` documents created yet. Bootstrap administrator access remains active.
                  </p>
                ) : (
                  admins.map((adm) => (
                    <div
                      key={adm.uid}
                      className="p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold text-sm text-[#1D1D1F]">{adm.email}</p>
                        <p className="text-xs text-[#6E6E73] font-mono">UID: {adm.uid}</p>
                      </div>
                      {adm.uid !== user.uid && (
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await revokeAdminAccess(adm.uid);
                              await loadAdmin();
                            }, `Revoked admin access for ${adm.email}.`)
                          }
                          className="px-4 py-1.5 rounded-full border border-[#D9534F]/40 text-xs font-semibold text-[#D9534F] hover:bg-[#FDF0EF] cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : tab === 'subscriptions' ? (
            <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
              {subscriptions.length === 0 ? (
                <p className="p-8 text-sm text-[#6E6E73]">
                  No provider subscription records recorded yet.
                </p>
              ) : (
                subscriptions.map((sub) => (
                  <div
                    key={sub.subscriptionId}
                    className="p-5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-sm text-[#1D1D1F] capitalize">
                        {sub.plan} Plan · {sub.status.replace('_', ' ')}
                      </p>
                      <p className="text-xs text-[#6E6E73] font-mono">
                        Provider: {sub.providerId} · Owner: {sub.ownerUid}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'reports' ? (
            <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
              {reports.length === 0 ? (
                <p className="p-8 text-sm text-[#6E6E73]">No safety reports submitted.</p>
              ) : (
                reports.map((rep) => (
                  <div key={rep.reportId} className="p-5 flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#D9534F] uppercase">
                        {rep.targetType} · {rep.status}
                      </p>
                      <p className="font-semibold text-sm text-[#1D1D1F] mt-1">{rep.reason}</p>
                      <p className="text-xs text-[#6E6E73] mt-1">{rep.description}</p>
                    </div>
                    {(rep.status === 'open' || rep.status === 'investigating') && (
                      <div className="flex flex-wrap gap-2">
                        {rep.status === 'open' && (
                          <button
                            type="button"
                            onClick={() =>
                              void runAction(async () => {
                                await adminResolveReport(
                                  rep.reportId,
                                  'investigating',
                                  'Under review by moderation'
                                );
                                await loadAdmin();
                              }, 'Report marked as investigating.')
                            }
                            className="px-4 py-1.5 rounded-full border border-black/[0.1] bg-[#F5F5F7] text-xs font-semibold cursor-pointer"
                          >
                            Investigate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await adminResolveReport(rep.reportId, 'resolved', 'Reviewed by admin');
                              await loadAdmin();
                            }, 'Report marked as resolved.')
                          }
                          className="px-4 py-1.5 rounded-full bg-[#21865A] text-white text-xs font-semibold cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await adminResolveReport(
                                rep.reportId,
                                'dismissed',
                                'No policy breach'
                              );
                              await loadAdmin();
                            }, 'Report dismissed.')
                          }
                          className="px-4 py-1.5 rounded-full border border-black/[0.1] text-xs font-semibold cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : tab === 'reviews' ? (
            <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
              {reviews.length === 0 ? (
                <p className="p-8 text-sm text-[#6E6E73]">No customer reviews recorded yet.</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.reviewId} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#1D1D1F]">
                        {r.customerName} · {r.rating}/5 · Status: {r.status}
                      </p>
                      <p className="text-sm text-[#6E6E73] mt-1">{r.comment}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await adminUpdateReviewStatus(
                            r.reviewId,
                            r.status === 'published' ? 'hidden' : 'published'
                          );
                          await loadAdmin();
                        }, `Updated review visibility for ${r.customerName}.`)
                      }
                      className="px-4 py-1.5 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold cursor-pointer"
                    >
                      {r.status === 'published' ? 'Hide Review' : 'Restore Review'}
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'diagnostics' ? (
            <FirebaseDiagnosticsPanel />
          ) : (
            <form
              onSubmit={handleSaveSettings}
              className="apple-card p-6 sm:p-8 space-y-4 max-w-xl"
            >
              <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
                Platform Settings
              </h2>
              <div>
                <label htmlFor="admin-platform-name" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                  Platform Name
                </label>
                <input
                  id="admin-platform-name"
                  value={settings.platformName}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, platformName: e.target.value }))
                  }
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
              <div>
                <label htmlFor="admin-platform-tagline" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                  Marketplace Tagline
                </label>
                <input
                  id="admin-platform-tagline"
                  value={settings.tagline}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, tagline: e.target.value }))
                  }
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-support-email" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                    Support Email
                  </label>
                  <input
                    id="admin-support-email"
                    type="email"
                    value={settings.supportEmail}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, supportEmail: e.target.value }))
                    }
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-default-currency" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                    Default Currency
                  </label>
                  <input
                    id="admin-default-currency"
                    value={settings.defaultCurrency}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        defaultCurrency: e.target.value.toUpperCase().slice(0, 6),
                      }))
                    }
                    className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono focus:bg-white focus:outline-none focus:border-[#0066CC]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="admin-supported-countries" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                  Supported Countries (comma-separated)
                </label>
                <input
                  id="admin-supported-countries"
                  value={countriesText}
                  onChange={(e) => setCountriesText(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm text-[#1D1D1F] cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={settings.demoListingsEnabled}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      demoListingsEnabled: e.target.checked,
                    }))
                  }
                />
                <span>
                  Show isolated Demonstration Listings in public search (turn off before production launch)
                </span>
              </label>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  Save Platform Settings
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      await seedDemoCatalogToFirestore();
                      await loadAdmin();
                      await refreshMarketplace();
                    }, 'All 36 demo businesses and 72 service packages synced to Cloud Firestore.')
                  }
                  className="px-5 py-2.5 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] cursor-pointer transition-colors"
                >
                  Sync 36 Demo Businesses
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
