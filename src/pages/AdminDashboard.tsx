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
  revokeAdminAccess,
  saveCategory,
  savePlatformSettings,
  seedDefaultCategories,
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
    title: 'Administration · TAG',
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
    platformName: 'TAG',
    tagline: 'Find services. Connect. Get things done.',
    supportEmail: 'support@tagmarketplace.co.za',
    defaultCurrency: 'ZAR',
    supportedCountries: ['South Africa'],
    demoListingsEnabled: false,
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
        <h1 className="font-display text-2xl font-bold text-[#162D50]">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-[#5B6B82]">
          This workspace is restricted to server-authorised marketplace administrators.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block px-5 py-2.5 rounded-lg bg-[#162D50] text-white text-sm font-semibold"
        >
          Return Home
        </Link>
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
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E5EAF0]">
        <div>
          <p className="text-xs font-semibold text-[#0F766E]">Protected Console</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#162D50]">
            TAG Administration
          </h1>
        </div>
        <Link
          to="/dashboard"
          className="px-4 py-2 rounded-lg border border-[#E5EAF0] bg-white text-xs font-semibold text-[#162D50]"
        >
          Back to User Workspace
        </Link>
      </div>

      {notice && (
        <div
          role={notice.type === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mt-5 rounded-lg border px-4 py-2.5 text-xs font-medium ${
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
          className="lg:col-span-3 rounded-xl bg-white border border-[#E5EAF0] p-2 flex lg:flex-col gap-1 overflow-x-auto"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`lg:w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-[#162D50] text-white font-semibold'
                  : 'text-[#5B6B82] hover:bg-[#F7F9FC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </aside>

        <section className="lg:col-span-9">
          {loading ? (
            <div className="h-64 rounded-xl bg-white border border-[#E5EAF0] animate-pulse" />
          ) : tab === 'overview' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[
                { label: 'Registered Users', val: stats.users },
                { label: 'Provider Profiles', val: stats.providers },
                { label: 'Published Services', val: stats.services },
                { label: 'Enquiries', val: stats.enquiries },
                { label: 'Bookings', val: stats.bookings },
                { label: 'Open Reports', val: stats.openReports },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-white border border-[#E5EAF0] p-5">
                  <p className="text-xs text-[#5B6B82]">{item.label}</p>
                  <p className="mt-2 font-mono tabular-nums text-3xl font-bold text-[#162D50]">
                    {item.val}
                  </p>
                </div>
              ))}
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
                className="w-full px-4 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
              />
              <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
                {filteredUsers.map((u) => (
                  <div key={u.uid} className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#172337]">{u.fullName}</p>
                      <p className="text-xs text-[#5B6B82]">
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
                      className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold cursor-pointer"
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
                className="rounded-xl bg-white border border-[#E5EAF0] p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-[#162D50]">
                  Grant Administrator Access
                </h2>
                <p className="text-xs text-[#5B6B82]">
                  Add a user&apos;s Firebase UID and verified email to grant console and moderation permissions via Firestore `/admins/&#123;uid&#125;`.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="admin-grant-uid" className="block text-xs font-semibold text-[#172337] mb-1">
                      Firebase User UID
                    </label>
                    <input
                      id="admin-grant-uid"
                      required
                      value={newAdminUid}
                      onChange={(e) => setNewAdminUid(e.target.value)}
                      placeholder="Firebase User UID"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-grant-email" className="block text-xs font-semibold text-[#172337] mb-1">
                      Admin Email
                    </label>
                    <input
                      id="admin-grant-email"
                      type="email"
                      required
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="user@domain.co.za"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#162D50] text-white text-xs font-semibold cursor-pointer"
                >
                  Grant Admin Access
                </button>
              </form>

              <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
                {admins.length === 0 ? (
                  <p className="p-6 text-sm text-[#5B6B82]">
                    No additional `/admins` documents created yet. Bootstrap administrator access remains active.
                  </p>
                ) : (
                  admins.map((adm) => (
                    <div
                      key={adm.uid}
                      className="p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold text-sm text-[#172337]">{adm.email}</p>
                        <p className="text-xs text-[#5B6B82] font-mono">UID: {adm.uid}</p>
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
                          className="px-3 py-1.5 rounded-lg border border-[#D9534F]/40 text-xs font-semibold text-[#D9534F] cursor-pointer"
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
            <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
              {subscriptions.length === 0 ? (
                <p className="p-8 text-sm text-[#5B6B82]">
                  No provider subscription records recorded yet.
                </p>
              ) : (
                subscriptions.map((sub) => (
                  <div
                    key={sub.subscriptionId}
                    className="p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-sm text-[#172337] capitalize">
                        {sub.plan} Plan · {sub.status.replace('_', ' ')}
                      </p>
                      <p className="text-xs text-[#5B6B82] font-mono">
                        Provider: {sub.providerId} · Owner: {sub.ownerUid}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'reports' ? (
            <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
              {reports.length === 0 ? (
                <p className="p-8 text-sm text-[#5B6B82]">No safety reports submitted.</p>
              ) : (
                reports.map((rep) => (
                  <div key={rep.reportId} className="p-5 flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#D9534F] uppercase">
                        {rep.targetType} · {rep.status}
                      </p>
                      <p className="font-semibold text-sm text-[#172337] mt-1">{rep.reason}</p>
                      <p className="text-xs text-[#5B6B82] mt-1">{rep.description}</p>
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
                            className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold cursor-pointer"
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
                          className="px-3 py-1.5 rounded-lg bg-[#21865A] text-white text-xs font-semibold cursor-pointer"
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
                          className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold cursor-pointer"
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
            <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
              {reviews.length === 0 ? (
                <p className="p-8 text-sm text-[#5B6B82]">No customer reviews recorded yet.</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.reviewId} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#172337]">
                        {r.customerName} · {r.rating}/5 · Status: {r.status}
                      </p>
                      <p className="text-sm text-[#5B6B82] mt-1">{r.comment}</p>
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
                      className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold cursor-pointer"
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
              className="rounded-xl bg-white border border-[#E5EAF0] p-6 space-y-4 max-w-xl"
            >
              <h2 className="font-display text-lg font-bold text-[#162D50]">
                Platform Settings
              </h2>
              <div>
                <label htmlFor="admin-platform-name" className="block text-xs font-semibold text-[#172337] mb-1">
                  Platform Name
                </label>
                <input
                  id="admin-platform-name"
                  value={settings.platformName}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, platformName: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
              <div>
                <label htmlFor="admin-platform-tagline" className="block text-xs font-semibold text-[#172337] mb-1">
                  Marketplace Tagline
                </label>
                <input
                  id="admin-platform-tagline"
                  value={settings.tagline}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, tagline: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="admin-support-email" className="block text-xs font-semibold text-[#172337] mb-1">
                    Support Email
                  </label>
                  <input
                    id="admin-support-email"
                    type="email"
                    value={settings.supportEmail}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, supportEmail: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="admin-default-currency" className="block text-xs font-semibold text-[#172337] mb-1">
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
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="admin-supported-countries" className="block text-xs font-semibold text-[#172337] mb-1">
                  Supported Countries (comma-separated)
                </label>
                <input
                  id="admin-supported-countries"
                  value={countriesText}
                  onChange={(e) => setCountriesText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
              <label className="flex items-center gap-2.5 text-sm text-[#172337] cursor-pointer pt-2">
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
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#162D50] text-white text-sm font-semibold cursor-pointer"
              >
                Save Platform Settings
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
