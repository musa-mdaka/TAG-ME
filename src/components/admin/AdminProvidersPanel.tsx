import { useState } from 'react';
import { ExternalLink, FileCheck2 } from 'lucide-react';
import { ProviderProfile, VerificationSubmission } from '../../types/marketplace';
import { sanitizeExternalUrl } from '../../utils/formatters';

interface AdminProvidersPanelProps {
  providers: ProviderProfile[];
  dossiers: VerificationSubmission[];
  onModerate: (
    provider: ProviderProfile,
    updates: Partial<Pick<ProviderProfile, 'verificationStatus' | 'profileStatus' | 'featured'>>,
    reviewNote?: string
  ) => Promise<void>;
}

export function AdminProvidersPanel({
  providers,
  dossiers,
  onModerate,
}: AdminProvidersPanelProps) {
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');

  if (providers.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#E5EAF0] p-8 text-sm text-[#5B6B82]">
        No live provider profiles registered yet.
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white border border-[#E5EAF0] divide-y divide-[#E5EAF0]">
      {providers.map((p) => {
        const dossier = dossiers.find((d) => d.providerId === p.providerId);
        const note = reviewNotes[p.providerId] ?? dossier?.reviewNote ?? '';

        return (
          <div key={p.providerId} className="p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-display text-base font-bold text-[#172337]">
                  {p.displayName}
                </p>
                <p className="text-xs text-[#5B6B82]">
                  {p.primaryCategory} · {p.city}, {p.province} · Verification:{' '}
                  <span className="font-semibold text-[#162D50]">{p.verificationStatus}</span> ·
                  Listing: <span className="font-semibold text-[#162D50]">{p.profileStatus}</span>
                </p>
                {p.credentialNote && (
                  <p className="mt-1 text-xs text-[#162D50]">
                    Credential Note: {p.credentialNote}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId === p.providerId}
                  onClick={async () => {
                    setBusyId(p.providerId);
                    try {
                      await onModerate(
                        p,
                        {
                          verificationStatus:
                            p.verificationStatus === 'verified' ? 'rejected' : 'verified',
                        },
                        note
                      );
                    } finally {
                      setBusyId('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#21865A] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {p.verificationStatus === 'verified' ? 'Revoke Verified' : 'Approve Verification'}
                </button>
                {p.verificationStatus === 'pending_review' && (
                  <button
                    type="button"
                    disabled={busyId === p.providerId}
                    onClick={async () => {
                      setBusyId(p.providerId);
                      try {
                        await onModerate(p, { verificationStatus: 'rejected' }, note);
                      } finally {
                        setBusyId('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#D9534F]/40 text-xs font-semibold text-[#D9534F] disabled:opacity-60 cursor-pointer"
                  >
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === p.providerId}
                  onClick={async () => {
                    setBusyId(p.providerId);
                    try {
                      await onModerate(p, { featured: !p.featured });
                    } finally {
                      setBusyId('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold cursor-pointer"
                >
                  {p.featured ? 'Remove Promoted' : 'Mark Promoted'}
                </button>
                <button
                  type="button"
                  disabled={busyId === p.providerId}
                  onClick={async () => {
                    setBusyId(p.providerId);
                    try {
                      await onModerate(p, {
                        profileStatus:
                          p.profileStatus === 'suspended' ? 'published' : 'suspended',
                      });
                    } finally {
                      setBusyId('');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#D9534F]/40 text-xs font-semibold text-[#D9534F] cursor-pointer"
                >
                  {p.profileStatus === 'suspended' ? 'Restore' : 'Suspend'}
                </button>
              </div>
            </div>

            {dossier && (
              <div className="rounded-lg bg-[#F7F9FC] border border-[#E5EAF0] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162D50]">
                    <FileCheck2 className="w-3.5 h-3.5 text-[#17A89B]" />
                    Verification Dossier ({dossier.status.replace('_', ' ')})
                  </span>
                  <span className="text-[11px] font-mono text-[#5B6B82]">
                    {dossier.documentURLs.length} file(s)
                  </span>
                </div>
                {dossier.credentialNote && (
                  <p className="text-xs text-[#5B6B82]">{dossier.credentialNote}</p>
                )}
                {dossier.documentURLs.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {dossier.documentURLs.map((docUrl, idx) => {
                      const safe = sanitizeExternalUrl(docUrl);
                      if (!safe) return null;
                      return (
                        <a
                          key={docUrl}
                          href={safe}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#E5EAF0] text-xs font-medium text-[#162D50] hover:border-[#17A89B]"
                        >
                          Document #{idx + 1}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      );
                    })}
                  </div>
                )}
                <input
                  value={note}
                  onChange={(e) =>
                    setReviewNotes((prev) => ({ ...prev, [p.providerId]: e.target.value }))
                  }
                  placeholder="Optional admin verification note (stored on dossier)..."
                  className="w-full px-3 py-1.5 rounded border border-[#E5EAF0] bg-white text-xs"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
