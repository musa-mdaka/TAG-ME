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
import {
  DEMO_REVIEWS_BY_PROVIDER,
  DEMO_SERVICES,
  findDemoProviderByIdOrSlug,
} from '../data/demoCatalog';
import { uploadMarketplaceImage } from '../firebase/storage';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import {
  createBookingRequest,
  createEnquiry,
  fetchBookedSlotsForProviderDate,
  fetchPlatformSettings,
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
import {
  formatServicePrice,
  formatTimestamp,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
} from '../utils/formatters';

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
      ? `${provider.displayName} · ${provider.primaryCategory} in ${provider.city} · TAG ME`
      : 'Service Provider Profile · TAG ME',
    description: provider
      ? provider.headline || provider.description.slice(0, 155)
      : 'View verified service listings, availability, and customer reviews on TAG ME.',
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
        const [live, cfg] = await Promise.all([
          fetchProviderByIdOrSlug(slugOrId),
          fetchPlatformSettings().catch(() => null),
        ]);
        if (!active) return;

        const demoAllowed = cfg ? cfg.demoListingsEnabled : true;
        let resolved: ProviderProfile | null = live;
        if (resolved?.isDemo && !demoAllowed) {
          resolved = null;
        }
        if (!resolved && demoAllowed) {
          resolved = findDemoProviderByIdOrSlug(slugOrId);
        }

        setProvider(resolved);
        if (resolved) {
          const [svcs, revs] = await Promise.all([
            fetchServicesByProvider(resolved.providerId, false).catch(() => []),
            fetchReviewsForProvider(resolved.providerId).catch(() => []),
          ]);
          if (!active) return;

          const resolvedServices =
            resolved.isDemo && svcs.length === 0
              ? DEMO_SERVICES.filter((s) => s.providerId === resolved!.providerId)
              : svcs;
          const resolvedReviews =
            resolved.isDemo && revs.length === 0
              ? DEMO_REVIEWS_BY_PROVIDER[resolved.providerId] || []
              : revs;

          setServices(resolvedServices);
          setReviews(resolvedReviews);
          void recordAnalyticsEvent(resolved, 'profile_view');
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
        <div className="h-64 rounded-3xl bg-white border border-black/[0.06] animate-pulse" />
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="apple-card max-w-lg mx-auto p-10">
          <h1 className="font-display text-2xl font-bold text-[#1D1D1F]">
            Provider Profile Not Found
          </h1>
          <p className="mt-2 text-sm text-[#6E6E73]">
            This listing may have been unpublished or moved.
          </p>
          <Link
            to="/explore"
            className="mt-5 inline-block px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold transition-colors"
          >
            Back to Explore
          </Link>
        </div>
      </div>
    );
  }

  const chosenService = services.find((s) => s.serviceId === selectedServiceId) || services[0];
  const safeWebsite = sanitizeExternalUrl(provider.website);
  const safeCover = sanitizeMediaUrl(provider.coverURL);
  const safeLogo = sanitizeMediaUrl(provider.logoURL);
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
        <div className="mb-6 rounded-2xl bg-[#FFF8EB] border border-[#E5A23B]/40 px-5 py-3.5 text-sm text-[#7A4D0B]">
          <strong>Demonstration Listing:</strong> This curated sample business illustrates how providers, pricing packages, portfolio proof, and reviews appear on TAG ME.
        </div>
      )}

      {/* Storefront Header */}
      <section className="apple-card overflow-hidden tag-animate-fade-up">
        <div className="h-48 sm:h-60 bg-[#0B0F17] relative overflow-hidden">
          {safeCover && !coverFailed && (
            <img
              src={safeCover}
              alt={`${provider.displayName} cover`}
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="w-full h-full object-cover opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17]/80 via-transparent to-transparent" />
        </div>

        <div className="p-6 sm:p-8 flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] overflow-hidden shrink-0 flex items-center justify-center font-display text-xl font-bold text-[#1D1D1F]">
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
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6E73]">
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

              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#1D1D1F] tracking-[-0.025em]">
                {provider.displayName}
              </h1>

              {provider.headline && (
                <p className="mt-1 text-sm text-[#6E6E73]">{provider.headline}</p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-[#6E6E73]">
                {provider.reviewCount > 0 ? (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#1D1D1F]">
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
              className={`px-4 py-2.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                saved
                  ? 'bg-[#1D1D1F] border-[#1D1D1F] text-white'
                  : 'bg-[#F5F5F7] border-black/[0.08] text-[#1D1D1F] hover:bg-white'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              {saved ? 'Saved' : 'Save'}
            </button>

            <button
              type="button"
              onClick={handleStartChat}
              className="px-5 py-2.5 rounded-full bg-[#0066CC] hover:bg-[#0052A3] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              Message
            </button>

            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              aria-label="Report provider listing"
              className="px-3.5 py-2.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] hover:bg-white text-[#6E6E73] text-xs inline-flex items-center gap-1 cursor-pointer transition-colors"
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
          className="mt-6 rounded-3xl bg-white border border-[#D9534F]/40 p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-display text-base font-bold text-[#1D1D1F]">
            Report Listing or Conduct
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm"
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
              className="px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#D9534F] text-white text-xs font-semibold cursor-pointer"
            >
              Submit Report
            </button>
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="px-4 py-2 rounded-full border border-black/[0.08] text-xs font-semibold cursor-pointer"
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
          <section className="apple-card p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">About</h2>
            <p className="mt-3 text-sm text-[#1D1D1F] leading-relaxed whitespace-pre-line">
              {provider.description}
            </p>

            <div className="mt-6 pt-5 border-t border-black/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs font-semibold text-[#6E6E73]">Service Delivery</p>
                <p className="mt-1 text-[#1D1D1F]">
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
                <p className="text-xs font-semibold text-[#6E6E73]">Languages Spoken</p>
                <p className="mt-1 text-[#1D1D1F]">
                  {(provider.languages && provider.languages.length > 0
                    ? provider.languages
                    : ['English']
                  ).join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#6E6E73]">Areas Served</p>
                <p className="mt-1 text-[#1D1D1F]">
                  {(provider.serviceAreas && provider.serviceAreas.length > 0
                    ? provider.serviceAreas
                    : [provider.city, provider.province]
                  ).join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#6E6E73]">Operating Hours</p>
                <p className="mt-1 text-[#1D1D1F]">
                  {provider.operatingHours || 'By appointment'}
                  {provider.weekendAvailable ? ' · Weekends available' : ''}
                  {provider.emergencyAvailable ? ' · Emergency call-outs' : ''}
                </p>
              </div>
            </div>

            {(safeWebsite || whatsappClean) && (
              <div className="mt-5 pt-4 border-t border-black/[0.06] flex flex-wrap gap-3 text-xs">
                {safeWebsite && (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-1.5 rounded-full bg-[#F5F5F7] hover:bg-[#1D1D1F] hover:text-white font-semibold text-[#1D1D1F] transition-colors"
                  >
                    Visit Provider Website &rarr;
                  </a>
                )}
                {whatsappClean && (
                  <a
                    href={`https://wa.me/${whatsappClean}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-1.5 rounded-full bg-[#EAF6F0] hover:bg-[#21865A] hover:text-white font-semibold text-[#21865A] transition-colors"
                  >
                    WhatsApp Business Contact &rarr;
                  </a>
                )}
              </div>
            )}
          </section>

          {/* Services Offered */}
          <section className="apple-card p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Services Offered
            </h2>
            {services.length === 0 ? (
              <p className="mt-3 text-sm text-[#6E6E73]">
                No individual service packages listed yet. Send an enquiry or quotation request on the right.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-black/[0.06]">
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
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#1D1D1F]">
                        {svc.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#6E6E73]">{svc.description}</p>
                      {svc.duration && (
                        <p className="mt-1.5 text-xs text-[#6E6E73]">
                          Typical duration: {svc.duration}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <p className="font-mono tabular-nums text-sm font-bold text-[#1D1D1F]">
                        {formatServicePrice(svc)}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedServiceId(svc.serviceId);
                          setActionTab('quote');
                        }}
                        className="mt-2 px-3.5 py-1 rounded-full bg-[#F5F5F7] hover:bg-[#0066CC] hover:text-white text-xs font-semibold text-[#0066CC] cursor-pointer transition-colors"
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
            <section className="apple-card p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-[#1D1D1F]">Portfolio</h2>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                {provider.portfolioURLs
                  .map((url) => sanitizeMediaUrl(url))
                  .filter((u): u is string => Boolean(u))
                  .map((safeUrl, idx) => (
                    <div
                      key={`${safeUrl}-${idx}`}
                      className="overflow-hidden rounded-2xl border border-black/[0.07] group"
                    >
                      <img
                        src={safeUrl}
                        alt={`${provider.displayName} portfolio sample ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full aspect-square object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* Reviews */}
          <section className="apple-card p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Customer Reviews
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-[#6E6E73]">
                No completed booking reviews yet. Reviews can only be submitted after a completed platform booking.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-black/[0.06]">
                {reviews.map((rev) => (
                  <div key={rev.reviewId} className="py-4 first:pt-1 last:pb-1">
                    <div className="flex items-center justify-between text-xs text-[#6E6E73]">
                      <span className="font-semibold text-[#1D1D1F]">{rev.customerName}</span>
                      <span>{formatTimestamp(rev.createdAt)}</span>
                    </div>
                    <p className="mt-1 font-mono tabular-nums text-xs font-bold text-[#E5A23B]">
                      {rev.rating} / 5 Stars
                    </p>
                    <p className="mt-2 text-sm text-[#1D1D1F]">{rev.comment}</p>
                    {rev.providerResponse && (
                      <div className="mt-3 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] p-3.5 text-xs text-[#6E6E73]">
                        <span className="font-semibold text-[#1D1D1F]">Provider response: </span>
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
        <aside className="lg:col-span-5 apple-card p-6 sm:p-7 lg:sticky lg:top-24">
          <div
            role="tablist"
            aria-label="Provider contact options"
            className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F5F5F7] border border-black/[0.06]"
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
                className={`py-2 px-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  actionTab === tab.id
                    ? 'bg-[#1D1D1F] text-white shadow-sm'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmitPanel} className="mt-5 space-y-4">
            {services.length > 0 && (
              <div>
                <label htmlFor="prov-service-select" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Service
                </label>
                <select
                  id="prov-service-select"
                  value={selectedServiceId || services[0]?.serviceId || ''}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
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
                <label htmlFor="prov-subject-input" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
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
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
            )}

            {actionTab === 'booking' && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="prov-booking-date" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                    Appointment Date (Africa/Johannesburg)
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#6E6E73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="prov-booking-date"
                      type="date"
                      required
                      min={new Date().toISOString().slice(0, 10)}
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#0066CC]"
                    />
                  </div>
                </div>

                <div>
                  <p className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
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
                          className={`py-2 rounded-full border text-xs font-mono tabular-nums font-semibold transition-all ${
                            taken
                              ? 'bg-[#F5F5F7] border-black/[0.05] text-slate-400 line-through cursor-not-allowed'
                              : active
                                ? 'bg-[#0066CC] border-[#0066CC] text-white cursor-pointer shadow-sm'
                                : 'bg-[#F5F5F7] border-black/[0.08] text-[#1D1D1F] hover:bg-white cursor-pointer'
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
                <label htmlFor="prov-location-input" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Service Location (optional)
                </label>
                <input
                  id="prov-location-input"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Suburb or city"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
            )}

            {actionTab === 'enquiry' && (
              <>
                <div>
                  <label htmlFor="prov-contact-pref" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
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
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                  >
                    <option value="in_app">In-App Messaging</option>
                    <option value="email">Email</option>
                    <option value="phone">Phone Call</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="prov-enquiry-photo" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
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
                    className="text-xs text-[#6E6E73]"
                  />
                  {uploadingAttachment && (
                    <p className="mt-1 text-xs font-medium text-[#0066CC]">Uploading photo...</p>
                  )}
                  {enquiryAttachmentURL && (
                    <img
                      src={enquiryAttachmentURL}
                      alt="Enquiry attachment preview"
                      className="mt-2 w-16 h-16 rounded-2xl object-cover border border-black/[0.08]"
                    />
                  )}
                </div>
              </>
            )}

            <div>
              <label htmlFor="prov-notes-input" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                {actionTab === 'booking' ? 'Notes for Provider' : 'Describe What You Need'}
              </label>
              <textarea
                id="prov-notes-input"
                required={actionTab !== 'booking'}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Share scope, dimensions, urgency, or access details..."
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm resize-y focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>

            {feedback && (
              <div
                role={feedback.type === 'err' ? 'alert' : 'status'}
                aria-live="polite"
                className={`rounded-2xl px-4 py-3 text-xs font-medium ${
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
              className="w-full py-3 px-6 rounded-full bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-60 text-white text-sm font-semibold transition-all cursor-pointer shadow-sm"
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
