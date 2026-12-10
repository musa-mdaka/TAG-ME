import { Link } from 'react-router-dom';
import { Quotation, QuotationStatus } from '../../types/marketplace';

interface QuotationListProps {
  role: 'customer' | 'provider';
  quotations: Quotation[];
  onCustomerStatusChange?: (
    quote: Quotation,
    status: Extract<QuotationStatus, 'viewed' | 'accepted' | 'declined' | 'cancelled'>
  ) => Promise<void>;
  onProviderStatusChange?: (
    quote: Quotation,
    status: Extract<QuotationStatus, 'declined' | 'expired'>
  ) => Promise<void>;
  onPrepareQuote?: (quote: Quotation) => void;
}

export function QuotationList({
  role,
  quotations,
  onCustomerStatusChange,
  onProviderStatusChange,
  onPrepareQuote,
}: QuotationListProps) {
  if (quotations.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#E5EAF0]">
        <p className="p-8 text-sm text-[#5B6B82]">No quotation requests yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
      {quotations.map((q) => (
        <div key={q.quotationId} className="p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#172337]">
                {q.serviceTitle}
              </h3>
              <p className="text-xs text-[#5B6B82]">
                {role === 'customer'
                  ? `Provider: ${q.providerName}`
                  : `Customer: ${q.customerName}`}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono tabular-nums text-base font-bold text-[#162D50]">
                {q.amount > 0
                  ? `${q.currency} ${q.amount.toLocaleString('en-ZA')}`
                  : 'Awaiting quote'}
              </p>
              <p className="text-xs capitalize text-[#0F766E] font-semibold">
                {q.status}
              </p>
            </div>
          </div>

          <p className="text-sm text-[#5B6B82]">{q.description}</p>

          {q.includedItems && (
            <p className="text-xs text-[#172337]">
              <strong>Included:</strong> {q.includedItems}
            </p>
          )}
          {(q.estimatedTimeline || q.expiryDate) && (
            <p className="text-xs text-[#5B6B82]">
              {q.estimatedTimeline ? `Timeline: ${q.estimatedTimeline}` : ''}
              {q.estimatedTimeline && q.expiryDate ? ' · ' : ''}
              {q.expiryDate ? `Valid until: ${q.expiryDate}` : ''}
            </p>
          )}

          {role === 'customer' && onCustomerStatusChange && (
            <div className="pt-1 flex flex-wrap items-center gap-2">
              {q.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => void onCustomerStatusChange(q, 'cancelled')}
                  className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#5B6B82] hover:text-[#D9534F] cursor-pointer"
                >
                  Cancel Request
                </button>
              )}
              {(q.status === 'responded' || q.status === 'viewed') && (
                <>
                  <button
                    type="button"
                    onClick={() => void onCustomerStatusChange(q, 'accepted')}
                    className="px-3.5 py-1.5 rounded-lg bg-[#21865A] text-white text-xs font-semibold cursor-pointer"
                  >
                    Accept Quotation
                  </button>
                  <button
                    type="button"
                    onClick={() => void onCustomerStatusChange(q, 'declined')}
                    className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#D9534F] cursor-pointer"
                  >
                    Decline
                  </button>
                </>
              )}
              {q.status === 'accepted' && (
                <Link
                  to={`/provider/${q.providerId}?tab=booking&service=${encodeURIComponent(
                    q.serviceTitle
                  )}`}
                  className="px-3.5 py-1.5 rounded-lg bg-[#162D50] text-white text-xs font-semibold"
                >
                  Book This Quoted Service &rarr;
                </Link>
              )}
            </div>
          )}

          {role === 'provider' && (
            <div className="pt-1 flex flex-wrap items-center gap-2">
              {(q.status === 'pending' || q.status === 'responded' || q.status === 'viewed') &&
                onPrepareQuote && (
                  <button
                    type="button"
                    onClick={() => onPrepareQuote(q)}
                    className="px-4 py-2 rounded-lg bg-[#162D50] text-white text-xs font-semibold cursor-pointer"
                  >
                    {q.status === 'pending' ? 'Prepare Quote' : 'Revise Quote'}
                  </button>
                )}
              {(q.status === 'pending' || q.status === 'responded' || q.status === 'viewed') &&
                onProviderStatusChange && (
                  <button
                    type="button"
                    onClick={() =>
                      void onProviderStatusChange(
                        q,
                        q.status === 'pending' ? 'declined' : 'expired'
                      )
                    }
                    className="px-3.5 py-2 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#5B6B82] hover:text-[#D9534F] cursor-pointer"
                  >
                    {q.status === 'pending' ? 'Decline Request' : 'Mark Expired'}
                  </button>
                )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
