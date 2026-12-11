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
        <div className="apple-card apple-card-hover p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Profile Views</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
            {summary.totalViews}
          </p>
          <p className="mt-1 text-xs text-[#6E6E73] font-mono tabular-nums">
            Lead rate: {summary.viewToLeadRate}%
          </p>
        </div>

        <div className="apple-card apple-card-hover p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Enquiries Received</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
            {summary.totalEnquiries}
          </p>
          <p className="mt-1 text-xs text-[#6E6E73] font-mono tabular-nums">
            {summary.newEnquiries} new · {summary.resolvedEnquiries} resolved
          </p>
        </div>

        <div className="apple-card apple-card-hover p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Quotes Accepted</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
            {summary.acceptedQuotes} / {summary.totalQuotes}
          </p>
          <p className="mt-1 text-xs text-[#0066CC] font-mono tabular-nums font-semibold">
            Win rate: {summary.quoteAcceptanceRate}%
          </p>
        </div>

        <div className="apple-card apple-card-hover p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Bookings Completed</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
            {summary.completedBookings} / {summary.totalBookings}
          </p>
          <p className="mt-1 text-xs text-[#6E6E73] font-mono tabular-nums">
            {summary.activeBookings} active · {summary.bookingCompletionRate}% rate
          </p>
        </div>
      </div>

      {/* Revenue Pipeline & Reputation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="apple-card p-5">
          <p className="text-xs font-semibold text-[#6E6E73]">Open Quoted Pipeline</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
            ZAR {summary.pendingPipelineZar.toLocaleString('en-ZA')}
          </p>
          <p className="mt-1 text-xs text-[#6E6E73]">
            {summary.respondedQuotes} active quote proposals awaiting client decision
          </p>
        </div>

        <div className="apple-card p-5">
          <p className="text-xs font-semibold text-[#6E6E73]">Accepted Quotation Value</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-[#21865A]">
            ZAR {summary.acceptedPipelineZar.toLocaleString('en-ZA')}
          </p>
          <p className="mt-1 text-xs text-[#6E6E73]">
            Across {summary.acceptedQuotes} accepted customer quotes
          </p>
        </div>

        <div className="apple-card p-5">
          <p className="text-xs font-semibold text-[#6E6E73]">Customer Rating &amp; Catalog</p>
          <div className="mt-2 flex items-center gap-2">
            <Star className="w-5 h-5 text-[#C9821E] fill-[#C9821E]" />
            <p className="font-mono tabular-nums text-2xl font-bold text-[#1D1D1F]">
              {(summary.totalReviews > 0 ? summary.averageRating : provider.ratingAverage).toFixed(1)}
            </p>
            <span className="text-xs text-[#6E6E73] font-mono tabular-nums">
              ({summary.totalReviews} reviews)
            </span>
          </div>
          <p className="mt-1 text-xs text-[#6E6E73] font-mono tabular-nums">
            {summary.repliedReviews}/{summary.totalReviews} replied · {summary.publishedServices} live services
          </p>
        </div>
      </div>

      {/* 7-Day Activity Breakdown */}
      <div className="apple-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#0066CC]" />
            <h2 className="font-display text-base font-bold text-[#1D1D1F]">
              7-Day Marketplace Activity
            </h2>
          </div>
          <span className="text-xs text-[#6E6E73]">
            Derived from Firestore events, enquiries, and bookings
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 pt-2 items-end h-40">
          {summary.last7Days.map((day) => {
            const heightPct = Math.round((day.total / maxDailyTotal) * 100);
            return (
              <div key={day.dateKey} className="flex flex-col items-center h-full justify-end gap-1.5">
                <span className="font-mono tabular-nums text-xs font-semibold text-[#1D1D1F]">
                  {day.total}
                </span>
                <div className="w-full max-w-[38px] flex-1 bg-[#F5F5F7] border border-black/[0.06] rounded-xl flex items-end overflow-hidden p-1">
                  <div
                    className="w-full rounded-lg bg-[#0066CC] transition-all duration-500"
                    style={{ height: `${day.total > 0 ? Math.max(12, heightPct) : 0}%` }}
                    title={`${day.label}: ${day.views} views, ${day.enquiries} enquiries/quotes, ${day.bookings} bookings`}
                  />
                </div>
                <span className="text-[11px] font-mono text-[#6E6E73] whitespace-nowrap">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Funnel & Event Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="apple-card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0066CC]" />
            <h3 className="font-display text-base font-bold text-[#1D1D1F]">
              Storefront Telemetry Breakdown
            </h3>
          </div>
          <div className="divide-y divide-black/[0.06] text-sm">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#6E6E73]">Profile Views Logged</span>
              <span className="font-mono tabular-nums font-semibold text-[#1D1D1F]">
                {summary.totalViews}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#6E6E73]">Enquiry Intent Events</span>
              <span className="font-mono tabular-nums font-semibold text-[#1D1D1F]">
                {summary.enquiryClicks}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#6E6E73]">Quote Request Events</span>
              <span className="font-mono tabular-nums font-semibold text-[#1D1D1F]">
                {summary.quoteRequests}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-[#6E6E73]">Booking Request Events</span>
              <span className="font-mono tabular-nums font-semibold text-[#1D1D1F]">
                {summary.bookingRequests}
              </span>
            </div>
          </div>
        </div>

        <div className="apple-card p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[#1D1D1F]">
            Recent Activity Log
          </h3>
          {events.length === 0 ? (
            <p className="text-sm text-[#6E6E73] py-4">
              No interaction events recorded yet. Activity appears automatically as seekers view your profile and request quotes or bookings.
            </p>
          ) : (
            <div className="divide-y divide-black/[0.06] max-h-60 overflow-y-auto">
              {events.slice(0, 15).map((evt) => (
                <div
                  key={evt.eventId}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-[#1D1D1F]">
                    {EVENT_LABELS[evt.eventType] || evt.eventType}
                  </span>
                  <span className="font-mono text-[#6E6E73]">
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
