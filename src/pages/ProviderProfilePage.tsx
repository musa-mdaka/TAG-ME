import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  Flag,
  MessageSquare,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { uploadMarketplaceImage } from '../firebase/storage';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import {
  createBookingRequest,
  createEnquiry,
  fetchBookedSlotsForProviderDate,
  fetchProviderByIdOrSlug,
  fetchReviewsForProvider,
  fetchServicesByProvider,
  fetchUserFavourites,
  getOrCreateConversation,
  recordAnalyticsEvent,
  requestQuotation,
  submitReport,
  toggleFavouriteProvider,
} from '../services/marketplaceService';
import { ProviderProfile, Review, ServiceListing } from '../types/marketplace';
import { formatServicePrice, formatTimestamp, sanitizeExternalUrl } from '../utils/formatters';

const DEFAULT_TIME_SLOTS = ['08:00', '09:30', '11:00', '13:00', '14:30', '16:00'];

export function ProviderProfilePage() {
  const { slugOrId } = useParams<{ slugOrId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  useMarketplace();

  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  useDocumentMeta({
    title: provider
      ? `${provider.displayName} · ${provider.primaryCategory} in ${provider.city} · TAG`
      : 'Service Provider Profile · TAG',
    description: provider
      ? provider.headline || provider.description.slice(0, 155)
      : 'View verified service listings, availability, and customer reviews on TAG.',
    canonicalPath: provider ? `/provider/${provider.slug || provider.providerId}` : undefined,
    jsonLd: provider
      ? {
          '@context': 'https://schema.org',
          '@type': 'LocalBusiness',
          name: provider.displayName,
          description: provider.description,
          address: {
            '@type': 'PostalAddress',
            addressLocality: provider.city,
            addressRegion: provider.province,
            addressCountry: provider.country || 'South Africa',
          },
          ...(provider.reviewCount > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: provider.ratingAverage,
                  reviewCount: provider.reviewCount,
                },
              }
            : {}),
        }
      : null,
  });

  const initialActionTab = searchParams.get('tab');
  const [actionTab, setActionTab] = useState<'enquiry' | 'quote' | 'booking'>(
    initialActionTab === 'booking' || initialActionTab === 'quote'
      ? initialActionTab
      : 'enquiry'
  );
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [preferredDate, setPreferredDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [timeSlot, setTimeSlot] = useState('09:30');
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [contactPreference, setContactPreference] = useState<
    'in_app' | 'email' | 'phone' | 'whatsapp'
  >('in_app');
  const [enquiryAttachmentURL, setEnquiryAttachmentURL] = useState('');
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading information');
  const [reportDesc, setReportDesc] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!slugOrId) return;
      setLoading(true);
      try {
        const live = await fetchProviderByIdOrSlug(slugOrId);
        if (!active) return;
        setProvider(live);
        if (live) {
          const [svcs, revs] = await Promise.all([
            fetchServicesByProvider(live.providerId, false),
            fetchReviewsForProvider(live.providerId),
          ]);
          if (!active) return;
          setServices(svcs);
          setReviews(revs);
          void recordAnalyticsEvent(live, 'profile_view');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [slugOrId]);

  useEffect(() => {
    if (!user || !provider || provider.isDemo) return;
    void fetchUserFavourites(user.uid)
      .then((favs) => setSaved(favs.some((f) => f.providerId === provider.providerId)))
      .catch(() => {});
  }, [user, provider]);

  useEffect(() => {
    const requestedService = searchParams.get('service');
    if (requestedService && services.length > 0) {
      const matched = services.find(
        (s) =>
          s.serviceId === requestedService ||
          s.title.toLowerCase() === requestedService.toLowerCase()
      );
      if (matched) setSelectedServiceId(matched.serviceId);
    }
  }, [searchParams, services]);

  useEffect(() => {
    if (provider?.availabilitySlots && provider.availabilitySlots.length > 0) {
      setTimeSlot((prev) =>
        provider.availabilitySlots!.includes(prev)
          ? prev
          : provider.availabilitySlots![0]
      );
    }
  }, [provider]);

  useEffect(() => {
    if (!provider || provider.isDemo || !preferredDate) return;
    void fetchBookedSlotsForProviderDate(provider.providerId, preferredDate)
      .then(setBookedSlots)
      .catch(() => setBookedSlots([]));
  }, [provider, preferredDate]);

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="h-64 rounded-xl bg-white border border-[#E5EAF0] animate-pulse" />
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#162D50]">
          Provider Profile Not Found
        </h1>
        <p className="mt-2 text-sm text-[#5B6B82]">
          This listing may have been unpublished or moved.
        </p>
        <Link
          to="/explore"
          className="mt-5 inline-block px-5 py-2.5 rounded-lg bg-[#162D50] text-white text-sm font-semibold"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  const chosenService = services.find((s) => s.serviceId === selectedServiceId) || services[0];
  const safeWebsite = sanitizeExternalUrl(provider.website);
  const safeCover = sanitizeExternalUrl(provider.coverURL);
  const safeLogo = sanitizeExternalUrl(provider.logoURL);
  const whatsappClean = (provider.whatsappNumber || '').replace(/[^0-9]/g, '');

  const handleToggleSave = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (provider.isDemo) {
      setFeedback({ type: 'err', text: 'Demonstration listings cannot be saved.' });
      return;
    }
    try {
      const next = await toggleFavouriteProvider(provider, saved);
      setSaved(next);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update saved providers.',
      });
    }
  };

  const handleStartChat = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (provider.isDemo) {
      setFeedback({
        type: 'err',
        text: 'This is a demonstration listing. Register or select a live provider to send real messages.',
      });
      return;
    }
    try {
      const conv = await getOrCreateConversation(provider);
      navigate(`/dashboard?tab=messages&conv=${encodeURIComponent(conv.conversationId)}`);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to start conversation.',
      });
    }
  };

  const handleSubmitPanel = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!user) {
      navigate('/login');
      return;
    }
    if (provider.isDemo) {
      setFeedback({
        type: 'err',
        text: 'Demonstration listings are for preview only. Create a live provider profile or pick a registered provider to send enquiries, quotes, or bookings.',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (actionTab === 'enquiry') {
        await createEnquiry({
          provider,
          serviceId: chosenService?.serviceId,
          serviceTitle: chosenService?.title,
          subject: subject || `Enquiry for ${chosenService?.title || provider.primaryCategory}`,
          description,
          requestedLocation: locationInput,
          preferredDate,
          contactPreference,
          attachmentURL: enquiryAttachmentURL,
        });
        void recordAnalyticsEvent(provider, 'enquiry_click');
        setFeedback({ type: 'ok', text: 'Enquiry sent. Track responses in your dashboard.' });
        setSubject('');
        setDescription('');
        setEnquiryAttachmentURL('');
      } else if (actionTab === 'quote') {
        await requestQuotation({
          provider,
          serviceTitle: subject || chosenService?.title || provider.primaryCategory,
          description,
        });
        void recordAnalyticsEvent(provider, 'quote_request');
        setFeedback({
          type: 'ok',
          text: 'Quotation request submitted. The provider will propose pricing shortly.',
        });
        setSubject('');
        setDescription('');
      } else {
        if (bookedSlots.includes(timeSlot)) {
          setFeedback({ type: 'err', text: 'That time slot is already confirmed. Choose another.' });
          return;
        }
        await createBookingRequest({
          provider,
          serviceId: chosenService?.serviceId,
          serviceTitle: chosenService?.title || provider.primaryCategory,
          dateStr: preferredDate,
          timeSlot,
          location: locationInput,
          notes: description,
        });
        void recordAnalyticsEvent(provider, 'booking_request');
        setFeedback({
          type: 'ok',
          text: `Booking request sent for ${preferredDate} at ${timeSlot} (Africa/Johannesburg).`,
        });
        setDescription('');
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await submitReport({
        targetType: 'provider',
        targetId: provider.providerId,
        reason: reportReason,
        description: reportDesc,
      });
      setReportOpen(false);
      setReportDesc('');
      setFeedback({ type: 'ok', text: 'Report submitted for administrator review.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not submit report.',
      });
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
      {provider.isDemo && (
        <div className="mb-6 rounded-xl bg-[#FFF8EB] border border-[#E5A23B]/40 px-5 py-3.5 text-sm text-[#7A4D0B]">
          <strong>Demonstration Listing:</strong> This fictional profile illustrates how service providers appear on TAG. Verification badges and ratings are not fabricated for demo profiles.
        </div>
      )}

      {/* Storefront Header */}
      <section className="rounded-xl bg-white border border-[#E5EAF0] overflow-hidden">
        <div className="h-44 sm:h-56 bg-[#162D50] relative">
          {safeCover && !coverFailed && (
            <img
              src={safeCover}
              alt={`${provider.displayName} cover`}
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="w-full h-full object-cover opacity-80"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#162D50]/80 via-transparent to-transparent" />
        </div>

        <div className="p-6 sm:p-8 flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#F7F9FC] border border-[#E5EAF0] overflow-hidden shrink-0 flex items-center justify-center font-display text-xl font-bold text-[#162D50]">
              {safeLogo && !logoFailed ? (
                <img
                  src={safeLogo}
                  alt={provider.displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                provider.displayName.slice(0, 2).toUpperCase()
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B82]">
                <span className="font-semibold text-[#0F766E]">{provider.primaryCategory}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {[provider.suburb, provider.city, provider.province].filter(Boolean).join(', ')}
                </span>
                {provider.verificationStatus === 'verified' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#21865A]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Verified Provider
                    </span>
                  </>
                )}
              </div>

              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#162D50]">
                {provider.displayName}
              </h1>

              {provider.headline && (
                <p className="mt-1 text-sm text-[#5B6B82]">{provider.headline}</p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-[#5B6B82]">
                {provider.reviewCount > 0 ? (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#172337]">
                    <Star className="w-3.5 h-3.5 text-[#E5A23B] fill-[#E5A23B]" />
                    {provider.ratingAverage.toFixed(1)} ({provider.reviewCount} reviews)
                  </span>
                ) : (
                  <span>No verified reviews yet</span>
                )}
                {provider.yearsExperience ? (
                  <span>{provider.yearsExperience} years experience</span>
                ) : null}
                <span className="capitalize">{provider.providerType.replace('_', ' ')}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleSave}
              className={`px-4 py-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                saved
                  ? 'bg-[#162D50] border-[#162D50] text-white'
                  : 'bg-white border-[#E5EAF0] text-[#172337] hover:bg-[#F7F9FC]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              {saved ? 'Saved' : 'Save'}
            </button>

            <button
              type="button"
              onClick={handleStartChat}
              className="px-4 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              Message
            </button>

            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              aria-label="Report provider listing"
              className="px-3 py-2.5 rounded-lg border border-[#E5EAF0] hover:bg-[#F7F9FC] text-[#5B6B82] text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Report
            </button>
          </div>
        </div>
      </section>

      {reportOpen && (
        <form
          onSubmit={handleSubmitReport}
          className="mt-6 rounded-xl bg-white border border-[#D9534F]/40 p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#172337]">
            Report Listing or Conduct
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E5EAF0] text-sm"
            >
              <option>Misleading information</option>
              <option>Suspicious or fraudulent activity</option>
              <option>Unverified credential claim</option>
              <option>Inappropriate content</option>
            </select>
            <input
              required
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              placeholder="Provide details for our moderation team"
              className="px-3 py-2 rounded-lg border border-[#E5EAF0] text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#D9534F] text-white text-xs font-semibold cursor-pointer"
            >
              Submit Report
            </button>
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="px-4 py-2 rounded-lg border border-[#E5EAF0] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Main Two-Column Content + Contact & Booking Panel */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* About */}
          <section className="rounded-xl bg-white border border-[#E5EAF0] p-6 sm:p-7">
            <h2 className="font-display text-xl font-bold text-[#162D50]">About</h2>
            <p className="mt-3 text-sm text-[#172337] leading-relaxed whitespace-pre-line">
              {provider.description}
            </p>

            <div className="mt-6 pt-5 border-t border-[#E5EAF0] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-[#5B6B82]">Service Delivery</p>
                <p className="mt-1 text-[#172337]">
                  {provider.serviceDeliveryTypes
                    .map((d) =>
                      d === 'mobile'
                        ? 'Travels to customer'
                        : d === 'remote'
                          ? 'Remote / Online'
                          : 'Physical premises'
                    )
                    .join(' · ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#5B6B82]">Languages Spoken</p>
                <p className="mt-1 text-[#172337]">
                  {(provider.languages && provider.languages.length > 0
                    ? provider.languages
                    : ['English']
                  ).join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#5B6B82]">Areas Served</p>
                <p className="mt-1 text-[#172337]">
                  {(provider.serviceAreas && provider.serviceAreas.length > 0
                    ? provider.serviceAreas
                    : [provider.city, provider.province]
                  ).join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#5B6B82]">Operating Hours</p>
                <p className="mt-1 text-[#172337]">
                  {provider.operatingHours || 'By appointment'}
                  {provider.weekendAvailable ? ' · Weekends available' : ''}
                  {provider.emergencyAvailable ? ' · Emergency call-outs' : ''}
                </p>
              </div>
            </div>

            {(safeWebsite || whatsappClean) && (
              <div className="mt-5 pt-4 border-t border-[#E5EAF0] flex flex-wrap gap-4 text-xs">
                {safeWebsite && (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#162D50] hover:underline"
                  >
                    Visit Provider Website &rarr;
                  </a>
                )}
                {whatsappClean && (
                  <a
                    href={`https://wa.me/${whatsappClean}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#21865A] hover:underline"
                  >
                    WhatsApp Business Contact &rarr;
                  </a>
                )}
              </div>
            )}
          </section>

          {/* Services Offered */}
          <section className="rounded-xl bg-white border border-[#E5EAF0] p-6 sm:p-7">
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Services Offered
            </h2>
            {services.length === 0 ? (
              <p className="mt-3 text-sm text-[#5B6B82]">
                No individual service packages listed yet. Send an enquiry or quotation request on the right.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[#E5EAF0]">
                {services.map((svc) => (
                  <div
                    key={svc.serviceId}
                    className="py-4 first:pt-1 last:pb-1 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="max-w-lg">
                      <p className="text-xs text-[#0F766E] font-semibold">
                        {svc.categoryName}
                        {svc.subcategory ? ` · ${svc.subcategory}` : ''}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#172337]">
                        {svc.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#5B6B82]">{svc.description}</p>
                      {svc.duration && (
                        <p className="mt-1.5 text-xs text-[#5B6B82]">
                          Typical duration: {svc.duration}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-bold text-[#162D50]">
                        {formatServicePrice(svc)}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedServiceId(svc.serviceId);
                          setActionTab('quote');
                        }}
                        className="mt-2 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                      >
                        Request quote
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Portfolio Gallery */}
          {provider.portfolioURLs && provider.portfolioURLs.length > 0 && (
            <section className="rounded-xl bg-white border border-[#E5EAF0] p-6 sm:p-7">
              <h2 className="font-display text-xl font-bold text-[#162D50]">Portfolio</h2>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                {provider.portfolioURLs
                  .map((url) => sanitizeExternalUrl(url))
                  .filter((u): u is string => Boolean(u))
                  .map((safeUrl, idx) => (
                    <img
                      key={`${safeUrl}-${idx}`}
                      src={safeUrl}
                      alt={`${provider.displayName} portfolio sample ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full aspect-square object-cover rounded-lg border border-[#E5EAF0]"
                    />
                  ))}
              </div>
            </section>
          )}

          {/* Reviews */}
          <section className="rounded-xl bg-white border border-[#E5EAF0] p-6 sm:p-7">
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Customer Reviews
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-[#5B6B82]">
                No completed booking reviews yet. Reviews can only be submitted after a completed platform booking.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-[#E5EAF0]">
                {reviews.map((rev) => (
                  <div key={rev.reviewId} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex items-center justify-between text-xs text-[#5B6B82]">
                      <span className="font-semibold text-[#172337]">{rev.customerName}</span>
                      <span>{formatTimestamp(rev.createdAt)}</span>
                    </div>
                    <p className="mt-1 font-mono tabular-nums text-xs font-bold text-[#E5A23B]">
                      {rev.rating} / 5 Stars
                    </p>
                    <p className="mt-2 text-sm text-[#172337]">{rev.comment}</p>
                    {rev.providerResponse && (
                      <div className="mt-3 rounded-lg bg-[#F7F9FC] border border-[#E5EAF0] p-3 text-xs text-[#5B6B82]">
                        <span className="font-semibold text-[#162D50]">Provider response: </span>
                        {rev.providerResponse}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Contact, Quote & Booking Panel */}
        <aside className="lg:col-span-5 rounded-xl bg-white border border-[#E5EAF0] p-6 lg:sticky lg:top-24">
          <div
            role="tablist"
            aria-label="Provider contact options"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F7F9FC] border border-[#E5EAF0]"
          >
            {(
              [
                { id: 'enquiry', label: 'Enquiry' },
                { id: 'quote', label: 'Quotation' },
                { id: 'booking', label: 'Book Slot' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={actionTab === tab.id}
                onClick={() => {
                  setActionTab(tab.id);
                  setFeedback(null);
                }}
                className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  actionTab === tab.id
                    ? 'bg-[#162D50] text-white'
                    : 'text-[#5B6B82] hover:text-[#172337]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmitPanel} className="mt-5 space-y-4">
            {services.length > 0 && (
              <div>
                <label htmlFor="prov-service-select" className="block text-xs font-semibold text-[#172337] mb-1">
                  Service
                </label>
                <select
                  id="prov-service-select"
                  value={selectedServiceId || services[0]?.serviceId || ''}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
                >
                  {services.map((s) => (
                    <option key={s.serviceId} value={s.serviceId}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {actionTab !== 'booking' && (
              <div>
                <label htmlFor="prov-subject-input" className="block text-xs font-semibold text-[#172337] mb-1">
                  {actionTab === 'enquiry' ? 'Subject' : 'Requested Service / Scope'}
                </label>
                <input
                  id="prov-subject-input"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={
                    actionTab === 'enquiry'
                      ? 'e.g. Emergency geyser inspection'
                      : 'e.g. Full brand identity & print kit'
                  }
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
            )}

            {actionTab === 'booking' && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="prov-booking-date" className="block text-xs font-semibold text-[#172337] mb-1">
                    Appointment Date (Africa/Johannesburg)
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#5B6B82] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="prov-booking-date"
                      type="date"
                      required
                      min={new Date().toISOString().slice(0, 10)}
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#E5EAF0] text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <p className="block text-xs font-semibold text-[#172337] mb-1.5">
                    Select Time Slot
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(provider.availabilitySlots && provider.availabilitySlots.length > 0
                      ? provider.availabilitySlots
                      : DEFAULT_TIME_SLOTS
                    ).map((slot) => {
                      const taken = bookedSlots.includes(slot);
                      const active = timeSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={taken}
                          aria-pressed={active}
                          onClick={() => setTimeSlot(slot)}
                          className={`py-2 rounded-lg border text-xs font-mono tabular-nums font-semibold transition-colors ${
                            taken
                              ? 'bg-[#F7F9FC] border-[#E5EAF0] text-slate-400 line-through cursor-not-allowed'
                              : active
                                ? 'bg-[#0F766E] border-[#0F766E] text-white cursor-pointer'
                                : 'bg-white border-[#E5EAF0] text-[#172337] hover:border-[#162D50] cursor-pointer'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {actionTab !== 'quote' && (
              <div>
                <label htmlFor="prov-location-input" className="block text-xs font-semibold text-[#172337] mb-1">
                  Service Location (optional)
                </label>
                <input
                  id="prov-location-input"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Suburb or city"
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
            )}

            {actionTab === 'enquiry' && (
              <>
                <div>
                  <label htmlFor="prov-contact-pref" className="block text-xs font-semibold text-[#172337] mb-1">
                    Preferred Contact Method
                  </label>
                  <select
                    id="prov-contact-pref"
                    value={contactPreference}
                    onChange={(e) =>
                      setContactPreference(
                        e.target.value as 'in_app' | 'email' | 'phone' | 'whatsapp'
                      )
                    }
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
                  >
                    <option value="in_app">In-App Messaging</option>
                    <option value="email">Email</option>
                    <option value="phone">Phone Call</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="prov-enquiry-photo" className="block text-xs font-semibold text-[#172337] mb-1">
                    Supporting Photo (optional, max 4 MB)
                  </label>
                  <input
                    id="prov-enquiry-photo"
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingAttachment(true);
                      try {
                        const url = await uploadMarketplaceImage(f, 'enquiries');
                        setEnquiryAttachmentURL(url);
                      } catch (err) {
                        setFeedback({
                          type: 'err',
                          text: err instanceof Error ? err.message : 'Upload failed.',
                        });
                      } finally {
                        setUploadingAttachment(false);
                      }
                    }}
                    className="text-xs text-[#5B6B82]"
                  />
                  {uploadingAttachment && (
                    <p className="mt-1 text-xs font-medium text-[#0F766E]">Uploading photo...</p>
                  )}
                  {enquiryAttachmentURL && (
                    <img
                      src={enquiryAttachmentURL}
                      alt="Enquiry attachment preview"
                      className="mt-2 w-16 h-16 rounded-lg object-cover border border-[#E5EAF0]"
                    />
                  )}
                </div>
              </>
            )}

            <div>
              <label htmlFor="prov-notes-input" className="block text-xs font-semibold text-[#172337] mb-1">
                {actionTab === 'booking' ? 'Notes for Provider' : 'Describe What You Need'}
              </label>
              <textarea
                id="prov-notes-input"
                required={actionTab !== 'booking'}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share scope, dimensions, urgency, or access details..."
                className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] text-sm resize-y"
              />
            </div>

            {feedback && (
              <div
                role={feedback.type === 'err' ? 'alert' : 'status'}
                aria-live="polite"
                className={`rounded-lg px-3.5 py-2.5 text-xs font-medium ${
                  feedback.type === 'ok'
                    ? 'bg-[#EAF6F0] text-[#21865A] border border-[#21865A]/20'
                    : 'bg-[#FDF0EF] text-[#D9534F] border border-[#D9534F]/20'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 rounded-lg bg-[#162D50] hover:bg-[#243F61] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {!user
                ? 'Sign In to Continue'
                : submitting
                  ? 'Sending...'
                  : actionTab === 'enquiry'
                    ? 'Send Enquiry'
                    : actionTab === 'quote'
                      ? 'Request Quotation'
                      : 'Request Booking'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
