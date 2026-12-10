import { FormEvent, useMemo, useState } from 'react';
import { Plus, Search, Trash2, Upload, X } from 'lucide-react';
import {
  deleteStorageFileByUrl,
  uploadMarketplaceImage,
} from '../../firebase/storage';
import {
  deleteServiceListing,
  saveServiceListing,
} from '../../services/marketplaceService';
import {
  Category,
  DeliveryType,
  PricingModel,
  ProviderProfile,
  ServiceListing,
  ServiceStatus,
} from '../../types/marketplace';
import { formatServicePrice, sanitizeExternalUrl } from '../../utils/formatters';

interface ProviderServicesPanelProps {
  provider: ProviderProfile;
  categories: Category[];
  services: ServiceListing[];
  disabled?: boolean;
  onUpdated: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

const DELIVERY_OPTIONS: Array<{ value: DeliveryType; label: string }> = [
  { value: 'mobile', label: 'Mobile / On-site' },
  { value: 'physical', label: 'Physical Premises' },
  { value: 'remote', label: 'Remote / Online' },
];

function isFirebaseStorageUrl(url: string): boolean {
  return (
    url.includes('firebasestorage.googleapis.com') ||
    url.includes('storage.googleapis.com')
  );
}

export function ProviderServicesPanel({
  provider,
  categories,
  services,
  disabled = false,
  onUpdated,
  onError,
}: ProviderServicesPanelProps) {
  const defaultCategory =
    categories.find((c) => c.name === provider.primaryCategory) || categories[0];

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [catId, setCatId] = useState(defaultCategory?.categoryId || 'cat-home-property');
  const [subcategory, setSubcategory] = useState('');
  const [pricingModel, setPricingModel] = useState<PricingModel>('starting_from');
  const [price, setPrice] = useState('500');
  const [duration, setDuration] = useState('1–2 hours');
  const [deliveryTypes, setDeliveryTypes] = useState<DeliveryType[]>(
    provider.serviceDeliveryTypes.length > 0 ? provider.serviceDeliveryTypes : ['mobile']
  );
  const [images, setImages] = useState<string[]>([]);
  const [status, setStatus] = useState<Extract<ServiceStatus, 'published' | 'paused'>>(
    'published'
  );
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'all' | ServiceStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedCategory = useMemo(
    () => categories.find((c) => c.categoryId === catId) || categories[0],
    [categories, catId]
  );

  const resetForm = () => {
    setEditingId(undefined);
    setTitle('');
    setDesc('');
    setCatId(defaultCategory?.categoryId || categories[0]?.categoryId || 'cat-home-property');
    setSubcategory('');
    setPricingModel('starting_from');
    setPrice('500');
    setDuration('1–2 hours');
    setDeliveryTypes(
      provider.serviceDeliveryTypes.length > 0 ? provider.serviceDeliveryTypes : ['mobile']
    );
    setImages([]);
    setStatus('published');
  };

  const handleUploadImage = async (file: File | undefined) => {
    if (!file || disabled) return;
    setUploadingImg(true);
    try {
      const url = await uploadMarketplaceImage(file, 'providers', 'service');
      setImages((prev) => [...prev, url].slice(0, 6));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to upload service photo.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleRemoveFormImage = async (idx: number) => {
    const targetUrl = images[idx];
    setImages((prev) => prev.filter((_, i) => i !== idx));
    if (targetUrl && isFirebaseStorageUrl(targetUrl)) {
      await deleteStorageFileByUrl(targetUrl).catch(() => undefined);
    }
  };

  const toggleDelivery = (mode: DeliveryType) => {
    setDeliveryTypes((prev) =>
      prev.includes(mode)
        ? prev.length > 1
          ? prev.filter((m) => m !== mode)
          : prev
        : [...prev, mode]
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    if (!selectedCategory) {
      onError('Select a valid category before saving.');
      return;
    }
    setSaving(true);
    try {
      await saveServiceListing({
        serviceId: editingId,
        providerId: provider.providerId,
        title,
        description: desc,
        categoryId: selectedCategory.categoryId,
        categoryName: selectedCategory.name,
        subcategory: subcategory.trim(),
        pricingModel,
        price: pricingModel === 'custom_quote' || pricingModel === 'contact' ? 0 : Number(price || 0),
        currency: 'ZAR',
        duration,
        deliveryTypes,
        images,
        status,
      });
      const wasEdit = Boolean(editingId);
      resetForm();
      await onUpdated(wasEdit ? 'Service listing updated.' : 'Service listing published.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save service.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (s: ServiceListing) => {
    if (disabled || s.status === 'suspended') return;
    try {
      const nextStatus: ServiceStatus = s.status === 'published' ? 'paused' : 'published';
      await saveServiceListing({
        ...s,
        status: nextStatus,
      });
      await onUpdated(
        nextStatus === 'published' ? 'Service listing published.' : 'Service listing paused.'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update service status.');
    }
  };

  const handleDelete = async (s: ServiceListing) => {
    if (disabled) return;
    try {
      await deleteServiceListing(s.serviceId);
      for (const img of s.images || []) {
        if (isFirebaseStorageUrl(img)) {
          await deleteStorageFileByUrl(img).catch(() => undefined);
        }
      }
      if (editingId === s.serviceId) resetForm();
      await onUpdated('Service listing deleted.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete service.');
    }
  };

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.categoryName.toLowerCase().includes(q) ||
        (s.subcategory || '').toLowerCase().includes(q)
      );
    });
  }, [services, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="rounded-xl bg-white border border-[#E5EAF0] p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#162D50]">
            {editingId ? 'Edit Service Listing' : 'Add New Service Listing'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#5B6B82] hover:text-[#162D50] cursor-pointer"
            >
              + Create New Instead
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-1">
            <label className="block text-xs font-semibold text-[#172337] mb-1">
              Service Title
            </label>
            <input
              required
              minLength={2}
              maxLength={140}
              disabled={disabled}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Geyser Element Replacement"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172337] mb-1">
              Category
            </label>
            <select
              disabled={disabled}
              value={catId}
              onChange={(e) => {
                setCatId(e.target.value);
                setSubcategory('');
              }}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
            >
              {categories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172337] mb-1">
              Subcategory
            </label>
            <select
              disabled={disabled}
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
            >
              <option value="">General / All</option>
              {(selectedCategory?.subcategories || []).map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#172337] mb-1">
            Description &amp; Scope
          </label>
          <textarea
            required
            minLength={5}
            maxLength={1500}
            rows={3}
            disabled={disabled}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Describe what is included, materials/tools provided, and customer requirements..."
            className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#172337] mb-1">
              Pricing Model
            </label>
            <select
              disabled={disabled}
              value={pricingModel}
              onChange={(e) => setPricingModel(e.target.value as PricingModel)}
              className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
            >
              <option value="starting_from">Starting From</option>
              <option value="fixed">Fixed Price</option>
              <option value="hourly">Hourly</option>
              <option value="daily">Daily</option>
              <option value="custom_quote">Custom Quote</option>
              <option value="contact">Contact for Price</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172337] mb-1">
              Amount (ZAR)
            </label>
            <input
              type="number"
              min={0}
              disabled={disabled || pricingModel === 'custom_quote' || pricingModel === 'contact'}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="500"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172337] mb-1">
              Estimated Duration
            </label>
            <input
              disabled={disabled}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 2 hours"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172337] mb-1">
              Listing Status
            </label>
            <select
              disabled={disabled}
              value={status}
              onChange={(e) => setStatus(e.target.value as 'published' | 'paused')}
              className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
            >
              <option value="published">Published</option>
              <option value="paused">Paused (Hidden)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#172337] mb-2">
            Service Delivery Modes
          </label>
          <div className="flex flex-wrap gap-3">
            {DELIVERY_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5EAF0] bg-[#F7F9FC] px-3 py-1.5 text-xs text-[#172337] cursor-pointer"
              >
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={deliveryTypes.includes(opt.value)}
                  onChange={() => toggleDelivery(opt.value)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#172337] mb-1.5">
            Service Photos (optional, up to 6)
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5EAF0] bg-[#F7F9FC] hover:bg-white text-xs font-semibold text-[#162D50] cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              {uploadingImg ? 'Uploading...' : 'Upload Photo'}
              <input
                type="file"
                accept="image/*"
                disabled={disabled || images.length >= 6 || uploadingImg}
                onChange={(e) => {
                  void handleUploadImage(e.target.files?.[0]);
                  e.currentTarget.value = '';
                }}
                className="hidden"
              />
            </label>
            <span className="text-xs font-mono tabular-nums text-[#5B6B82]">
              {images.length} / 6 photos
            </span>
          </div>

          {images.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2.5">
              {images.map((imgUrl, idx) => {
                const safeImg = sanitizeExternalUrl(imgUrl);
                return (
                  <div key={`${imgUrl}-${idx}`} className="relative">
                    {safeImg && (
                      <img
                        src={safeImg}
                        alt={`Service sample ${idx + 1}`}
                        className="w-16 h-16 rounded-lg object-cover border border-[#E5EAF0]"
                      />
                    )}
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => void handleRemoveFormImage(idx)}
                      aria-label="Remove service image"
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white border border-[#E5EAF0] flex items-center justify-center text-[#D9534F] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="submit"
            disabled={disabled || uploadingImg || saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#162D50] hover:bg-[#243F61] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {saving
              ? 'Saving...'
              : editingId
                ? 'Update Service'
                : 'Save Service Listing'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 rounded-lg border border-[#E5EAF0] text-sm font-semibold text-[#5B6B82] hover:text-[#172337] cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {/* Services List + Filters */}
      <div className="rounded-xl bg-white border border-[#E5EAF0] overflow-hidden">
        <div className="p-4 border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-3 bg-[#F7F9FC]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'published', 'paused', 'suspended'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-[#162D50] text-white'
                    : 'bg-white border border-[#E5EAF0] text-[#5B6B82] hover:text-[#172337]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-[#5B6B82] absolute left-3 top-2.5" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your services..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E5EAF0] bg-white text-xs"
            />
          </div>
        </div>

        <div className="divide-y divide-[#E5EAF0]">
          {filteredServices.length === 0 ? (
            <p className="p-8 text-sm text-[#5B6B82]">
              {services.length === 0
                ? 'No services listed yet. Create your first service offering above.'
                : 'No services match the current filter.'}
            </p>
          ) : (
            filteredServices.map((s) => (
              <div
                key={s.serviceId}
                className="p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {(() => {
                    const thumbUrl = s.images?.[0] ? sanitizeExternalUrl(s.images[0]) : null;
                    return thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={s.title}
                        className="w-14 h-14 rounded-lg object-cover border border-[#E5EAF0] shrink-0"
                      />
                    ) : null;
                  })()}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0F766E]">
                      {s.categoryName}
                      {s.subcategory ? ` · ${s.subcategory}` : ''} ·{' '}
                      <span className="capitalize">{s.status}</span>
                    </p>
                    <h3 className="font-display text-base font-bold text-[#172337] truncate">
                      {s.title}
                    </h3>
                    <p className="text-xs font-mono tabular-nums text-[#5B6B82] mt-0.5">
                      {formatServicePrice(s)}
                      {s.duration ? ` · ${s.duration}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setEditingId(s.serviceId);
                      setTitle(s.title);
                      setDesc(s.description);
                      setCatId(s.categoryId);
                      setSubcategory(s.subcategory || '');
                      setPricingModel(s.pricingModel);
                      setPrice(String(s.price || 0));
                      setDuration(s.duration || '');
                      setDeliveryTypes(
                        s.deliveryTypes && s.deliveryTypes.length > 0
                          ? s.deliveryTypes
                          : ['mobile']
                      );
                      setImages(s.images || []);
                      setStatus(s.status === 'paused' ? 'paused' : 'published');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#162D50] hover:bg-[#F7F9FC] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={disabled || s.status === 'suspended'}
                    onClick={() => void handleToggleStatus(s)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5EAF0] text-xs font-semibold text-[#5B6B82] hover:text-[#162D50] cursor-pointer"
                  >
                    {s.status === 'published' ? 'Pause' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label="Delete service"
                    onClick={() => void handleDelete(s)}
                    className="p-2 rounded-lg border border-[#E5EAF0] text-[#D9534F] hover:bg-[#FDF0EF] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
