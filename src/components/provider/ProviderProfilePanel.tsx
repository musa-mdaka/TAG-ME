import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Globe,
  MapPin,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { SA_PROVINCES } from '../../data/marketplaceConstants';
import {
  deleteStorageFileByUrl,
  uploadMarketplaceImage,
} from '../../firebase/storage';
import {
  fetchVerificationDossier,
  submitVerificationDossier,
  upsertProviderProfile,
} from '../../services/marketplaceService';
import {
  Category,
  DeliveryType,
  ProviderProfile,
  ProviderType,
  VerificationSubmission,
} from '../../types/marketplace';
import { sanitizeExternalUrl } from '../../utils/formatters';

const SLOT_CHOICES = [
  '08:00',
  '09:00',
  '09:30',
  '11:00',
  '12:00',
  '13:00',
  '14:30',
  '16:00',
  '17:30',
];

const PROVIDER_TYPES: Array<{ value: ProviderType; label: string }> = [
  { value: 'independent', label: 'Independent Professional' },
  { value: 'freelancer', label: 'Freelancer / Specialist' },
  { value: 'small_business', label: 'Small Business (SMME)' },
  { value: 'company', label: 'Registered Company' },
  { value: 'organisation', label: 'Organisation / Agency' },
];

const DELIVERY_MODES: Array<{ value: DeliveryType; label: string }> = [
  { value: 'mobile', label: 'Mobile / On-Site (Travel to customer)' },
  { value: 'physical', label: 'Physical Premises (Walk-in / Studio)' },
  { value: 'remote', label: 'Remote / Online' },
];

interface ProviderProfilePanelProps {
  provider: ProviderProfile;
  categories: Category[];
  disabled?: boolean;
  onSaved: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

function isFirebaseStorageUrl(url: string): boolean {
  return (
    url.includes('firebasestorage.googleapis.com') ||
    url.includes('storage.googleapis.com')
  );
}

export function ProviderProfilePanel({
  provider,
  categories,
  disabled = false,
  onSaved,
  onError,
}: ProviderProfilePanelProps) {
  const [displayName, setDisplayName] = useState(provider.displayName);
  const [providerType, setProviderType] = useState<ProviderType>(provider.providerType);
  const [headline, setHeadline] = useState(provider.headline || '');
  const [description, setDescription] = useState(provider.description);
  const [logoURL, setLogoURL] = useState(provider.logoURL || '');
  const [coverURL, setCoverURL] = useState(provider.coverURL || '');

  const [primaryCategory, setPrimaryCategory] = useState(provider.primaryCategory);
  const [extraCategories, setExtraCategories] = useState<string[]>(
    provider.categories.filter((c) => c !== provider.primaryCategory)
  );
  const [subcategories, setSubcategories] = useState<string[]>(provider.subcategories || []);

  const [country, setCountry] = useState(provider.country || 'South Africa');
  const [province, setProvince] = useState(provider.province || SA_PROVINCES[0]);
  const [city, setCity] = useState(provider.city || '');
  const [suburb, setSuburb] = useState(provider.suburb || '');
  const [postalCode, setPostalCode] = useState(provider.postalCode || '');
  const [serviceAreasText, setServiceAreasText] = useState(
    (provider.serviceAreas || []).join(', ')
  );
  const [deliveryTypes, setDeliveryTypes] = useState<DeliveryType[]>(
    provider.serviceDeliveryTypes.length > 0 ? provider.serviceDeliveryTypes : ['mobile']
  );

  const [operatingHours, setOperatingHours] = useState(provider.operatingHours || '');
  const [yearsExperience, setYearsExperience] = useState(
    String(provider.yearsExperience ?? 0)
  );
  const [languagesText, setLanguagesText] = useState(
    (provider.languages && provider.languages.length > 0
      ? provider.languages
      : ['English']
    ).join(', ')
  );
  const [whatsappNumber, setWhatsappNumber] = useState(provider.whatsappNumber || '');
  const [businessEmail, setBusinessEmail] = useState(provider.businessEmail || '');
  const [website, setWebsite] = useState(provider.website || '');
  const [profileStatus, setProfileStatus] = useState<'draft' | 'published'>(
    provider.profileStatus === 'draft' ? 'draft' : 'published'
  );

  const [availabilitySlots, setAvailabilitySlots] = useState<string[]>(
    provider.availabilitySlots && provider.availabilitySlots.length > 0
      ? provider.availabilitySlots
      : ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00']
  );
  const [weekendAvailable, setWeekendAvailable] = useState(
    Boolean(provider.weekendAvailable)
  );
  const [emergencyAvailable, setEmergencyAvailable] = useState(
    Boolean(provider.emergencyAvailable)
  );

  // Verification dossier state
  const [dossier, setDossier] = useState<VerificationSubmission | null>(null);
  const [credentialNote, setCredentialNote] = useState(provider.credentialNote || '');
  const [verificationDocURLs, setVerificationDocURLs] = useState<string[]>([]);

  const [uploadingTarget, setUploadingTarget] = useState<
    '' | 'logo' | 'cover' | 'verification'
  >('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [submittingVerification, setSubmittingVerification] = useState(false);

  useEffect(() => {
    setDisplayName(provider.displayName);
    setProviderType(provider.providerType);
    setHeadline(provider.headline || '');
    setDescription(provider.description);
    setLogoURL(provider.logoURL || '');
    setCoverURL(provider.coverURL || '');
    setPrimaryCategory(provider.primaryCategory);
    setExtraCategories(provider.categories.filter((c) => c !== provider.primaryCategory));
    setSubcategories(provider.subcategories || []);
    setCountry(provider.country || 'South Africa');
    setProvince(provider.province || SA_PROVINCES[0]);
    setCity(provider.city || '');
    setSuburb(provider.suburb || '');
    setPostalCode(provider.postalCode || '');
    setServiceAreasText((provider.serviceAreas || []).join(', '));
    setDeliveryTypes(
      provider.serviceDeliveryTypes.length > 0 ? provider.serviceDeliveryTypes : ['mobile']
    );
    setOperatingHours(provider.operatingHours || '');
    setYearsExperience(String(provider.yearsExperience ?? 0));
    setLanguagesText(
      (provider.languages && provider.languages.length > 0
        ? provider.languages
        : ['English']
      ).join(', ')
    );
    setWhatsappNumber(provider.whatsappNumber || '');
    setBusinessEmail(provider.businessEmail || '');
    setWebsite(provider.website || '');
    setProfileStatus(provider.profileStatus === 'draft' ? 'draft' : 'published');
    setAvailabilitySlots(
      provider.availabilitySlots && provider.availabilitySlots.length > 0
        ? provider.availabilitySlots
        : ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00']
    );
    setWeekendAvailable(Boolean(provider.weekendAvailable));
    setEmergencyAvailable(Boolean(provider.emergencyAvailable));
    setCredentialNote(provider.credentialNote || '');
  }, [provider]);

  useEffect(() => {
    void fetchVerificationDossier(provider.providerId).then((res) => {
      setDossier(res);
      if (res) {
        if (!provider.credentialNote && res.credentialNote) {
          setCredentialNote(res.credentialNote);
        }
        setVerificationDocURLs(res.documentURLs || []);
      }
    });
  }, [provider.providerId, provider.credentialNote]);

  const activeCategoryNames = useMemo(
    () => Array.from(new Set([primaryCategory, ...extraCategories])),
    [primaryCategory, extraCategories]
  );

  const availableSubcategories = useMemo(() => {
    const subs = new Set<string>();
    for (const cat of categories) {
      if (activeCategoryNames.includes(cat.name)) {
        for (const sub of cat.subcategories || []) {
          subs.add(sub);
        }
      }
    }
    return Array.from(subs);
  }, [categories, activeCategoryNames]);

  const handleUploadMedia = async (
    file: File | undefined,
    target: 'logo' | 'cover' | 'verification'
  ) => {
    if (!file || disabled) return;
    setUploadingTarget(target);
    try {
      const url =
        target === 'verification'
          ? await uploadMarketplaceImage(file, 'verificationDocs', 'credential')
          : await uploadMarketplaceImage(file, 'providers', target);
      if (target === 'logo') setLogoURL(url);
      else if (target === 'cover') setCoverURL(url);
      else setVerificationDocURLs((prev) => [...prev, url].slice(0, 6));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploadingTarget('');
    }
  };

  const handleRemoveBrandImage = async (target: 'logo' | 'cover') => {
    const currentUrl = target === 'logo' ? logoURL : coverURL;
    if (target === 'logo') setLogoURL('');
    else setCoverURL('');
    if (currentUrl && isFirebaseStorageUrl(currentUrl)) {
      await deleteStorageFileByUrl(currentUrl).catch(() => undefined);
    }
  };

  const toggleExtraCategory = (catName: string) => {
    if (catName === primaryCategory) return;
    setExtraCategories((prev) =>
      prev.includes(catName)
        ? prev.filter((c) => c !== catName)
        : [...prev, catName].slice(0, 7)
    );
  };

  const toggleSubcategory = (subName: string) => {
    setSubcategories((prev) =>
      prev.includes(subName)
        ? prev.filter((s) => s !== subName)
        : [...prev, subName].slice(0, 16)
    );
  };

  const toggleDeliveryType = (mode: DeliveryType) => {
    setDeliveryTypes((prev) => {
      if (prev.includes(mode)) {
        return prev.length > 1 ? prev.filter((m) => m !== mode) : prev;
      }
      return [...prev, mode];
    });
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    setSavingProfile(true);
    try {
      const allCategories = Array.from(new Set([primaryCategory, ...extraCategories])).slice(0, 8);
      const serviceAreas = serviceAreasText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      const languages = languagesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);

      await upsertProviderProfile({
        providerId: provider.providerId,
        providerType,
        displayName,
        slug: provider.slug,
        headline,
        description,
        logoURL: sanitizeExternalUrl(logoURL) || '',
        coverURL: sanitizeExternalUrl(coverURL) || '',
        primaryCategory,
        categories: allCategories,
        subcategories: subcategories.slice(0, 16),
        country,
        province,
        city,
        suburb,
        postalCode,
        serviceAreas,
        serviceDeliveryTypes: deliveryTypes,
        operatingHours,
        yearsExperience: Math.max(0, Math.min(100, Number(yearsExperience || 0))),
        languages: languages.length > 0 ? languages : ['English'],
        whatsappNumber,
        businessEmail,
        website,
        portfolioURLs: provider.portfolioURLs || [],
        verificationStatus: provider.verificationStatus,
        credentialNote,
        profileStatus:
          provider.profileStatus === 'suspended' ? 'suspended' : profileStatus,
        availabilitySlots:
          availabilitySlots.length > 0 ? availabilitySlots : ['09:00', '14:00'],
        weekendAvailable,
        emergencyAvailable,
      });

      await onSaved('Provider profile updated and persisted.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save provider profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitVerification = async () => {
    if (disabled) return;
    if (!credentialNote.trim() && verificationDocURLs.length === 0) {
      onError('Add credential details or upload at least one supporting document.');
      return;
    }
    setSubmittingVerification(true);
    try {
      await submitVerificationDossier({
        providerId: provider.providerId,
        providerName: displayName || provider.displayName,
        credentialNote,
        documentURLs: verificationDocURLs,
      });
      await upsertProviderProfile({
        ...provider,
        displayName: displayName || provider.displayName,
        credentialNote,
        requestVerification: true,
      });
      const updatedDossier = await fetchVerificationDossier(provider.providerId);
      setDossier(updatedDossier);
      await onSaved('Verification dossier submitted for admin review.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to submit verification documents.');
    } finally {
      setSubmittingVerification(false);
    }
  };

  const safeLogo = sanitizeExternalUrl(logoURL);
  const safeCover = sanitizeExternalUrl(coverURL);
  const canRequestVerification =
    provider.verificationStatus === 'not_submitted' ||
    provider.verificationStatus === 'rejected';

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveProfile}
        className="apple-card p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.06]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#1D1D1F]">
              Storefront &amp; Business Profile
            </h2>
            <p className="text-xs text-[#6E6E73] mt-0.5">
              Changes save directly to Firestore and update your public listing immediately.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-[#1D1D1F] whitespace-nowrap">
              Visibility:
            </label>
            <select
              disabled={disabled || provider.profileStatus === 'suspended'}
              value={profileStatus}
              onChange={(e) => setProfileStatus(e.target.value as 'draft' | 'published')}
              className="px-3.5 py-1.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] text-xs font-semibold text-[#1D1D1F] focus:bg-white focus:outline-none focus:border-[#0066CC]"
            >
              <option value="published">Published (Live in Search)</option>
              <option value="draft">Draft (Hidden)</option>
            </select>
          </div>
        </div>

        {/* Media Assets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-black/[0.08] bg-[#F5F5F7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1D1D1F]">Business Logo</span>
              {safeLogo && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void handleRemoveBrandImage('logo')}
                  className="text-xs font-semibold text-[#D9534F] hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
            <div className="flex items-center gap-4">
              {safeLogo ? (
                <img
                  src={safeLogo}
                  alt="Provider logo"
                  className="w-16 h-16 rounded-2xl object-cover border border-black/[0.08] bg-white"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl border border-dashed border-black/[0.15] bg-white flex items-center justify-center text-xs text-[#6E6E73]">
                  No logo
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/[0.1] bg-white text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7] cursor-pointer whitespace-nowrap transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {uploadingTarget === 'logo' ? 'Uploading...' : 'Upload Logo'}
                <input
                  type="file"
                  accept="image/*"
                  disabled={disabled || uploadingTarget !== ''}
                  onChange={(e) => {
                    void handleUploadMedia(e.target.files?.[0], 'logo');
                    e.currentTarget.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
            <input
              type="url"
              disabled={disabled}
              aria-label="Business logo HTTPS URL"
              value={logoURL}
              onChange={(e) => setLogoURL(e.target.value)}
              placeholder="Or paste https://... logo URL"
              className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-white text-xs focus:outline-none focus:border-[#0066CC]"
            />
          </div>

          <div className="rounded-2xl border border-black/[0.08] bg-[#F5F5F7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1D1D1F]">Cover Banner</span>
              {safeCover && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void handleRemoveBrandImage('cover')}
                  className="text-xs font-semibold text-[#D9534F] hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
            <div className="flex items-center gap-4">
              {safeCover ? (
                <img
                  src={safeCover}
                  alt="Provider cover banner"
                  className="w-28 h-16 rounded-2xl object-cover border border-black/[0.08] bg-white"
                />
              ) : (
                <div className="w-28 h-16 rounded-2xl border border-dashed border-black/[0.15] bg-white flex items-center justify-center text-xs text-[#6E6E73]">
                  No banner
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/[0.1] bg-white text-xs font-semibold text-[#1D1D1F] hover:bg-[#F5F5F7] cursor-pointer whitespace-nowrap transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {uploadingTarget === 'cover' ? 'Uploading...' : 'Upload Cover'}
                <input
                  type="file"
                  accept="image/*"
                  disabled={disabled || uploadingTarget !== ''}
                  onChange={(e) => {
                    void handleUploadMedia(e.target.files?.[0], 'cover');
                    e.currentTarget.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
            <input
              type="url"
              disabled={disabled}
              aria-label="Storefront cover HTTPS URL"
              value={coverURL}
              onChange={(e) => setCoverURL(e.target.value)}
              placeholder="Or paste https://... cover banner URL"
              className="w-full px-3.5 py-2 rounded-2xl border border-black/[0.08] bg-white text-xs focus:outline-none focus:border-[#0066CC]"
            />
          </div>
        </div>

        {/* Identity & Bio */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Business / Provider Name
            </label>
            <input
              required
              minLength={2}
              maxLength={120}
              disabled={disabled}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Provider Type
            </label>
            <select
              disabled={disabled}
              value={providerType}
              onChange={(e) => setProviderType(e.target.value as ProviderType)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
            >
              {PROVIDER_TYPES.map((pt) => (
                <option key={pt.value} value={pt.value}>
                  {pt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
            Headline / Tagline
          </label>
          <input
            maxLength={180}
            disabled={disabled}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Same-day COC electrical inspections across Pretoria & Centurion"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
            About Your Services &amp; Experience
          </label>
          <textarea
            required
            minLength={10}
            maxLength={2500}
            rows={4}
            disabled={disabled}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Years of Experience
            </label>
            <input
              type="number"
              min={0}
              max={100}
              disabled={disabled}
              value={yearsExperience}
              onChange={(e) => setYearsExperience(e.target.value)}
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#0066CC]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Languages Spoken (comma-separated)
            </label>
            <input
              disabled={disabled}
              value={languagesText}
              onChange={(e) => setLanguagesText(e.target.value)}
              placeholder="English, isiZulu, Afrikaans"
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
            />
          </div>
        </div>

        {/* Categories & Subcategories */}
        <div className="pt-2 border-t border-black/[0.06] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Primary Category
              </label>
              <select
                disabled={disabled}
                value={primaryCategory}
                onChange={(e) => {
                  const next = e.target.value;
                  setPrimaryCategory(next);
                  setExtraCategories((prev) => prev.filter((c) => c !== next));
                }}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              >
                {categories.map((cat) => (
                  <option key={cat.categoryId} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Additional Categories (optional)
              </label>
              <div className="max-h-28 overflow-y-auto rounded-2xl border border-black/[0.08] p-3 space-y-1.5 bg-[#F5F5F7]">
                {categories
                  .filter((c) => c.name !== primaryCategory)
                  .map((cat) => (
                    <label
                      key={cat.categoryId}
                      className="flex items-center gap-2 text-xs text-[#1D1D1F] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={extraCategories.includes(cat.name)}
                        onChange={() => toggleExtraCategory(cat.name)}
                      />
                      <span>{cat.name}</span>
                    </label>
                  ))}
              </div>
            </div>
          </div>

          {availableSubcategories.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-2">
                Specialisations / Subcategories
              </label>
              <div className="flex flex-wrap gap-2">
                {availableSubcategories.map((sub) => {
                  const active = subcategories.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleSubcategory(sub)}
                      className={`px-3.5 py-1.5 rounded-full border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#1D1D1F] border-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Location & Delivery Modes */}
        <div className="pt-2 border-t border-black/[0.06] space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1D1D1F]">
            <MapPin className="w-4 h-4 text-[#0066CC]" />
            <span>Service Location &amp; Coverage</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Country
              </label>
              <input
                required
                disabled={disabled}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Province / Region
              </label>
              <select
                disabled={disabled}
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              >
                {SA_PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                City / Town
              </label>
              <input
                required
                disabled={disabled}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Suburb
              </label>
              <input
                disabled={disabled}
                value={suburb}
                onChange={(e) => setSuburb(e.target.value)}
                placeholder="e.g. Rosebank"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Postal Code
              </label>
              <input
                disabled={disabled}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="e.g. 2196"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Service Areas (comma-separated)
              </label>
              <input
                disabled={disabled}
                value={serviceAreasText}
                onChange={(e) => setServiceAreasText(e.target.value)}
                placeholder="Sandton, Randburg, Midrand"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-2">
              Service Delivery Methods
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DELIVERY_MODES.map((m) => (
                <label
                  key={m.value}
                  className="flex items-start gap-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] p-3.5 text-xs text-[#1D1D1F] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={deliveryTypes.includes(m.value)}
                    onChange={() => toggleDeliveryType(m.value)}
                    className="mt-0.5"
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Contact & Booking Availability */}
        <div className="pt-2 border-t border-black/[0.06] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Operating Hours
              </label>
              <input
                disabled={disabled}
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                placeholder="Mon-Fri 08:00-17:00"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Public WhatsApp Number
              </label>
              <input
                disabled={disabled}
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+27 82 000 0000"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm font-mono focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Business Email
              </label>
              <input
                type="email"
                disabled={disabled}
                value={businessEmail}
                onChange={(e) => setBusinessEmail(e.target.value)}
                placeholder="hello@business.co.za"
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
              Website URL (optional)
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-[#6E6E73] absolute left-3.5 top-3" />
              <input
                type="url"
                disabled={disabled}
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://yourbusiness.co.za"
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#1D1D1F]">
              Bookable Time Slots (SAST)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SLOT_CHOICES.map((slot) => {
                const active = availabilitySlots.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      setAvailabilitySlots((prev) =>
                        active ? prev.filter((s) => s !== slot) : [...prev, slot].sort()
                      )
                    }
                    className={`px-3 py-1 rounded-full border text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1D1D1F] border-[#1D1D1F] text-white'
                        : 'bg-[#F5F5F7] border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-5 pt-1 text-xs text-[#1D1D1F]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={weekendAvailable}
                  onChange={(e) => setWeekendAvailable(e.target.checked)}
                />
                <span>Weekend availability</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={emergencyAvailable}
                  onChange={(e) => setEmergencyAvailable(e.target.checked)}
                />
                <span>24/7 or emergency call-outs</span>
              </label>
            </div>
          </div>
        </div>

        <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06]">
          <p className="text-xs text-[#6E6E73]">
            Slug: <span className="font-mono text-[#1D1D1F]">{provider.slug}</span>
          </p>
          <button
            type="submit"
            disabled={disabled || savingProfile || uploadingTarget !== ''}
            className="px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors"
          >
            {savingProfile ? 'Saving Changes...' : 'Save Full Profile'}
          </button>
        </div>
      </form>

      {/* Verification Credentials Card */}
      <div className="apple-card p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#0066CC] mt-0.5 shrink-0" />
            <div>
              <h3 className="font-display text-base font-bold text-[#1D1D1F]">
                Business &amp; Credential Verification
              </h3>
              <p className="text-xs text-[#6E6E73] mt-0.5">
                Current Status:{' '}
                <strong className="capitalize text-[#1D1D1F]">
                  {provider.verificationStatus.replace('_', ' ')}
                </strong>
                {dossier?.reviewNote ? ` · Reviewer note: ${dossier.reviewNote}` : ''}
              </p>
            </div>
          </div>
          {provider.verificationStatus === 'verified' && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#21865A]">
              <CheckCircle2 className="w-4 h-4" />
              Verified Provider
            </span>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
            Registration / Trade Certificate / Qualification Notes
          </label>
          <input
            disabled={disabled || (!canRequestVerification && provider.verificationStatus === 'pending_review')}
            maxLength={300}
            value={credentialNote}
            onChange={(e) => setCredentialNote(e.target.value)}
            placeholder="e.g. CIPC Reg 2021/123456/07 · PIRB Licensed Plumber"
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.08] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
            Supporting Documents (ID, CIPC, Certificate, Insurance — PDF or Image, max 6)
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/[0.1] bg-[#F5F5F7] hover:bg-white text-xs font-semibold text-[#1D1D1F] cursor-pointer whitespace-nowrap transition-colors">
              <Upload className="w-3.5 h-3.5" />
              {uploadingTarget === 'verification' ? 'Uploading...' : 'Upload Document'}
              <input
                type="file"
                accept="image/*,application/pdf"
                disabled={
                  disabled ||
                  uploadingTarget !== '' ||
                  verificationDocURLs.length >= 6
                }
                onChange={(e) =>
                  void handleUploadMedia(e.target.files?.[0], 'verification')
                }
                className="hidden"
              />
            </label>
            <span className="text-xs text-[#6E6E73] font-mono tabular-nums">
              {verificationDocURLs.length} / 6 attached
            </span>
          </div>

          {verificationDocURLs.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {verificationDocURLs.map((docUrl, idx) => (
                <li
                  key={docUrl}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-4 py-2.5 text-xs"
                >
                  <a
                    href={sanitizeExternalUrl(docUrl) || '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#0066CC] hover:underline truncate"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    Verification Document #{idx + 1}
                  </a>
                  {canRequestVerification && (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        setVerificationDocURLs((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      aria-label="Remove verification document"
                      className="text-[#D9534F] hover:opacity-80 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {canRequestVerification && (
          <div>
            <button
              type="button"
              disabled={disabled || submittingVerification || uploadingTarget !== ''}
              onClick={() => void handleSubmitVerification()}
              className="px-5 py-2.5 rounded-full bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
            >
              {submittingVerification
                ? 'Submitting...'
                : provider.verificationStatus === 'rejected'
                  ? 'Resubmit for Verification'
                  : 'Submit for Verification'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
