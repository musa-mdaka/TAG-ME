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
    <div className="rounded-xl bg-white border border-[#E5EAF0] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5EAF0]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#162D50]">
            Portfolio &amp; Work Gallery
          </h2>
          <p className="text-xs text-[#5B6B82] mt-0.5">
            Showcase completed projects on your public storefront. Photos upload to Firebase Storage and sync to Firestore.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono tabular-nums text-xs font-semibold text-[#5B6B82]">
            {items.length} / {MAX_PORTFOLIO_ITEMS} photos
          </span>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#162D50] hover:bg-[#243F61] text-white text-xs font-semibold cursor-pointer whitespace-nowrap">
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

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D3DCE6] bg-[#F7F9FC] p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-[#172337]">No portfolio photos uploaded yet</p>
          <p className="text-xs text-[#5B6B82]">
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
                className="rounded-lg border border-[#E5EAF0] bg-[#F7F9FC] overflow-hidden flex flex-col"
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
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#5B6B82]">
                      Invalid URL
                    </div>
                  )}
                </a>
                <div className="px-3 py-2 flex items-center justify-between gap-2 bg-white border-t border-[#E5EAF0]">
                  <span className="font-mono tabular-nums text-xs text-[#5B6B82]">
                    #{idx + 1}
                    {idx === 0 ? ' · Featured' : ''}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={disabled || savingOrder || idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      aria-label="Move photo left"
                      className="p-1.5 rounded border border-[#E5EAF0] text-[#5B6B82] hover:text-[#162D50] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || savingOrder || idx === items.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      aria-label="Move photo right"
                      className="p-1.5 rounded border border-[#E5EAF0] text-[#5B6B82] hover:text-[#162D50] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={disabled || savingOrder}
                      onClick={() => void handleRemove(idx)}
                      aria-label="Delete portfolio photo"
                      className="p-1.5 rounded border border-[#E5EAF0] text-[#D9534F] hover:bg-[#FDF0EF] disabled:opacity-40 cursor-pointer"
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
