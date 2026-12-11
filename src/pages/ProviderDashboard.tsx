import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  Bell,
  Briefcase,
  CalendarClock,
  CheckCheck,
  CreditCard,
  FileText,
  Images,
  LayoutDashboard,
  MessageSquare,
  Search,
  Star,
  Store,
  Users,
} from 'lucide-react';
import { BookingList } from '../components/dashboard/BookingList';
import { EnquiryList } from '../components/dashboard/EnquiryList';
import { QuotationList } from '../components/dashboard/QuotationList';
import { MessagingPanel } from '../components/messaging/MessagingPanel';
import { ProviderAnalyticsPanel } from '../components/provider/ProviderAnalyticsPanel';
import { ProviderPortfolioPanel } from '../components/provider/ProviderPortfolioPanel';
import { ProviderProfilePanel } from '../components/provider/ProviderProfilePanel';
import { ProviderServicesPanel } from '../components/provider/ProviderServicesPanel';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { db } from '../firebase/config';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import {
  fetchBookingsForRole,
  fetchConversationsForRole,
  fetchEnquiriesForRole,
  fetchMyProviderProfile,
  fetchProviderAnalytics,
  fetchQuotationsForRole,
  fetchReviewsForProvider,
  fetchServicesByProvider,
  fetchUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  replyToReview,
  respondToQuotation,
  saveDemoSubscription,
  sendDirectQuotation,
  updateBookingStatus,
  updateEnquiryByProvider,
  updateProviderProfileStatus,
  updateQuotationStatusByProvider,
} from '../services/marketplaceService';
import {
  paystackAdapterPlaceholder,
  SUBSCRIPTION_PLANS,
} from '../services/paymentGateway';
import {
  computeProviderAnalyticsSummary,
  extractTimestampMs,
} from '../services/providerAnalyticsService';
import {
  AnalyticsEvent,
  AppNotification,
  Booking,
  BookingStatus,
  Conversation,
  Enquiry,
  EnquiryStatus,
  PlanTier,
  ProviderProfile,
  Quotation,
  QuotationStatus,
  Review,
  ServiceListing,
} from '../types/marketplace';
import { formatTimestamp } from '../utils/formatters';

type ProviderTab =
  | 'overview'
  | 'profile'
  | 'portfolio'
  | 'services'
  | 'enquiries'
  | 'quotations'
  | 'bookings'
  | 'messages'
  | 'reviews'
  | 'notifications'
  | 'analytics'
  | 'subscription';

const VALID_TABS: ProviderTab[] = [
  'overview',
  'profile',
  'portfolio',
  'services',
  'enquiries',
  'quotations',
  'bookings',
  'messages',
  'reviews',
  'notifications',
  'analytics',
  'subscription',
];

function notificationTargetTab(type: AppNotification['type']): ProviderTab {
  switch (type) {
    case 'enquiry':
      return 'enquiries';
    case 'quotation':
      return 'quotations';
    case 'booking':
      return 'bookings';
    case 'review':
      return 'reviews';
    case 'message':
      return 'messages';
    case 'verification':
    default:
      return 'profile';
  }
}

export function ProviderDashboard() {
  useDocumentMeta({
    title: 'Provider Business Dashboard · TAG ME',
    noindex: true,
  });

  const { authReady, user, isSuspended, signOut } = useAuth();
  const { categories, refreshMarketplace } = useMarketplace();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramTab = searchParams.get('tab') as ProviderTab | null;
  const activeTab: ProviderTab =
    paramTab && VALID_TABS.includes(paramTab) ? paramTab : 'overview';

  const setTab = useCallback(
    (next: ProviderTab) => {
      setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });
    },
    [setSearchParams]
  );

  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters for operational queues
  const [enquiryFilter, setEnquiryFilter] = useState<'all' | EnquiryStatus>('all');
  const [enquirySearch, setEnquirySearch] = useState('');
  const [quoteFilter, setQuoteFilter] = useState<'all' | QuotationStatus>('all');
  const [quoteSearch, setQuoteSearch] = useState('');
  const [bookingFilter, setBookingFilter] = useState<'all' | BookingStatus>('all');
  const [bookingSearch, setBookingSearch] = useState('');

  // Quote proposal / direct enquiry-to-quote composer state
  const [quoteTarget, setQuoteTarget] = useState<Quotation | null>(null);
  const [directQuoteEnquiry, setDirectQuoteEnquiry] = useState<Enquiry | null>(null);
  const [qServiceTitle, setQServiceTitle] = useState('');
  const [qAmount, setQAmount] = useState('850');
  const [qDesc, setQDesc] = useState('');
  const [qIncluded, setQIncluded] = useState('');
  const [qTimeline, setQTimeline] = useState('Within 2 business days');
  const [qExpiry, setQExpiry] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [sendingQuote, setSendingQuote] = useState(false);

  // Review reply state
  const [reviewReplyDrafts, setReviewReplyDrafts] = useState<Record<string, string>>({});
  const [togglingVisibility, setTogglingVisibility] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const prov = await fetchMyProviderProfile(user.uid);
      setProvider(prov);
      if (prov) {
        const [svcs, enqs, quos, bks, revs, evts] = await Promise.all([
          fetchServicesByProvider(prov.providerId, true).catch(() => []),
          fetchEnquiriesForRole(user.uid, 'provider').catch(() => []),
          fetchQuotationsForRole(user.uid, 'provider').catch(() => []),
          fetchBookingsForRole(user.uid, 'provider').catch(() => []),
          fetchReviewsForProvider(prov.providerId).catch(() => []),
          fetchProviderAnalytics(user.uid).catch(() => []),
        ]);
        setServices(svcs);
        setEnquiries(enqs);
        setQuotations(quos);
        setBookings(bks);
        setReviews(revs);
        setAnalytics(evts);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Real-time conversations stream for provider workspace
  useEffect(() => {
    if (!authReady || !user) {
      setConversations([]);
      return;
    }
    const convQuery = query(
      collection(db, 'conversations'),
      where('providerOwnerUid', '==', user.uid),
      limit(30)
    );
    const unsub = onSnapshot(
      convQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as Conversation);
        items.sort(
          (a, b) =>
            extractTimestampMs(b.lastMessageAt) - extractTimestampMs(a.lastMessageAt)
        );
        setConversations(items);
      },
      () => {
        void fetchConversationsForRole(user.uid, 'provider')
          .then(setConversations)
          .catch(() => {});
      }
    );
    return unsub;
  }, [authReady, user]);

  // Real-time notifications stream for provider workspace
  useEffect(() => {
    if (!authReady || !user) {
      setNotifications([]);
      return;
    }
    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      limit(50)
    );
    const unsub = onSnapshot(
      notifQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as AppNotification);
        items.sort(
          (a, b) => extractTimestampMs(b.createdAt) - extractTimestampMs(a.createdAt)
        );
        setNotifications(items);
      },
      () => {
        void fetchUserNotifications(user.uid)
          .then(setNotifications)
          .catch(() => {});
      }
    );
    return unsub;
  }, [authReady, user]);

  const summary = useMemo(
    () =>
      computeProviderAnalyticsSummary({
        events: analytics,
        enquiries,
        quotations,
        bookings,
        reviews,
        services,
      }),
    [analytics, enquiries, quotations, bookings, reviews, services]
  );

  const filteredEnquiries = useMemo(() => {
    const q = enquirySearch.trim().toLowerCase();
    return enquiries.filter((item) => {
      if (enquiryFilter !== 'all' && item.status !== enquiryFilter) return false;
      if (!q) return true;
      return (
        item.subject.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [enquiries, enquiryFilter, enquirySearch]);

  const filteredQuotations = useMemo(() => {
    const q = quoteSearch.trim().toLowerCase();
    return quotations.filter((item) => {
      if (quoteFilter !== 'all' && item.status !== quoteFilter) return false;
      if (!q) return true;
      return (
        item.serviceTitle.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [quotations, quoteFilter, quoteSearch]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((item) => {
      if (bookingFilter !== 'all' && item.status !== bookingFilter) return false;
      if (!q) return true;
      return (
        item.serviceTitle.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.dateStr.includes(q)
      );
    });
  }, [bookings, bookingFilter, bookingSearch]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="apple-card p-8 tag-animate-fade-up">
          <h1 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Sign in to open Provider Dashboard
          </h1>
          <Link
            to="/login"
            className="mt-5 inline-block px-6 py-3 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold transition-colors"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (!loading && !provider) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="apple-card p-8 tag-animate-fade-up">
          <h1 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Complete Your Provider Storefront
          </h1>
          <p className="mt-2 text-sm text-[#6E6E73]">
            You do not have a provider profile yet. Complete onboarding to list services and receive enquiries.
          </p>
          <Link
            to="/become-provider"
            className="mt-6 inline-block px-6 py-3 rounded-full bg-[#0066CC] hover:bg-[#0052A3] text-white text-sm font-semibold transition-colors"
          >
            Start Provider Onboarding
          </Link>
        </div>
      </div>
    );
  }

  const refreshAll = async (successMessage?: string) => {
    if (successMessage) setNotice({ type: 'ok', text: successMessage });
    await loadDashboard();
    await refreshMarketplace();
  };

  const handleToggleStorefrontVisibility = async () => {
    if (!provider || isSuspended || provider.profileStatus === 'suspended') return;
    setNotice(null);
    setTogglingVisibility(true);
    try {
      const nextStatus = provider.profileStatus === 'published' ? 'draft' : 'published';
      await updateProviderProfileStatus(provider.providerId, nextStatus);
      await refreshAll(
        nextStatus === 'published'
          ? 'Storefront is now live in TAG ME Search.'
          : 'Storefront switched to Draft mode.'
      );
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to change visibility.',
      });
    } finally {
      setTogglingVisibility(false);
    }
  };

  const openQuoteForExistingRequest = (quote: Quotation) => {
    setDirectQuoteEnquiry(null);
    setQuoteTarget(quote);
    setQServiceTitle(quote.serviceTitle);
    setQAmount(quote.amount > 0 ? String(quote.amount) : '850');
    setQDesc(quote.description);
    setQIncluded(quote.includedItems || '');
    setQTimeline(quote.estimatedTimeline || 'Within 2 business days');
    if (quote.expiryDate) setQExpiry(quote.expiryDate);
    setTab('quotations');
  };

  const openDirectQuoteFromEnquiry = (enquiry: Enquiry) => {
    setQuoteTarget(null);
    setDirectQuoteEnquiry(enquiry);
    setQServiceTitle(enquiry.serviceTitle || enquiry.subject);
    setQAmount('850');
    setQDesc(enquiry.description);
    setQIncluded('');
    setQTimeline('Within 2 business days');
    setTab('quotations');
  };

  const handleSubmitQuoteComposer = async (e: FormEvent) => {
    e.preventDefault();
    if (!provider || (!quoteTarget && !directQuoteEnquiry)) return;
    setNotice(null);
    setSendingQuote(true);
    try {
      if (quoteTarget) {
        await respondToQuotation(quoteTarget, {
          amount: Number(qAmount || 0),
          currency: 'ZAR',
          description: qDesc || quoteTarget.description,
          includedItems: qIncluded,
          estimatedTimeline: qTimeline,
          expiryDate: qExpiry,
        });
        setQuoteTarget(null);
        setNotice({ type: 'ok', text: 'Quotation proposal sent to customer.' });
      } else if (directQuoteEnquiry) {
        await sendDirectQuotation({
          provider,
          enquiryId: directQuoteEnquiry.enquiryId,
          customerUid: directQuoteEnquiry.customerUid,
          customerName: directQuoteEnquiry.customerName,
          serviceTitle: qServiceTitle || directQuoteEnquiry.subject,
          amount: Number(qAmount || 0),
          currency: 'ZAR',
          description: qDesc || directQuoteEnquiry.description,
          includedItems: qIncluded,
          estimatedTimeline: qTimeline,
          expiryDate: qExpiry,
        });
        if (directQuoteEnquiry.status === 'new') {
          await updateEnquiryByProvider(
            directQuoteEnquiry,
            'in_progress',
            directQuoteEnquiry.providerReply || 'Formal quotation sent.'
          ).catch(() => undefined);
        }
        setDirectQuoteEnquiry(null);
        setNotice({ type: 'ok', text: 'Direct quotation created and sent to customer.' });
      }
      await loadDashboard();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to send quotation.',
      });
    } finally {
      setSendingQuote(false);
    }
  };

  const handleSelectPlan = async (plan: PlanTier) => {
    if (!provider) return;
    setNotice(null);
    try {
      const res = await paystackAdapterPlaceholder.createCheckoutSession({
        providerId: provider.providerId,
        plan,
        email: user.email || '',
      });
      await saveDemoSubscription(provider.providerId, plan);
      setNotice({ type: 'ok', text: res.message });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to preview plan.',
      });
    }
  };

  const handleNotificationClick = async (item: AppNotification) => {
    if (!item.read) {
      await markNotificationRead(item.notificationId).catch(() => undefined);
    }
    setTab(notificationTargetTab(item.type));
  };

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.notificationId);
    if (unreadIds.length === 0) return;
    try {
      await markAllNotificationsRead(unreadIds);
      setNotice({ type: 'ok', text: 'All notifications marked as read.' });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update notifications.',
      });
    }
  };

  const unreadMessages = conversations.reduce((sum, c) => sum + (c.unreadByProvider || 0), 0);
  const unreadNotifications = notifications.filter((n) => !n.read).length;
  const unconfirmedBookings = bookings.filter((b) => b.status === 'requested').length;

  const TABS: Array<{
    id: ProviderTab;
    label: string;
    badge?: number;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'Profile & Verification', icon: Store },
    {
      id: 'portfolio',
      label: 'Portfolio Gallery',
      badge: provider?.portfolioURLs?.length || undefined,
      icon: Images,
    },
    {
      id: 'services',
      label: 'Service Listings',
      badge: services.length || undefined,
      icon: Briefcase,
    },
    { id: 'enquiries', label: 'Enquiries', badge: summary.newEnquiries || undefined, icon: Users },
    {
      id: 'quotations',
      label: 'Quotations',
      badge: summary.pendingQuotes || undefined,
      icon: FileText,
    },
    {
      id: 'bookings',
      label: 'Bookings',
      badge: unconfirmedBookings || undefined,
      icon: CalendarClock,
    },
    {
      id: 'messages',
      label: 'Messages',
      badge: unreadMessages || undefined,
      icon: MessageSquare,
    },
    { id: 'reviews', label: 'Reviews', icon: Star },
    {
      id: 'notifications',
      label: 'Notifications',
      badge: unreadNotifications || undefined,
      icon: Bell,
    },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
  ];

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 tag-animate-fade-up">
      {/* Workspace Header */}
      <div className="apple-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0066CC]">
            Provider Business Workspace
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#1D1D1F]">
            {provider?.displayName || 'Provider Dashboard'}
          </h1>
          {provider && (
            <p className="mt-1.5 text-xs text-[#6E6E73]">
              Storefront:{' '}
              <strong className="capitalize text-[#1D1D1F]">{provider.profileStatus}</strong> ·{' '}
              Verification:{' '}
              <strong className="capitalize text-[#1D1D1F]">
                {provider.verificationStatus.replace('_', ' ')}
              </strong>{' '}
              · {provider.city}, {provider.province}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {provider && provider.profileStatus !== 'suspended' && (
            <button
              type="button"
              disabled={isSuspended || togglingVisibility}
              onClick={() => void handleToggleStorefrontVisibility()}
              className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] cursor-pointer whitespace-nowrap transition-colors"
            >
              {provider.profileStatus === 'published' ? 'Switch to Draft' : 'Publish Live'}
            </button>
          )}
          {provider && (
            <Link
              to={`/provider/${provider.slug || provider.providerId}`}
              className="px-4 py-2 rounded-full border border-black/[0.1] bg-white hover:bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] whitespace-nowrap transition-colors"
            >
              View Public Profile
            </Link>
          )}
          <Link
            to="/dashboard"
            className="px-4 py-2 rounded-full border border-black/[0.1] bg-white hover:bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] whitespace-nowrap transition-colors"
          >
            Customer View
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="px-4 py-2 rounded-full border border-black/[0.1] bg-white text-xs font-semibold text-[#D9534F] hover:bg-[#FDF0EF] cursor-pointer whitespace-nowrap transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>

      {isSuspended && (
        <div className="mt-5 rounded-2xl bg-[#FDF0EF] border border-[#D9534F]/35 p-4 text-xs text-[#D9534F] font-medium">
          Your account is currently suspended. Storefront edits and responses are disabled until restored by an administrator.
        </div>
      )}

      {notice && (
        <div
          role={notice.type === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mt-5 rounded-2xl px-4 py-3 text-xs font-medium border flex items-center justify-between gap-2 ${
            notice.type === 'ok'
              ? 'bg-[#EAF6F0] border-[#21865A]/25 text-[#21865A]'
              : 'bg-[#FDF0EF] border-[#D9534F]/25 text-[#D9534F]'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside
          role="tablist"
          aria-label="Provider workspace sections"
          className="lg:col-span-3 apple-card p-2.5 flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const selected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(t.id)}
                className={`lg:w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-full text-sm font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-[#1D1D1F] text-white font-semibold shadow-sm'
                    : 'text-[#6E6E73] hover:bg-[#F5F5F7] hover:text-[#1D1D1F]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.label}</span>
                </span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span
                    className={`font-mono tabular-nums text-xs font-semibold px-2 py-0.5 rounded-full ${
                      selected
                        ? 'bg-white/20 text-white'
                        : 'bg-[#F5F5F7] border border-black/[0.08] text-[#1D1D1F]'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-9 min-w-0">
          {loading || !provider ? (
            <div className="h-64 apple-card animate-pulse" />
          ) : activeTab === 'overview' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">Profile Views</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
                    {summary.totalViews}
                  </p>
                </div>
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">New Enquiries</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#0066CC]">
                    {summary.newEnquiries}
                  </p>
                </div>
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">Pending Quotes</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
                    {summary.pendingQuotes}
                  </p>
                </div>
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">Active Bookings</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
                    {summary.activeBookings}
                  </p>
                </div>
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">Published Services</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
                    {summary.publishedServices}
                  </p>
                </div>
              </div>

              {/* Action Queue & Quick Management */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="apple-card p-6 space-y-3">
                  <h2 className="font-display text-base font-bold text-[#1D1D1F]">
                    Attention Required
                  </h2>
                  <div className="divide-y divide-black/[0.06] text-sm">
                    <button
                      type="button"
                      onClick={() => setTab('enquiries')}
                      className="w-full py-3 flex items-center justify-between text-left hover:text-[#0066CC] cursor-pointer transition-colors"
                    >
                      <span>Unanswered enquiries</span>
                      <span className="font-mono tabular-nums font-bold text-[#1D1D1F]">
                        {summary.newEnquiries} &rarr;
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('quotations')}
                      className="w-full py-3 flex items-center justify-between text-left hover:text-[#0066CC] cursor-pointer transition-colors"
                    >
                      <span>Quote requests awaiting proposal</span>
                      <span className="font-mono tabular-nums font-bold text-[#1D1D1F]">
                        {summary.pendingQuotes} &rarr;
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('bookings')}
                      className="w-full py-3 flex items-center justify-between text-left hover:text-[#0066CC] cursor-pointer transition-colors"
                    >
                      <span>Booking requests to confirm</span>
                      <span className="font-mono tabular-nums font-bold text-[#1D1D1F]">
                        {unconfirmedBookings} &rarr;
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('notifications')}
                      className="w-full py-3 flex items-center justify-between text-left hover:text-[#0066CC] cursor-pointer transition-colors"
                    >
                      <span>Unread notifications</span>
                      <span className="font-mono tabular-nums font-bold text-[#1D1D1F]">
                        {unreadNotifications} &rarr;
                      </span>
                    </button>
                  </div>
                </div>

                <div className="apple-card p-6 space-y-4">
                  <h2 className="font-display text-base font-bold text-[#1D1D1F]">
                    Storefront Quick Actions
                  </h2>
                  <p className="text-xs text-[#6E6E73] leading-relaxed">
                    Keep your business details, service catalog, and portfolio current to convert more TAG ME enquiries.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTab('services')}
                      className="px-4 py-2 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                    >
                      Manage Services
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('portfolio')}
                      className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] hover:bg-white cursor-pointer whitespace-nowrap transition-colors"
                    >
                      Upload Portfolio
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('profile')}
                      className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] hover:bg-white cursor-pointer whitespace-nowrap transition-colors"
                    >
                      Edit Business Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('analytics')}
                      className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] hover:bg-white cursor-pointer whitespace-nowrap transition-colors"
                    >
                      View Analytics
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === 'profile' ? (
            <ProviderProfilePanel
              provider={provider}
              categories={categories}
              disabled={isSuspended}
              onSaved={(msg) => refreshAll(msg)}
              onError={(msg) => setNotice({ type: 'err', text: msg })}
            />
          ) : activeTab === 'portfolio' ? (
            <ProviderPortfolioPanel
              provider={provider}
              disabled={isSuspended}
              onUpdated={(msg) => refreshAll(msg)}
              onError={(msg) => setNotice({ type: 'err', text: msg })}
            />
          ) : activeTab === 'services' ? (
            <ProviderServicesPanel
              provider={provider}
              categories={categories}
              services={services}
              disabled={isSuspended}
              onUpdated={(msg) => refreshAll(msg)}
              onError={(msg) => setNotice({ type: 'err', text: msg })}
            />
          ) : activeTab === 'enquiries' ? (
            <div className="space-y-4">
              <div className="apple-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'new', 'in_progress', 'resolved', 'closed'] as const).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setEnquiryFilter(st)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize cursor-pointer whitespace-nowrap transition-colors ${
                          enquiryFilter === st
                            ? 'bg-[#1D1D1F] text-white'
                            : 'bg-[#F5F5F7] border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    )
                  )}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#6E6E73] absolute left-3.5 top-2.5" />
                  <input
                    value={enquirySearch}
                    onChange={(e) => setEnquirySearch(e.target.value)}
                    placeholder="Filter enquiries..."
                    className="w-full pl-9 pr-4 py-1.5 rounded-full bg-[#F5F5F7] border border-black/[0.08] text-xs focus:bg-white focus:outline-none focus:border-[#0066CC]"
                  />
                </div>
              </div>

              <EnquiryList
                role="provider"
                enquiries={filteredEnquiries}
                onCreateQuoteFromEnquiry={openDirectQuoteFromEnquiry}
                onUpdateEnquiry={async (enq, status, reply) => {
                  try {
                    await updateEnquiryByProvider(enq, status, reply);
                    setNotice({ type: 'ok', text: 'Enquiry response saved.' });
                    await loadDashboard();
                  } catch (err) {
                    setNotice({
                      type: 'err',
                      text:
                        err instanceof Error ? err.message : 'Unable to update enquiry.',
                    });
                  }
                }}
              />
            </div>
          ) : activeTab === 'quotations' ? (
            <div className="space-y-4">
              {(quoteTarget || directQuoteEnquiry) && (
                <form
                  onSubmit={handleSubmitQuoteComposer}
                  className="apple-card border-[#0066CC]/30 p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#1D1D1F]">
                      {quoteTarget
                        ? `${quoteTarget.status === 'pending' ? 'Prepare Quote' : 'Revise Quote'} · ${quoteTarget.customerName}`
                        : `Create Formal Quote for ${directQuoteEnquiry?.customerName}`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setQuoteTarget(null);
                        setDirectQuoteEnquiry(null);
                      }}
                      className="text-xs font-semibold text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {directQuoteEnquiry && (
                    <div>
                      <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                        Service / Quote Title
                      </label>
                      <input
                        required
                        minLength={2}
                        maxLength={140}
                        value={qServiceTitle}
                        onChange={(e) => setQServiceTitle(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                        Quoted Amount (ZAR)
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={qAmount}
                        onChange={(e) => setQAmount(e.target.value)}
                        placeholder="Amount (ZAR)"
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#0066CC]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                        Estimated Timeline
                      </label>
                      <input
                        value={qTimeline}
                        onChange={(e) => setQTimeline(e.target.value)}
                        placeholder="Estimated timeline"
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                        Valid Until
                      </label>
                      <input
                        type="date"
                        value={qExpiry}
                        onChange={(e) => setQExpiry(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono focus:bg-white focus:outline-none focus:border-[#0066CC]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                      Included Items &amp; Deliverables
                    </label>
                    <input
                      value={qIncluded}
                      onChange={(e) => setQIncluded(e.target.value)}
                      placeholder="Call-out, labour, standard fittings..."
                      className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                      Scope Breakdown &amp; Terms
                    </label>
                    <textarea
                      required
                      minLength={3}
                      rows={3}
                      value={qDesc}
                      onChange={(e) => setQDesc(e.target.value)}
                      placeholder="Quotation notes & terms"
                      className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={isSuspended || sendingQuote}
                      className="px-5 py-2.5 rounded-full bg-[#0066CC] hover:bg-[#0052A3] text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                    >
                      {sendingQuote ? 'Sending...' : 'Send Formal Quote'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuoteTarget(null);
                        setDirectQuoteEnquiry(null);
                      }}
                      className="px-5 py-2.5 rounded-full border border-black/[0.1] text-xs font-semibold text-[#1D1D1F] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="apple-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      'all',
                      'pending',
                      'responded',
                      'accepted',
                      'declined',
                      'expired',
                    ] as const
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setQuoteFilter(st)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize cursor-pointer whitespace-nowrap transition-colors ${
                        quoteFilter === st
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#6E6E73] absolute left-3.5 top-2.5" />
                  <input
                    value={quoteSearch}
                    onChange={(e) => setQuoteSearch(e.target.value)}
                    placeholder="Filter quotations..."
                    className="w-full pl-9 pr-4 py-1.5 rounded-full bg-[#F5F5F7] border border-black/[0.08] text-xs focus:bg-white focus:outline-none focus:border-[#0066CC]"
                  />
                </div>
              </div>

              <QuotationList
                role="provider"
                quotations={filteredQuotations}
                onPrepareQuote={openQuoteForExistingRequest}
                onProviderStatusChange={async (quote, status) => {
                  try {
                    await updateQuotationStatusByProvider(quote, status);
                    setNotice({
                      type: 'ok',
                      text: `Quotation marked ${status}.`,
                    });
                    await loadDashboard();
                  } catch (err) {
                    setNotice({
                      type: 'err',
                      text:
                        err instanceof Error ? err.message : 'Unable to update quotation.',
                    });
                  }
                }}
              />
            </div>
          ) : activeTab === 'bookings' ? (
            <div className="space-y-4">
              <div className="apple-card p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      'all',
                      'requested',
                      'confirmed',
                      'rescheduled',
                      'completed',
                      'cancelled',
                      'no_show',
                    ] as const
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setBookingFilter(st)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize cursor-pointer whitespace-nowrap transition-colors ${
                        bookingFilter === st
                          ? 'bg-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#6E6E73] absolute left-3.5 top-2.5" />
                  <input
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Filter by service, client, date..."
                    className="w-full pl-9 pr-4 py-1.5 rounded-full bg-[#F5F5F7] border border-black/[0.08] text-xs focus:bg-white focus:outline-none focus:border-[#0066CC]"
                  />
                </div>
              </div>

              <BookingList
                role="provider"
                bookings={filteredBookings}
                onUpdateStatus={async (b, nextStatus, reschedule) => {
                  try {
                    await updateBookingStatus(b, nextStatus, reschedule);
                    setNotice({
                      type: 'ok',
                      text: `Booking marked ${nextStatus.replace('_', ' ')}.`,
                    });
                    await loadDashboard();
                  } catch (err) {
                    setNotice({
                      type: 'err',
                      text: err instanceof Error ? err.message : 'Unable to update booking.',
                    });
                  }
                }}
              />
            </div>
          ) : activeTab === 'messages' ? (
            <MessagingPanel
              conversations={conversations}
              role="provider"
              onConversationUpdated={() => void loadDashboard()}
            />
          ) : activeTab === 'reviews' ? (
            <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
              {reviews.length === 0 ? (
                <p className="p-8 text-sm text-[#6E6E73]">No customer reviews yet.</p>
              ) : (
                reviews.map((r) => (
                  <div key={r.reviewId} className="p-6 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#1D1D1F]">
                        {r.customerName} ·{' '}
                        <span className="font-mono tabular-nums text-[#C9821E]">
                          {r.rating}/5
                        </span>
                      </p>
                      <span className="font-mono text-xs text-[#6E6E73]">
                        {formatTimestamp(r.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-[#1D1D1F]">{r.comment}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        value={reviewReplyDrafts[r.reviewId] ?? r.providerResponse ?? ''}
                        onChange={(e) =>
                          setReviewReplyDrafts((prev) => ({
                            ...prev,
                            [r.reviewId]: e.target.value,
                          }))
                        }
                        placeholder="Respond publicly to this review..."
                        className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[#F5F5F7] border border-black/[0.08] text-xs focus:bg-white focus:outline-none focus:border-[#0066CC]"
                      />
                      <button
                        type="button"
                        disabled={isSuspended}
                        onClick={() =>
                          void replyToReview(r, reviewReplyDrafts[r.reviewId] ?? '')
                            .then(() => {
                              setNotice({ type: 'ok', text: 'Review reply posted.' });
                              return loadDashboard();
                            })
                            .catch((err: unknown) =>
                              setNotice({
                                type: 'err',
                                text:
                                  err instanceof Error
                                    ? err.message
                                    : 'Unable to post reply.',
                              })
                            )
                        }
                        className="px-4 py-2 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                      >
                        {r.providerResponse ? 'Update Reply' : 'Post Reply'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : activeTab === 'notifications' ? (
            <div className="apple-card overflow-hidden">
              <div className="p-5 border-b border-black/[0.06] bg-[#F5F5F7]/70 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#1D1D1F]">
                    Workspace Notifications
                  </h2>
                  <p className="text-xs text-[#6E6E73] font-mono tabular-nums">
                    {unreadNotifications} unread · {notifications.length} recent
                  </p>
                </div>
                <button
                  type="button"
                  disabled={unreadNotifications === 0 || isSuspended}
                  onClick={() => void handleMarkAllRead()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/[0.1] bg-white hover:bg-[#F5F5F7] disabled:opacity-40 text-xs font-semibold text-[#1D1D1F] cursor-pointer whitespace-nowrap transition-colors"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark All Read
                </button>
              </div>

              {notifications.length === 0 ? (
                <p className="p-8 text-sm text-[#6E6E73]">
                  You have no notifications yet. Customer enquiries, quote updates, bookings, and verification changes appear here live.
                </p>
              ) : (
                <div className="divide-y divide-black/[0.06]">
                  {notifications.map((n) => (
                    <div
                      key={n.notificationId}
                      className={`p-5 flex flex-wrap items-start justify-between gap-3 ${
                        !n.read ? 'bg-[#0066CC]/[0.035]' : 'bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleNotificationClick(n)}
                        className="text-left flex-1 min-w-[200px] cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          {!n.read && (
                            <span
                              aria-label="Unread notification"
                              className="w-2 h-2 rounded-full bg-[#0066CC] shrink-0"
                            />
                          )}
                          <p className="text-sm font-semibold text-[#1D1D1F]">
                            {n.title}
                          </p>
                          <span className="text-[11px] font-mono uppercase text-[#6E6E73]">
                            {n.type}
                          </span>
                        </div>
                        <p className="text-xs text-[#6E6E73] mt-1">{n.message}</p>
                        <p className="text-[11px] font-mono text-[#6E6E73] mt-1">
                          {formatTimestamp(n.createdAt)}
                        </p>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleNotificationClick(n)}
                          className="px-3.5 py-1.5 rounded-full border border-black/[0.1] bg-white text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7] cursor-pointer whitespace-nowrap"
                        >
                          Open &rarr;
                        </button>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() =>
                              void markNotificationRead(n.notificationId).catch((err) =>
                                setNotice({
                                  type: 'err',
                                  text:
                                    err instanceof Error
                                      ? err.message
                                      : 'Unable to mark notification read.',
                                })
                              )
                            }
                            className="px-3 py-1.5 rounded-full text-xs font-semibold text-[#0066CC] hover:bg-[#0066CC]/10 cursor-pointer whitespace-nowrap"
                          >
                            Mark Read
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activeTab === 'analytics' ? (
            <ProviderAnalyticsPanel
              provider={provider}
              events={analytics}
              enquiries={enquiries}
              quotations={quotations}
              bookings={bookings}
              reviews={reviews}
              services={services}
            />
          ) : (
            <div className="space-y-6">
              <div className="rounded-2xl bg-[#FFF8EB] border border-[#E5A23B]/40 p-4 text-xs text-[#7A4D0B]">
                <strong>Demonstration Mode ({paystackAdapterPlaceholder.gatewayName}):</strong> Subscription plans below are displayed for architecture preview. No payment card details are collected and no real charges occur until live South African gateway credentials and webhook verification are configured.
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {SUBSCRIPTION_PLANS.map((plan, idx) => {
                  const featured = idx === 1;
                  return (
                    <div
                      key={plan.id}
                      className={`${
                        featured
                          ? 'veltrix-dark-card p-6'
                          : 'apple-card apple-card-hover p-6'
                      } flex flex-col justify-between`}
                    >
                      <div>
                        <h3
                          className={`font-display text-lg font-bold ${
                            featured ? 'text-white' : 'text-[#1D1D1F]'
                          }`}
                        >
                          {plan.name}
                        </h3>
                        <p
                          className={`mt-1 text-xs ${
                            featured ? 'text-white/65' : 'text-[#6E6E73]'
                          }`}
                        >
                          {plan.audience}
                        </p>
                        <p
                          className={`mt-4 font-mono tabular-nums text-2xl font-bold ${
                            featured ? 'text-white' : 'text-[#1D1D1F]'
                          }`}
                        >
                          ZAR {plan.monthlyZar}
                          <span
                            className={`text-xs font-normal ${
                              featured ? 'text-white/60' : 'text-[#6E6E73]'
                            }`}
                          >
                            {' '}
                            / month
                          </span>
                        </p>
                        <p
                          className={`mt-1 text-xs font-semibold ${
                            featured ? 'text-[#5AC8FA]' : 'text-[#0066CC]'
                          }`}
                        >
                          {plan.listingLimit}
                        </p>
                        <ul
                          className={`mt-4 space-y-2 text-xs ${
                            featured ? 'text-white/85' : 'text-[#1D1D1F]'
                          }`}
                        >
                          {plan.highlights.map((h) => (
                            <li key={h}>· {h}</li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        disabled={isSuspended}
                        onClick={() => void handleSelectPlan(plan.id)}
                        className={`mt-6 w-full py-2.5 px-4 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                          featured
                            ? 'bg-white text-[#0B0F17] hover:bg-[#5AC8FA]'
                            : 'bg-[#1D1D1F] hover:bg-[#0066CC] text-white'
                        }`}
                      >
                        Preview {plan.name}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
