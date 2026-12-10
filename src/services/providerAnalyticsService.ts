import {
  AnalyticsEvent,
  Booking,
  Enquiry,
  Quotation,
  Review,
  ServiceListing,
} from '../types/marketplace';

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  views: number;
  enquiries: number;
  bookings: number;
  total: number;
}

export interface ProviderAnalyticsSummary {
  totalViews: number;
  enquiryClicks: number;
  quoteRequests: number;
  bookingRequests: number;
  totalEnquiries: number;
  newEnquiries: number;
  inProgressEnquiries: number;
  resolvedEnquiries: number;
  totalQuotes: number;
  pendingQuotes: number;
  respondedQuotes: number;
  acceptedQuotes: number;
  declinedQuotes: number;
  quoteAcceptanceRate: number;
  pendingPipelineZar: number;
  acceptedPipelineZar: number;
  totalBookings: number;
  activeBookings: number;
  completedBookings: number;
  cancelledOrNoShowBookings: number;
  bookingCompletionRate: number;
  totalServices: number;
  publishedServices: number;
  pausedServices: number;
  averageRating: number;
  totalReviews: number;
  repliedReviews: number;
  viewToLeadRate: number;
  last7Days: DailyActivityPoint[];
}

export function extractTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts instanceof Date) return ts.getTime();
  if (
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (
    typeof ts === 'object' &&
    'seconds' in ts &&
    typeof (ts as { seconds: number }).seconds === 'number'
  ) {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function toDayKey(ms: number): string {
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeProviderAnalyticsSummary(input: {
  events: AnalyticsEvent[];
  enquiries: Enquiry[];
  quotations: Quotation[];
  bookings: Booking[];
  reviews: Review[];
  services: ServiceListing[];
  nowMs?: number;
}): ProviderAnalyticsSummary {
  const {
    events,
    enquiries,
    quotations,
    bookings,
    reviews,
    services,
    nowMs = Date.now(),
  } = input;

  const totalViews = events.filter((e) => e.eventType === 'profile_view').length;
  const enquiryClicks = events.filter((e) => e.eventType === 'enquiry_click').length;
  const quoteRequests = events.filter((e) => e.eventType === 'quote_request').length;
  const bookingRequests = events.filter((e) => e.eventType === 'booking_request').length;

  const newEnquiries = enquiries.filter((e) => e.status === 'new').length;
  const inProgressEnquiries = enquiries.filter((e) => e.status === 'in_progress').length;
  const resolvedEnquiries = enquiries.filter((e) => e.status === 'resolved').length;

  const pendingQuotes = quotations.filter((q) => q.status === 'pending').length;
  const respondedQuotes = quotations.filter(
    (q) => q.status === 'responded' || q.status === 'viewed'
  ).length;
  const acceptedQuotes = quotations.filter((q) => q.status === 'accepted').length;
  const declinedQuotes = quotations.filter(
    (q) => q.status === 'declined' || q.status === 'expired' || q.status === 'cancelled'
  ).length;

  const decidedQuotes = acceptedQuotes + quotations.filter((q) => q.status === 'declined').length;
  const quoteAcceptanceRate =
    decidedQuotes > 0 ? Math.round((acceptedQuotes / decidedQuotes) * 100) : 0;

  const pendingPipelineZar = quotations
    .filter((q) => q.status === 'responded' || q.status === 'viewed')
    .reduce((sum, q) => sum + (Number(q.amount) || 0), 0);
  const acceptedPipelineZar = quotations
    .filter((q) => q.status === 'accepted')
    .reduce((sum, q) => sum + (Number(q.amount) || 0), 0);

  const activeBookings = bookings.filter(
    (b) => b.status === 'requested' || b.status === 'confirmed' || b.status === 'rescheduled'
  ).length;
  const completedBookings = bookings.filter((b) => b.status === 'completed').length;
  const cancelledOrNoShowBookings = bookings.filter(
    (b) => b.status === 'cancelled' || b.status === 'no_show'
  ).length;
  const resolvedBookings = completedBookings + cancelledOrNoShowBookings;
  const bookingCompletionRate =
    resolvedBookings > 0 ? Math.round((completedBookings / resolvedBookings) * 100) : 0;

  const publishedServices = services.filter((s) => s.status === 'published').length;
  const pausedServices = services.filter((s) => s.status === 'paused').length;

  const publishedReviews = reviews.filter((r) => r.status === 'published');
  const totalReviews = publishedReviews.length;
  const averageRating =
    totalReviews > 0
      ? Number(
          (
            publishedReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) /
            totalReviews
          ).toFixed(1)
        )
      : 0;
  const repliedReviews = publishedReviews.filter(
    (r) => Boolean(r.providerResponse && r.providerResponse.trim().length > 0)
  ).length;

  const totalLeads = enquiries.length + quotations.length + bookings.length;
  const viewToLeadRate = totalViews > 0 ? Math.min(100, Math.round((totalLeads / totalViews) * 100)) : 0;

  // Build rolling 7-day buckets from real Firestore timestamps
  const buckets = new Map<string, DailyActivityPoint>();
  const dayKeys: string[] = [];
  const DAY_MS = 86_400_000;
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayDate = new Date(nowMs - offset * DAY_MS);
    const key = toDayKey(dayDate.getTime());
    const label = dayDate.toLocaleDateString('en-ZA', {
      month: 'short',
      day: 'numeric',
    });
    dayKeys.push(key);
    buckets.set(key, {
      dateKey: key,
      label,
      views: 0,
      enquiries: 0,
      bookings: 0,
      total: 0,
    });
  }

  for (const evt of events) {
    const ms = extractTimestampMs(evt.createdAt);
    if (!ms) continue;
    const bucket = buckets.get(toDayKey(ms));
    if (!bucket) continue;
    if (evt.eventType === 'profile_view') bucket.views += 1;
    else if (evt.eventType === 'enquiry_click' || evt.eventType === 'quote_request') {
      bucket.enquiries += 1;
    } else if (evt.eventType === 'booking_request') {
      bucket.bookings += 1;
    }
    bucket.total += 1;
  }

  for (const enq of enquiries) {
    const ms = extractTimestampMs(enq.createdAt);
    if (!ms) continue;
    const bucket = buckets.get(toDayKey(ms));
    if (bucket) {
      bucket.enquiries += 1;
      bucket.total += 1;
    }
  }

  for (const bk of bookings) {
    const ms = extractTimestampMs(bk.createdAt);
    if (!ms) continue;
    const bucket = buckets.get(toDayKey(ms));
    if (bucket) {
      bucket.bookings += 1;
      bucket.total += 1;
    }
  }

  return {
    totalViews,
    enquiryClicks,
    quoteRequests,
    bookingRequests,
    totalEnquiries: enquiries.length,
    newEnquiries,
    inProgressEnquiries,
    resolvedEnquiries,
    totalQuotes: quotations.length,
    pendingQuotes,
    respondedQuotes,
    acceptedQuotes,
    declinedQuotes,
    quoteAcceptanceRate,
    pendingPipelineZar,
    acceptedPipelineZar,
    totalBookings: bookings.length,
    activeBookings,
    completedBookings,
    cancelledOrNoShowBookings,
    bookingCompletionRate,
    totalServices: services.length,
    publishedServices,
    pausedServices,
    averageRating,
    totalReviews,
    repliedReviews,
    viewToLeadRate,
    last7Days: dayKeys.map((key) => buckets.get(key)!),
  };
}
