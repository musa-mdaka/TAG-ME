import { useState } from 'react';
import { Enquiry, EnquiryStatus } from '../../types/marketplace';
import { formatTimestamp, sanitizeExternalUrl } from '../../utils/formatters';

interface EnquiryListProps {
  role: 'customer' | 'provider';
  enquiries: Enquiry[];
  onCloseEnquiry?: (enquiry: Enquiry) => Promise<void>;
  onUpdateEnquiry?: (
    enquiry: Enquiry,
    status: EnquiryStatus,
    reply: string
  ) => Promise<void>;
  onCreateQuoteFromEnquiry?: (enquiry: Enquiry) => void;
}

export function EnquiryList({
  role,
  enquiries,
  onCloseEnquiry,
  onUpdateEnquiry,
  onCreateQuoteFromEnquiry,
}: EnquiryListProps) {
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');

  if (enquiries.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#E5EAF0]">
        <p className="p-8 text-sm text-[#5B6B82]">
          {role === 'customer'
            ? 'You have not submitted any enquiries yet.'
            : 'No customer enquiries received yet.'}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
      {enquiries.map((e) => {
        const safeAttachment = sanitizeExternalUrl(e.attachmentURL);
        return (
          <div key={e.enquiryId} className="p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#172337]">
                  {e.subject}
                </h3>
                <p className="text-xs text-[#5B6B82]">
                  {role === 'customer'
                    ? `To ${e.providerName} · ${formatTimestamp(e.createdAt)}`
                    : `From ${e.customerName} · Preferred: ${e.contactPreference} · ${formatTimestamp(e.createdAt)}`}
                </p>
              </div>

              {role === 'provider' && onUpdateEnquiry ? (
                <select
                  disabled={busyId === e.enquiryId || e.status === 'closed'}
                  value={e.status}
                  onChange={async (ev) => {
                    setBusyId(e.enquiryId);
                    try {
                      await onUpdateEnquiry(
                        e,
                        ev.target.value as EnquiryStatus,
                        replyDrafts[e.enquiryId] ?? e.providerReply ?? ''
                      );
                    } finally {
                      setBusyId('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold bg-white"
                >
                  <option value="new">New</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  {e.status === 'closed' && <option value="closed">Closed</option>}
                </select>
              ) : (
                <span className="text-xs font-semibold capitalize text-[#0F766E]">
                  {e.status.replace('_', ' ')}
                </span>
              )}
            </div>

            <p className="text-sm text-[#172337]">{e.description}</p>

            {safeAttachment && (
              <div>
                <a
                  href={safeAttachment}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block"
                >
                  <img
                    src={safeAttachment}
                    alt="Enquiry attachment"
                    className="h-20 w-20 rounded-lg object-cover border border-[#E5EAF0]"
                  />
                </a>
              </div>
            )}

            {role === 'customer' && e.providerReply && (
              <div className="rounded-lg bg-[#F7F9FC] border border-[#E5EAF0] p-3 text-xs text-[#172337]">
                <strong>Provider Reply:</strong> {e.providerReply}
              </div>
            )}

            {role === 'customer' && e.status !== 'closed' && onCloseEnquiry && (
              <div className="pt-1">
                <button
                  type="button"
                  disabled={busyId === e.enquiryId}
                  onClick={async () => {
                    setBusyId(e.enquiryId);
                    try {
                      await onCloseEnquiry(e);
                    } finally {
                      setBusyId('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#5B6B82] hover:text-[#172337] cursor-pointer"
                >
                  Close Enquiry
                </button>
              </div>
            )}

            {role === 'provider' && e.status !== 'closed' && onUpdateEnquiry && (
              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  value={replyDrafts[e.enquiryId] ?? e.providerReply ?? ''}
                  onChange={(ev) =>
                    setReplyDrafts((prev) => ({
                      ...prev,
                      [e.enquiryId]: ev.target.value,
                    }))
                  }
                  placeholder="Write a reply to the customer..."
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#E5EAF0] text-xs"
                />
                <button
                  type="button"
                  disabled={busyId === e.enquiryId}
                  onClick={async () => {
                    setBusyId(e.enquiryId);
                    try {
                      await onUpdateEnquiry(
                        e,
                        'in_progress',
                        replyDrafts[e.enquiryId] ?? e.providerReply ?? ''
                      );
                    } finally {
                      setBusyId('');
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#162D50] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Send Reply
                </button>
                {onCreateQuoteFromEnquiry && (
                  <button
                    type="button"
                    onClick={() => onCreateQuoteFromEnquiry(e)}
                    className="px-3.5 py-2 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#0F766E] hover:bg-[#F7F9FC] cursor-pointer whitespace-nowrap"
                  >
                    Create Quote
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
