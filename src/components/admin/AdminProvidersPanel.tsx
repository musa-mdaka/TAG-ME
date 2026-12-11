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
      <div className="apple-card p-8 text-sm text-[#6E6E73]">
        No live provider profiles registered yet.
      </div>
    );
  }

  return (
    <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
      {providers.map((p) => {
        const dossier = dossiers.find((d) => d.providerId === p.providerId);
        const note = reviewNotes[p.providerId] ?? dossier?.reviewNote ?? '';

        return (
          <div key={p.providerId} className="p-6 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-display text-base font-bold text-[#1D1D1F]">
                  {p.displayName}
                </p>
                <p className="text-xs text-[#6E6E73]">
                  {p.primaryCategory} · {p.city}, {p.province} · Verification:{' '}
                  <span className="font-semibold text-[#1D1D1F]">{p.verificationStatus}</span> ·
                  Listing: <span className="font-semibold text-[#1D1D1F]">{p.profileStatus}</span>
                </p>
                {p.credentialNote && (
                  <p className="mt-1 text-xs text-[#0066CC]">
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
                  className="px-4 py-1.5 rounded-full bg-[#21865A] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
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
                    className="px-4 py-1.5 rounded-full border border-[#D9534F]/40 text-xs font-semibold text-[#D9534F] hover:bg-[#FDF0EF] disabled:opacity-60 cursor-pointer"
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
                  className="px-4 py-1.5 rounded-full border border-black/[0.1] bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] cursor-pointer"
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
                  className="px-4 py-1.5 rounded-full border border-[#D9534F]/40 text-xs font-semibold text-[#D9534F] hover:bg-[#FDF0EF] cursor-pointer"
                >
                  {p.profileStatus === 'suspended' ? 'Restore' : 'Suspend'}
                </button>
              </div>
            </div>

            {dossier && (
              <div className="rounded-2xl bg-[#F5F5F7] border border-black/[0.08] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D1D1F]">
                    <FileCheck2 className="w-3.5 h-3.5 text-[#0066CC]" />
                    Verification Dossier ({dossier.status.replace('_', ' ')})
                  </span>
                  <span className="text-[11px] font-mono text-[#6E6E73]">
                    {dossier.documentURLs.length} file(s)
                  </span>
                </div>
                {dossier.credentialNote && (
                  <p className="text-xs text-[#6E6E73]">{dossier.credentialNote}</p>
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
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-black/[0.08] text-xs font-medium text-[#1D1D1F] hover:border-[#0066CC]"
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
                  className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-white text-xs focus:outline-none focus:border-[#0066CC]"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
