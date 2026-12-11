import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Bell, LogOut } from 'lucide-react';
import { BookingList } from '../components/dashboard/BookingList';
import { EnquiryList } from '../components/dashboard/EnquiryList';
import { QuotationList } from '../components/dashboard/QuotationList';
import { MessagingPanel } from '../components/messaging/MessagingPanel';
import { useAuth } from '../contexts/AuthContext';
import { formatAuthError, resendVerification } from '../firebase/auth';
import { db } from '../firebase/config';
import { uploadMarketplaceImage } from '../firebase/storage';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { sanitizeExternalUrl } from '../utils/formatters';
import {
  closeEnquiryByCustomer,
  fetchBookingsForRole,
  fetchConversationsForRole,
  fetchCustomerReviews,
  fetchEnquiriesForRole,
  fetchQuotationsForRole,
  fetchUserFavourites,
  markNotificationRead,
  submitBookingReview,
  updateBookingStatus,
  updateQuotationStatusByCustomer,
} from '../services/marketplaceService';
import {
  AppNotification,
  Booking,
  Conversation,
  Enquiry,
  Favourite,
  Quotation,
  Review,
} from '../types/marketplace';

type TabId =
  | 'overview'
  | 'enquiries'
  | 'quotations'
  | 'bookings'
  | 'saved'
  | 'messages'
  | 'notifications'
  | 'reviews'
  | 'settings';

export function CustomerDashboard() {
  useDocumentMeta({
    title: 'Customer Workspace · TAG ME',
    noindex: true,
  });

  const { authReady, user, profile, isProvider, isAdmin, isSuspended, refreshProfile, signOut } =
    useAuth();
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabId) || 'overview';
  const initialConv = searchParams.get('conv') || undefined;

  const [tab, setTab] = useState<TabId>(initialTab);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [favourites, setFavourites] = useState<Favourite[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [fullNameEdit, setFullNameEdit] = useState(profile?.fullName || '');
  const [phoneEdit, setPhoneEdit] = useState(profile?.phone || '');
  const [photoEdit, setPhotoEdit] = useState(profile?.photoURL || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setFullNameEdit(profile?.fullName || '');
    setPhoneEdit(profile?.phone || '');
    setPhotoEdit(profile?.photoURL || '');
    setAvatarFailed(false);
  }, [profile]);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [enq, quo, bks, fav, revs] = await Promise.all([
        fetchEnquiriesForRole(user.uid, 'customer').catch(() => []),
        fetchQuotationsForRole(user.uid, 'customer').catch(() => []),
        fetchBookingsForRole(user.uid, 'customer').catch(() => []),
        fetchUserFavourites(user.uid).catch(() => []),
        fetchCustomerReviews(user.uid).catch(() => []),
      ]);
      setEnquiries(enq);
      setQuotations(quo);
      setBookings(bks);
      setFavourites(fav);
      setReviews(revs);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Live real-time listeners for customer notifications and conversations
  useEffect(() => {
    if (!authReady || !user) {
      setNotifications([]);
      setConversations([]);
      return;
    }

    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      limit(40)
    );
    const unsubNotifs = onSnapshot(
      notifQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as AppNotification);
        items.sort((a, b) => {
          const ams = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bms = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bms - ams;
        });
        setNotifications(items);
      },
      () => {}
    );

    const convQuery = query(
      collection(db, 'conversations'),
      where('customerUid', '==', user.uid),
      limit(30)
    );
    const unsubConvs = onSnapshot(
      convQuery,
      (snap) => {
        const items = snap.docs.map((d) => d.data() as Conversation);
        items.sort((a, b) => {
          const ams = (a.lastMessageAt as { seconds?: number } | undefined)?.seconds || 0;
          const bms = (b.lastMessageAt as { seconds?: number } | undefined)?.seconds || 0;
          return bms - ams;
        });
        setConversations(items);
      },
      () => {
        void fetchConversationsForRole(user.uid, 'customer')
          .then(setConversations)
          .catch(() => {});
      }
    );

    return () => {
      unsubNotifs();
      unsubConvs();
    };
  }, [authReady, user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="apple-card p-8 tag-animate-fade-up">
          <h1 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Sign in to access your dashboard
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

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const unreadMessages = conversations.reduce((sum, c) => sum + (c.unreadByCustomer || 0), 0);

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    setNotice(null);
    setUploadingAvatar(true);
    try {
      const url = await uploadMarketplaceImage(file, 'users');
      setPhotoEdit(url);
      setNotice({ type: 'ok', text: 'Profile photo uploaded. Click Save Changes to apply.' });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to upload photo.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const cleanName = fullNameEdit.trim().slice(0, 120);
    if (!cleanName) {
      setNotice({ type: 'err', text: 'Full name cannot be empty.' });
      return;
    }
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        fullName: cleanName,
        phone: phoneEdit.trim().slice(0, 40),
        photoURL: photoEdit.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      await refreshProfile();
      setNotice({ type: 'ok', text: 'Profile settings saved.' });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setNotice(null);
    try {
      await submitBookingReview({
        booking: reviewTarget,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewTarget(null);
      setReviewComment('');
      setNotice({ type: 'ok', text: 'Review published.' });
      await loadAll();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit review.',
      });
    }
  };

  const TABS: Array<{ id: TabId; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'enquiries', label: 'My Enquiries' },
    { id: 'quotations', label: 'Quotations' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'saved', label: 'Saved Providers' },
    { id: 'messages', label: `Messages${unreadMessages ? ` (${unreadMessages})` : ''}` },
    { id: 'notifications', label: `Notifications (${unreadNotifs})` },
    { id: 'reviews', label: 'My Reviews' },
    { id: 'settings', label: 'Account Settings' },
  ];

  const safeProfilePhoto = sanitizeExternalUrl(profile?.photoURL);
  const safePhotoPreview = sanitizeExternalUrl(photoEdit);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 tag-animate-fade-up">
      <div className="apple-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {safeProfilePhoto && !avatarFailed && (
            <img
              src={safeProfilePhoto}
              alt={profile?.fullName || 'Account avatar'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-12 h-12 rounded-2xl object-cover border border-black/[0.08]"
            />
          )}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0066CC]">
              Customer Workspace
            </p>
            <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-extrabold text-[#1D1D1F]">
              {profile?.fullName || user.email}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isProvider ? (
            <Link
              to="/provider-dashboard"
              className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] transition-colors"
            >
              Switch to Provider Dashboard
            </Link>
          ) : (
            <Link
              to="/become-provider"
              className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] transition-colors"
            >
              Become a Provider
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              className="px-4 py-2 rounded-full bg-[#0F766E] hover:bg-[#0D625B] text-white text-xs font-semibold transition-colors"
            >
              Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="px-4 py-2 rounded-full border border-black/[0.1] bg-white text-xs font-semibold text-[#D9534F] hover:bg-[#FDF0EF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>

      {isSuspended && (
        <div
          role="alert"
          className="mt-5 rounded-2xl bg-[#FDF0EF] border border-[#D9534F]/35 p-4 text-xs text-[#D9534F] font-medium"
        >
          Your account is currently suspended. Marketplace actions are disabled until restored by an administrator.
        </div>
      )}

      {!user.emailVerified && (
        <div className="mt-5 rounded-2xl bg-[#FFF8EB] border border-[#E5A23B]/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#7A4D0B]">
          <span>
            Email verification pending. Verify your email address to submit enquiries, quotes, and bookings.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                void resendVerification()
                  .then(() =>
                    setNotice({ type: 'ok', text: 'Verification email resent. Check your inbox.' })
                  )
                  .catch((err) => setNotice({ type: 'err', text: formatAuthError(err) }))
              }
              className="px-3.5 py-1.5 rounded-full bg-white border border-[#E5A23B] font-semibold cursor-pointer"
            >
              Resend Link
            </button>
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="px-3.5 py-1.5 rounded-full bg-[#1D1D1F] text-white font-semibold cursor-pointer"
            >
              Refresh Status
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          role={notice.type === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          className={`mt-5 rounded-2xl px-4 py-3 text-xs font-medium border ${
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
          aria-label="Customer workspace sections"
          className="lg:col-span-3 apple-card p-2.5 flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`lg:w-full text-left px-4 py-2.5 rounded-full text-sm font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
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
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">Enquiries</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
                    {enquiries.length}
                  </p>
                </div>
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">Quotations</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
                    {quotations.length}
                  </p>
                </div>
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">Bookings</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
                    {bookings.length}
                  </p>
                </div>
                <div className="apple-card apple-card-hover p-5">
                  <p className="text-xs font-medium text-[#6E6E73]">Saved Providers</p>
                  <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
                    {favourites.length}
                  </p>
                </div>
              </div>

              <div className="apple-card p-6">
                <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
                  Recent Bookings &amp; Quotes
                </h2>
                {bookings.length === 0 && quotations.length === 0 ? (
                  <p className="mt-3 text-sm text-[#6E6E73]">
                    No activity yet. Explore services to send your first enquiry or booking request.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-black/[0.06] text-sm">
                    {bookings.slice(0, 4).map((b) => (
                      <div key={b.bookingId} className="py-3.5 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-[#1D1D1F]">{b.serviceTitle}</p>
                          <p className="text-xs text-[#6E6E73]">
                            {b.providerName} · {b.dateStr} {b.timeSlot}
                          </p>
                        </div>
                        <span className="text-xs font-semibold capitalize text-[#0066CC]">
                          {b.status.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : tab === 'enquiries' ? (
            <EnquiryList
              role="customer"
              enquiries={enquiries}
              onCloseEnquiry={async (enq) => {
                try {
                  await closeEnquiryByCustomer(enq);
                  setNotice({ type: 'ok', text: 'Enquiry closed.' });
                  await loadAll();
                } catch (err) {
                  setNotice({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Unable to close enquiry.',
                  });
                }
              }}
            />
          ) : tab === 'quotations' ? (
            <QuotationList
              role="customer"
              quotations={quotations}
              onCustomerStatusChange={async (q, status) => {
                try {
                  await updateQuotationStatusByCustomer(q, status);
                  setNotice({ type: 'ok', text: `Quotation marked as ${status}.` });
                  await loadAll();
                } catch (err) {
                  setNotice({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Unable to update quotation.',
                  });
                }
              }}
            />
          ) : tab === 'bookings' ? (
            <div className="space-y-4">
              {reviewTarget && (
                <form
                  onSubmit={handleSubmitReview}
                  className="apple-card border-[#0066CC]/30 p-6 space-y-3"
                >
                  <h3 className="font-display text-base font-bold text-[#1D1D1F]">
                    Review {reviewTarget.providerName}
                  </h3>
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-semibold text-[#1D1D1F]">Rating</label>
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="px-3.5 py-2 rounded-full bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono focus:bg-white focus:outline-none focus:border-[#0066CC]"
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>
                          {r} Stars
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    required
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share honest feedback about punctuality, communication, and quality..."
                    className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Submit Review
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewTarget(null)}
                      className="px-5 py-2.5 rounded-full border border-black/[0.1] text-xs font-semibold text-[#1D1D1F] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <BookingList
                role="customer"
                bookings={bookings}
                reviews={reviews}
                onLeaveReview={(b) => setReviewTarget(b)}
                onUpdateStatus={async (b, status) => {
                  try {
                    await updateBookingStatus(b, status);
                    setNotice({ type: 'ok', text: `Booking updated to ${status}.` });
                    await loadAll();
                  } catch (err) {
                    setNotice({
                      type: 'err',
                      text: err instanceof Error ? err.message : 'Unable to update booking.',
                    });
                  }
                }}
              />
            </div>
          ) : tab === 'saved' ? (
            <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
              {favourites.length === 0 ? (
                <p className="p-8 text-sm text-[#6E6E73]">No saved providers yet.</p>
              ) : (
                favourites.map((f) => (
                  <div key={f.favouriteId} className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-display text-base font-bold text-[#1D1D1F]">
                        {f.providerName}
                      </p>
                      <p className="text-xs text-[#6E6E73]">
                        {f.primaryCategory} · {f.city}
                      </p>
                    </div>
                    <Link
                      to={`/provider/${f.providerId}`}
                      className="px-4 py-2 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-xs font-semibold transition-colors"
                    >
                      View Profile
                    </Link>
                  </div>
                ))
              )}
            </div>
          ) : tab === 'messages' ? (
            <MessagingPanel
              conversations={conversations}
              role="customer"
              initialConversationId={initialConv}
              onConversationUpdated={() => void loadAll()}
            />
          ) : tab === 'notifications' ? (
            <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
              {notifications.length === 0 ? (
                <p className="p-8 text-sm text-[#6E6E73]">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.notificationId} className="p-5 flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Bell className="w-4 h-4 text-[#0066CC] mt-0.5 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#1D1D1F]">{n.title}</p>
                        <p className="text-xs text-[#6E6E73] mt-0.5">{n.message}</p>
                      </div>
                    </div>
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
                                  : 'Unable to update notification.',
                            })
                          )
                        }
                        className="px-3 py-1 rounded-full bg-[#F5F5F7] text-xs font-semibold text-[#0066CC] hover:bg-[#0066CC]/10 cursor-pointer shrink-0 transition-colors"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : tab === 'reviews' ? (
            <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
              {reviews.length === 0 ? (
                <p className="p-8 text-sm text-[#6E6E73]">
                  You have not submitted any reviews yet. Completed bookings can be reviewed from the Bookings tab.
                </p>
              ) : (
                reviews.map((r) => (
                  <div key={r.reviewId} className="p-5 space-y-1.5">
                    <p className="font-mono text-xs font-bold text-[#C9821E]">
                      {r.rating} / 5 Stars
                    </p>
                    <p className="text-sm text-[#1D1D1F]">{r.comment}</p>
                  </div>
                ))
              )}
            </div>
          ) : (
            <form
              onSubmit={handleSaveSettings}
              className="apple-card p-6 sm:p-8 space-y-4 max-w-lg"
            >
              <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
                Account Settings
              </h2>
              <div>
                <label htmlFor="cust-avatar-input" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                  Profile Photo (optional, max 3 MB)
                </label>
                <div className="flex items-center gap-4">
                  {safePhotoPreview && (
                    <img
                      src={safePhotoPreview}
                      alt="Profile avatar preview"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-2xl object-cover border border-black/[0.08]"
                    />
                  )}
                  <input
                    id="cust-avatar-input"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
                    className="text-xs text-[#6E6E73]"
                  />
                </div>
                {uploadingAvatar && (
                  <p className="mt-1 text-xs font-medium text-[#0066CC]">Uploading photo...</p>
                )}
              </div>
              <div>
                <label htmlFor="cust-fullname-input" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                  Full Name
                </label>
                <input
                  id="cust-fullname-input"
                  value={fullNameEdit}
                  onChange={(e) => setFullNameEdit(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
              <div>
                <label htmlFor="cust-phone-input" className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                  Phone Number
                </label>
                <input
                  id="cust-phone-input"
                  value={phoneEdit}
                  onChange={(e) => setPhoneEdit(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="submit"
                  disabled={uploadingAvatar}
                  className="px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  Save Changes
                </button>
                <Link
                  to="/firebase-diagnostics"
                  className="text-xs font-semibold text-[#0066CC] hover:underline"
                >
                  Verify Auth, Firestore &amp; Storage &rarr;
                </Link>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
