import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Star } from 'lucide-react';
import { ProviderProfile, ServiceListing } from '../../types/marketplace';
import { formatServicePrice, sanitizeMediaUrl } from '../../utils/formatters';

interface ProviderCardProps {
  provider: ProviderProfile;
  services?: ServiceListing[];
  matchedServices?: ServiceListing[];
}

export function ProviderCard({
  provider,
  services = [],
  matchedServices = [],
}: ProviderCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const startingService = services.find((s) => s.price && s.price > 0) || services[0];
  const highlightedService = matchedServices[0] || startingService;
  const locationText = [provider.suburb, provider.city, provider.province]
    .filter(Boolean)
    .join(', ');
  const deliveryLabels = (provider.serviceDeliveryTypes || []).map((d) =>
    d === 'mobile' ? 'Mobile' : d === 'remote' ? 'Remote' : 'On-site'
  );

  const safeCover = sanitizeMediaUrl(provider.coverURL);

  return (
    <article className="group apple-card apple-card-hover overflow-hidden flex flex-col justify-between h-full">
      <div>
        <Link
          to={`/provider/${provider.slug || provider.providerId}`}
          className="block relative aspect-[4/3] bg-[#F5F5F7] overflow-hidden"
        >
          {safeCover && !imgFailed ? (
            <img
              src={safeCover}
              alt={`${provider.displayName} service showcase`}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0B0F17] to-[#1D2B44] flex items-center justify-center p-6 text-center">
              <span className="font-display text-lg font-bold text-white">
                {provider.displayName}
              </span>
            </div>
          )}
        </Link>

        <div className="p-5 sm:p-6">
          {/* Unboxed metadata row with typographic separators */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6E6E73]">
            <span className="font-semibold text-[#0F766E]">{provider.primaryCategory}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{locationText || provider.country}</span>
            {deliveryLabels.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{deliveryLabels.join(' / ')}</span>
              </>
            )}
          </div>

          <h3 className="mt-1.5 font-display text-lg font-bold text-[#1D1D1F] leading-snug">
            <Link
              to={`/provider/${provider.slug || provider.providerId}`}
              className="hover:text-[#0066CC] transition-colors"
            >
              {provider.displayName}
            </Link>
          </h3>

          <p className="mt-2 text-sm text-[#6E6E73] line-clamp-2 leading-relaxed">
            {provider.headline || provider.description}
          </p>

          {highlightedService && (
            <p className="mt-2.5 text-xs text-[#1D1D1F] truncate">
              <span className="text-[#6E6E73]">Featured service: </span>
              <span className="font-semibold">{highlightedService.title}</span>
            </p>
          )}

          {/* Genuine verification / rating line — never fabricated */}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6E73]">
            {provider.verificationStatus === 'verified' && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#21865A]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Verified Provider
              </span>
            )}
            {provider.reviewCount > 0 ? (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#1D1D1F] font-semibold">
                <Star className="w-3.5 h-3.5 text-[#E5A23B] fill-[#E5A23B]" aria-hidden="true" />
                {provider.ratingAverage.toFixed(1)} ({provider.reviewCount})
              </span>
            ) : (
              <span>No reviews yet</span>
            )}
            {provider.featured && (
              <span className="font-semibold text-[#0066CC]">Promoted</span>
            )}
          </div>
        </div>
      </div>

      <div className="px-5 sm:px-6 py-4 border-t border-black/[0.05] flex items-center justify-between gap-3 bg-[#F8FAFD]">
        <div className="text-xs font-mono tabular-nums font-semibold text-[#1D1D1F] truncate">
          {startingService ? formatServicePrice(startingService) : 'Request quotation'}
        </div>
        <Link
          to={`/provider/${provider.slug || provider.providerId}`}
          className="px-4 py-2 rounded-full bg-[#0B0F17] hover:bg-[#0066CC] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          View Profile
        </Link>
      </div>
    </article>
  );
}
