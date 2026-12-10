import { useMemo } from 'react';
import { BarChart3, Star, TrendingUp } from 'lucide-react';
import { computeProviderAnalyticsSummary } from '../../services/providerAnalyticsService';
import {
  AnalyticsEvent,
  Booking,
  Enquiry,
  ProviderProfile,
  Quotation,
  Review,
  ServiceListing,
} from '../../types/marketplace';
import { formatTimestamp } from '../../utils/formatters';

interface ProviderAnalyticsPanelProps {
  provider: ProviderProfile;
  events: AnalyticsEvent[];
  enquiries: Enquiry[];
  quotations: Quotation[];
  bookings: Booking[];
  reviews: Review[];
  services: ServiceListing[];
}

const EVENT_LABELS: Record<AnalyticsEvent['eventType'], string> = {
  profile_view: 'Profile Viewed',
  enquiry_click: 'Enquiry Started',
  quote_request: 'Quote Requested',
  booking_request: 'Booking Requested',
};

export function ProviderAnalyticsPanel({
  provider,
  events,
  enquiries,
  quotations,
  bookings,
  reviews,
  services,
}: ProviderAnalyticsPanelProps) {
  const summary = useMemo(
    () =>
      computeProviderAnalyticsSummary({
        events,
        enquiries,
        quotations,
        bookings,
        reviews,
        services,
      }),
    [events, enquiries, quotations, bookings, reviews, services]
  );

  const maxDailyTotal = useMemo(
    () => Math.max(1, ...summary.last7Days.map((d) => d.total)),
    [summary.last7Days]
  );

  return (
    <div className="space-y-6">
      {/* Top KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-[#E5EAF0] p-4">
          <p className="text-xs text-[#5B6B82]">Profile Views</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#162D50]">
            {summary.totalViews}
          </p>
          <p className="mt-1 text-xs text-[#5B6B82] font-mono tabular-nums">
            Lead rate: {summary.viewToLeadRate}%
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#E5EAF0] p-4">
          <p className="text-xs text-[#5B6B82]">Enquiries Received</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#162D50]">
            {summary.totalEnquiries}
          </p>
          <p className="mt-1 text-xs text-[#5B6B82] font-mono tabular-nums">
            {summary.newEnquiries} new · {summary.resolvedEnquiries} resolved
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#E5EAF0] p-4">
          <p className="text-xs text-[#5B6B82]">Quotes Accepted</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#162D50]">
            {summary.acceptedQuotes} / {summary.totalQuotes}
          </p>
          <p className="mt-1 text-xs text-[#0F766E] font-mono tabular-nums font-semibold">
            Win rate: {summary.quoteAcceptanceRate}%
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#E5EAF0] p-4">
          <p className="text-xs text-[#5B6B82]">Bookings Completed</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-[#162D50]">
            {summary.completedBookings} / {summary.totalBookings}
          </p>
          <p className="mt-1 text-xs text-[#5B6B82] font-mono tabular-nums">
            {summary.activeBookings} active · {summary.bookingCompletionRate}% rate
          </p>
        </div>
      </div>

      {/* Revenue Pipeline & Reputation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white border border-[#E5EAF0] p-5">
          <p className="text-xs font-semibold text-[#5B6B82]">Open Quoted Pipeline</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#162D50]">
            ZAR {summary.pendingPipelineZar.toLocaleString('en-ZA')}
          </p>
          <p className="mt-1 text-xs text-[#5B6B82]">
            {summary.respondedQuotes} active quote proposals awaiting client decision
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#E5EAF0] p-5">
          <p className="text-xs font-semibold text-[#5B6B82]">Accepted Quotation Value</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#21865A]">
            ZAR {summary.acceptedPipelineZar.toLocaleString('en-ZA')}
          </p>
          <p className="mt-1 text-xs text-[#5B6B82]">
            Across {summary.acceptedQuotes} accepted customer quotes
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#E5EAF0] p-5">
          <p className="text-xs font-semibold text-[#5B6B82]">Customer Rating &amp; Catalog</p>
          <div className="mt-2 flex items-center gap-2">
            <Star className="w-5 h-5 text-[#E5A23B] fill-[#E5A23B]" />
            <p className="font-mono tabular-nums text-2xl font-bold text-[#162D50]">
              {(summary.totalReviews > 0 ? summary.averageRating : provider.ratingAverage).toFixed(1)}
            </p>
            <span className="text-xs text-[#5B6B82] font-mono tabular-nums">
              ({summary.totalReviews} reviews)
            </span>
          </div>
          <p className="mt-1 text-xs text-[#5B6B82] font-mono tabular-nums">
            {summary.repliedReviews}/{summary.totalReviews} replied · {summary.publishedServices} live services
          </p>
        </div>
      </div>

      {/* 7-Day Activity Breakdown */}
      <div className="rounded-xl bg-white border border-[#E5EAF0] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#17A89B]" />
            <h2 className="font-display text-base font-bold text-[#162D50]">
              7-Day Marketplace Activity
            </h2>
          </div>
          <span className="text-xs text-[#5B6B82]">
            Derived from Firestore events, enquiries, and bookings
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 pt-2 items-end h-40">
          {summary.last7Days.map((day) => {
            const heightPct = Math.round((day.total / maxDailyTotal) * 100);
            return (
              <div key={day.dateKey} className="flex flex-col items-center h-full justify-end gap-1.5">
                <span className="font-mono tabular-nums text-xs font-semibold text-[#162D50]">
                  {day.total}
                </span>
                <div className="w-full max-w-[38px] flex-1 bg-[#F7F9FC] border border-[#E5EAF0] rounded-md flex items-end overflow-hidden p-0.5">
                  <div
                    className="w-full rounded-sm bg-[#162D50] transition-all"
                    style={{ height: `${day.total > 0 ? Math.max(10, heightPct) : 0}%` }}
                    title={`${day.label}: ${day.views} views, ${day.enquiries} enquiries/quotes, ${day.bookings} bookings`}
                  />
                </div>
                <span className="text-[11px] font-mono text-[#5B6B82] whitespace-nowrap">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Funnel & Event Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-[#E5EAF0] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#17A89B]" />
            <h3 className="font-display text-base font-bold text-[#162D50]">
              Storefront Telemetry Breakdown
            </h3>
          </div>
          <div className="divide-y divide-[#E5EAF0] text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#5B6B82]">Profile Views Logged</span>
              <span className="font-mono tabular-nums font-semibold text-[#172337]">
                {summary.totalViews}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#5B6B82]">Enquiry Intent Events</span>
              <span className="font-mono tabular-nums font-semibold text-[#172337]">
                {summary.enquiryClicks}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#5B6B82]">Quote Request Events</span>
              <span className="font-mono tabular-nums font-semibold text-[#172337]">
                {summary.quoteRequests}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#5B6B82]">Booking Request Events</span>
              <span className="font-mono tabular-nums font-semibold text-[#172337]">
                {summary.bookingRequests}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-[#E5EAF0] p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[#162D50]">
            Recent Activity Log
          </h3>
          {events.length === 0 ? (
            <p className="text-sm text-[#5B6B82] py-4">
              No interaction events recorded yet. Activity appears automatically as seekers view your profile and request quotes or bookings.
            </p>
          ) : (
            <div className="divide-y divide-[#E5EAF0] max-h-60 overflow-y-auto">
              {events.slice(0, 15).map((evt) => (
                <div
                  key={evt.eventId}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-[#172337]">
                    {EVENT_LABELS[evt.eventType] || evt.eventType}
                  </span>
                  <span className="font-mono text-[#5B6B82]">
                    {formatTimestamp(evt.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
