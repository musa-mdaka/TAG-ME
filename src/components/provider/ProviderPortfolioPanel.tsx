import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react';
import {
  deleteStorageFileByUrl,
  uploadMarketplaceImage,
} from '../../firebase/storage';
import { updateProviderPortfolio } from '../../services/marketplaceService';
import { ProviderProfile } from '../../types/marketplace';
import { sanitizeExternalUrl } from '../../utils/formatters';

interface ProviderPortfolioPanelProps {
  provider: ProviderProfile;
  disabled?: boolean;
  onUpdated: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

const MAX_PORTFOLIO_ITEMS = 10;

function isFirebaseStorageUrl(url: string): boolean {
  return (
    url.includes('firebasestorage.googleapis.com') ||
    url.includes('storage.googleapis.com')
  );
}

export function ProviderPortfolioPanel({
  provider,
  disabled = false,
  onUpdated,
  onError,
}: ProviderPortfolioPanelProps) {
  const [items, setItems] = useState<string[]>(provider.portfolioURLs || []);
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);

  useEffect(() => {
    setItems(provider.portfolioURLs || []);
  }, [provider.portfolioURLs]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled) return;
    const remainingSlots = MAX_PORTFOLIO_ITEMS - items.length;
    if (remainingSlots <= 0) {
      onError(`Portfolio limit reached (maximum ${MAX_PORTFOLIO_ITEMS} photos).`);
      return;
    }

    const selected = Array.from(fileList).slice(0, remainingSlots);
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of selected) {
        const url = await uploadMarketplaceImage(file, 'providers', 'portfolio');
        uploadedUrls.push(url);
      }
      const next = [...items, ...uploadedUrls].slice(0, MAX_PORTFOLIO_ITEMS);
      setItems(next);
      await updateProviderPortfolio(provider.providerId, next);
      await onUpdated(
        uploadedUrls.length === 1
          ? 'Portfolio photo uploaded and saved.'
          : `${uploadedUrls.length} portfolio photos uploaded and saved.`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to upload portfolio photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (disabled || savingOrder) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setItems(next);
    setSavingOrder(true);
    try {
      await updateProviderPortfolio(provider.providerId, next);
      await onUpdated('Portfolio gallery order updated.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to reorder portfolio.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleRemove = async (index: number) => {
    if (disabled || savingOrder) return;
    const targetUrl = items[index];
    const next = items.filter((_, i) => i !== index);
    setItems(next);
    setSavingOrder(true);
    try {
      await updateProviderPortfolio(provider.providerId, next);
      if (targetUrl && isFirebaseStorageUrl(targetUrl)) {
        await deleteStorageFileByUrl(targetUrl).catch(() => undefined);
      }
      await onUpdated('Portfolio photo removed.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to remove portfolio photo.');
    } finally {
      setSavingOrder(false);
    }
  };

  return (
    <div className="apple-card p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
            Portfolio &amp; Work Gallery
          </h2>
          <p className="text-xs text-[#6E6E73] mt-0.5">
            Showcase completed projects on your public storefront. Photos upload to Firebase Storage and sync to Firestore.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono tabular-nums text-xs font-semibold text-[#6E6E73]">
            {items.length} / {MAX_PORTFOLIO_ITEMS} photos
          </span>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors">
            <ImagePlus className="w-3.5 h-3.5" />
            {uploading ? 'Uploading...' : 'Add Photos'}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={disabled || uploading || items.length >= MAX_PORTFOLIO_ITEMS}
              onChange={(e) => {
                void handleUploadFiles(e.target.files);
                e.currentTarget.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="url"
          disabled={disabled || savingOrder || items.length >= MAX_PORTFOLIO_ITEMS}
          aria-label="Portfolio image HTTPS URL"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Or paste an https://... portfolio image URL"
          className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[#F5F5F7] border border-black/[0.08] text-xs focus:bg-white focus:outline-none focus:border-[#0066CC]"
        />
        <button
          type="button"
          disabled={disabled || savingOrder || items.length >= MAX_PORTFOLIO_ITEMS}
          onClick={async () => {
            const clean = sanitizeExternalUrl(urlInput);
            if (!clean) {
              onError('Enter a valid http:// or https:// image URL.');
              return;
            }
            const next = [...items, clean].slice(0, MAX_PORTFOLIO_ITEMS);
            setItems(next);
            setUrlInput('');
            setSavingOrder(true);
            try {
              await updateProviderPortfolio(provider.providerId, next);
              await onUpdated('Portfolio image link added and saved.');
            } catch (err) {
              onError(err instanceof Error ? err.message : 'Unable to save portfolio link.');
            } finally {
              setSavingOrder(false);
            }
          }}
          className="px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
        >
          Add Link
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/[0.15] bg-[#F5F5F7] p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-[#1D1D1F]">No portfolio photos uploaded yet</p>
          <p className="text-xs text-[#6E6E73]">
            Add JPG, PNG, or WebP photos (up to 4 MB each) to showcase finished installations, designs, or client results.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((url, idx) => {
            const safeUrl = sanitizeExternalUrl(url);
            return (
              <div
                key={`${url}-${idx}`}
                className="group rounded-2xl border border-black/[0.08] bg-[#F5F5F7] overflow-hidden flex flex-col"
              >
                <a
                  href={safeUrl || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="block aspect-4/3 bg-white overflow-hidden"
                >
                  {safeUrl ? (
                    <img
                      src={safeUrl}
                      alt={`Portfolio work item ${idx + 1}`}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#6E6E73]">
                      Invalid URL
                    </div>
                  )}
                </a>
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white border-t border-black/[0.06]">
                  <span className="font-mono tabular-nums text-xs text-[#6E6E73]">
                    #{idx + 1}
                    {idx === 0 ? ' · Featured' : ''}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={disabled || savingOrder || idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      aria-label="Move photo left"
                      className="p-1.5 rounded-full border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || savingOrder || idx === items.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      aria-label="Move photo right"
                      className="p-1.5 rounded-full border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || savingOrder}
                      onClick={() => void handleRemove(idx)}
                      aria-label="Delete portfolio photo"
                      className="p-1.5 rounded-full border border-black/[0.08] text-[#D9534F] hover:bg-[#FDF0EF] disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
