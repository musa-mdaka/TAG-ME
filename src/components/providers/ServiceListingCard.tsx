import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Star } from 'lucide-react';
import { ProviderProfile, ServiceListing } from '../../types/marketplace';
import { formatServicePrice } from '../../utils/formatters';

interface ServiceListingCardProps {
  service: ServiceListing;
  provider: ProviderProfile | null;
}

export function ServiceListingCard({ service, provider }: ServiceListingCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const previewImg = service.images?.[0] || provider?.coverURL || '';
  const providerPath = provider ? `/provider/${provider.slug || provider.providerId}` : '/explore';
  const targetUrl = `${providerPath}?service=${encodeURIComponent(service.serviceId)}&tab=quote`;

  const deliveryLabels = (
    service.deliveryTypes && service.deliveryTypes.length > 0
      ? service.deliveryTypes
      : provider?.serviceDeliveryTypes || []
  ).map((d) => (d === 'mobile' ? 'Mobile' : d === 'remote' ? 'Remote' : 'On-site'));

  const locationText = provider
    ? [provider.suburb, provider.city, provider.province].filter(Boolean).join(', ')
    : '';

  return (
    <article className="rounded-xl bg-white border border-[#E5EAF0] overflow-hidden flex flex-col justify-between transition-colors hover:border-[#C5D1DF]">
      <div>
        <Link
          to={targetUrl}
          className="block relative aspect-[4/3] bg-[#EDF2F7] overflow-hidden"
        >
          {previewImg && !imgFailed ? (
            <img
              src={previewImg}
              alt={service.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#162D50] to-[#1D3E6B] flex flex-col items-center justify-center p-6 text-center">
              <span className="text-xs font-semibold text-[#5EEAD4]">
                {service.categoryName}
              </span>
              <span className="mt-1 font-display text-base font-bold text-white line-clamp-2">
                {service.title}
              </span>
            </div>
          )}
        </Link>

        <div className="p-5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5B6B82]">
            <span className="font-medium text-[#0F766E]">{service.categoryName}</span>
            {service.subcategory && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{service.subcategory}</span>
              </>
            )}
            {deliveryLabels.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{deliveryLabels.join(' / ')}</span>
              </>
            )}
          </div>

          <h3 className="mt-1.5 font-display text-lg font-bold text-[#172337] leading-snug line-clamp-2">
            <Link to={targetUrl} className="hover:text-[#162D50] transition-colors">
              {service.title}
            </Link>
          </h3>

          <p className="mt-2 text-sm text-[#5B6B82] line-clamp-2 leading-relaxed">
            {service.description}
          </p>

          {provider && (
            <div className="mt-3 pt-3 border-t border-[#E5EAF0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6B82]">
              <div className="min-w-0">
                <Link
                  to={providerPath}
                  className="font-semibold text-[#162D50] hover:underline truncate block"
                >
                  {provider.displayName}
                </Link>
                {locationText && <span className="truncate block">{locationText}</span>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {provider.verificationStatus === 'verified' && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#21865A]">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Verified
                  </span>
                )}
                {provider.reviewCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#172337]">
                    <Star className="w-3.5 h-3.5 text-[#E5A23B] fill-[#E5A23B]" aria-hidden="true" />
                    {provider.ratingAverage.toFixed(1)}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="px-5 py-3.5 border-t border-[#E5EAF0] flex items-center justify-between gap-3 bg-[#FAFBFD]">
        <div className="min-w-0">
          <div className="text-xs font-mono tabular-nums font-semibold text-[#172337] truncate">
            {formatServicePrice(service)}
          </div>
          {service.duration && (
            <div className="text-[11px] text-[#5B6B82] truncate">
              Est. {service.duration}
            </div>
          )}
        </div>
        <Link
          to={targetUrl}
          className="px-3.5 py-2 rounded-lg bg-[#162D50] hover:bg-[#243F61] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Request Service
        </Link>
      </div>
    </article>
  );
}
