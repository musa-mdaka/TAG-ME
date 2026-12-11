import { PricingModel, ServiceListing } from '../types/marketplace';

export function formatServicePrice(service: Pick<ServiceListing, 'pricingModel' | 'price' | 'currency'>): string {
  const cur = service.currency || 'ZAR';
  const amount = typeof service.price === 'number' ? service.price.toLocaleString('en-ZA') : '0';

  switch (service.pricingModel as PricingModel) {
    case 'fixed':
      return `${cur} ${amount}`;
    case 'starting_from':
      return `From ${cur} ${amount}`;
    case 'hourly':
      return `${cur} ${amount} / hr`;
    case 'daily':
      return `${cur} ${amount} / day`;
    case 'custom_quote':
      return 'Custom quotation';
    case 'contact':
    default:
      return 'Contact for pricing';
  }
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleDateString('en-ZA', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Africa/Johannesburg',
    });
  }
  if (typeof ts === 'number') {
    return new Date(ts).toLocaleDateString('en-ZA', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Africa/Johannesburg',
    });
  }
  return 'Recently';
}

export function sanitizeExternalUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeMediaUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  // Allow Vite bundled/public relative asset paths
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.includes('..') &&
    !/[\s"'<>]/.test(trimmed)
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
