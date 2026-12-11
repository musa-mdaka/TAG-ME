import { useState } from 'react';
import { ServiceListing, ServiceStatus } from '../../types/marketplace';
import { formatServicePrice } from '../../utils/formatters';

interface AdminServicesPanelProps {
  services: ServiceListing[];
  onUpdateStatus: (serviceId: string, status: ServiceStatus) => Promise<void>;
}

export function AdminServicesPanel({ services, onUpdateStatus }: AdminServicesPanelProps) {
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');

  const filtered = services.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.categoryName.toLowerCase().includes(q) ||
      s.providerId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter services by title, category, or provider ID..."
        className="w-full px-5 py-3 rounded-full border border-black/[0.08] bg-white text-sm shadow-sm focus:outline-none focus:border-[#0066CC]"
      />

      <div className="apple-card divide-y divide-black/[0.06] overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-8 text-sm text-[#6E6E73]">No matching services found.</p>
        ) : (
          filtered.map((svc) => (
            <div
              key={svc.serviceId}
              className="p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <p className="font-semibold text-sm text-[#1D1D1F]">{svc.title}</p>
                <p className="text-xs text-[#6E6E73]">
                  {svc.categoryName} · {formatServicePrice(svc)} · Status:{' '}
                  <span className="font-semibold text-[#1D1D1F]">{svc.status}</span> · Provider:{' '}
                  <span className="font-mono">{svc.providerId}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {svc.status !== 'published' && (
                  <button
                    type="button"
                    disabled={busyId === svc.serviceId}
                    onClick={async () => {
                      setBusyId(svc.serviceId);
                      try {
                        await onUpdateStatus(svc.serviceId, 'published');
                      } finally {
                        setBusyId('');
                      }
                    }}
                    className="px-4 py-1.5 rounded-full bg-[#21865A] text-white text-xs font-semibold cursor-pointer"
                  >
                    Publish
                  </button>
                )}
                {svc.status === 'published' && (
                  <button
                    type="button"
                    disabled={busyId === svc.serviceId}
                    onClick={async () => {
                      setBusyId(svc.serviceId);
                      try {
                        await onUpdateStatus(svc.serviceId, 'paused');
                      } finally {
                        setBusyId('');
                      }
                    }}
                    className="px-4 py-1.5 rounded-full border border-black/[0.1] bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] cursor-pointer"
                  >
                    Pause
                  </button>
                )}
                {svc.status !== 'suspended' && (
                  <button
                    type="button"
                    disabled={busyId === svc.serviceId}
                    onClick={async () => {
                      setBusyId(svc.serviceId);
                      try {
                        await onUpdateStatus(svc.serviceId, 'suspended');
                      } finally {
                        setBusyId('');
                      }
                    }}
                    className="px-4 py-1.5 rounded-full border border-[#D9534F]/40 text-xs font-semibold text-[#D9534F] hover:bg-[#FDF0EF] cursor-pointer"
                  >
                    Suspend
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
