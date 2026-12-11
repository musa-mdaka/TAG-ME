import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SA_PROVINCES } from '../data/marketplaceConstants';
import { useAuth } from '../contexts/AuthContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { formatAuthError, resendVerification, signInWithGoogle } from '../firebase/auth';
import { uploadMarketplaceImage } from '../firebase/storage';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import {
  fetchMyProviderProfile,
  fetchVerificationDossier,
  saveServiceListing,
  submitVerificationDossier,
  upsertProviderProfile,
} from '../services/marketplaceService';
import {
  DeliveryType,
  PricingModel,
  ProviderType,
} from '../types/marketplace';
import { sanitizeExternalUrl } from '../utils/formatters';

const CANDIDATE_TIME_SLOTS = [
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

const STEPS = [
  'Account',
  'Provider Type',
  'Business Details',
  'Location & Delivery',
  'Media & Portfolio',
  'First Service & Hours',
  'Review & Publish',
];

export function BecomeProviderPage() {
  useDocumentMeta({
    title: 'List Your Services · Become a Provider on TAG ME',
    description:
      'Create a service provider profile on TAG ME. Publish your services, operating hours, coverage areas, and start receiving customer enquiries and bookings.',
    canonicalPath: '/become-provider',
  });

  const { user, refreshProfile } = useAuth();
  const { categories, refreshMarketplace } = useMarketplace();
  const navigate = useNavigate();

  const [step, setStep] = useState(user ? 1 : 0);
  const [providerType, setProviderType] = useState<ProviderType>('independent');
  const [displayName, setDisplayName] = useState('');
  const [headline, setHeadline] = useState('');
  const [description, setDescription] = useState('');
  const [primaryCategory, setPrimaryCategory] = useState('Home and Property');
  const [additionalCats, setAdditionalCats] = useState<string[]>([]);
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [website, setWebsite] = useState('');

  const [country, setCountry] = useState('South Africa');
  const [province, setProvince] = useState('Gauteng');
  const [city, setCity] = useState('Johannesburg');
  const [suburb, setSuburb] = useState('');
  const [serviceAreasText, setServiceAreasText] = useState('');
  const [deliveryTypes, setDeliveryTypes] = useState<DeliveryType[]>(['mobile']);

  const [logoURL, setLogoURL] = useState('');
  const [coverURL, setCoverURL] = useState('');
  const [portfolioURLs, setPortfolioURLs] = useState<string[]>([]);
  const [credentialNote, setCredentialNote] = useState('');
  const [verificationDocURLs, setVerificationDocURLs] = useState<string[]>([]);
  const [requestVerification, setRequestVerification] = useState(false);

  const [operatingHours, setOperatingHours] = useState('Mon–Fri 08:00–17:00 · Sat 09:00–13:00');
  const [availabilitySlots, setAvailabilitySlots] = useState<string[]>([
    '08:00',
    '09:30',
    '11:00',
    '13:00',
    '14:30',
    '16:00',
  ]);
  const [weekendAvailable, setWeekendAvailable] = useState(false);
  const [emergencyAvailable, setEmergencyAvailable] = useState(false);
  const [firstServiceTitle, setFirstServiceTitle] = useState('');
  const [firstServiceDesc, setFirstServiceDesc] = useState('');
  const [firstServicePricing, setFirstServicePricing] = useState<PricingModel>('starting_from');
  const [firstServicePrice, setFirstServicePrice] = useState('450');

  const [existingId, setExistingId] = useState<string | undefined>(undefined);
  const [portfolioUrlInput, setPortfolioUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user && step === 0) setStep(1);
    if (!user) return;
    void fetchMyProviderProfile(user.uid).then(async (existing) => {
      if (!existing) return;
      setExistingId(existing.providerId);
      setProviderType(existing.providerType);
      setDisplayName(existing.displayName);
      setHeadline(existing.headline || '');
      setDescription(existing.description);
      setPrimaryCategory(existing.primaryCategory);
      setAdditionalCats(existing.categories.filter((c) => c !== existing.primaryCategory));
      setWhatsappNumber(existing.whatsappNumber || '');
      setBusinessEmail(existing.businessEmail || '');
      setWebsite(existing.website || '');
      setCountry(existing.country);
      setProvince(existing.province);
      setCity(existing.city);
      setSuburb(existing.suburb || '');
      setServiceAreasText((existing.serviceAreas || []).join(', '));
      setDeliveryTypes(existing.serviceDeliveryTypes);
      setLogoURL(existing.logoURL || '');
      setCoverURL(existing.coverURL || '');
      setPortfolioURLs(existing.portfolioURLs || []);
      setOperatingHours(existing.operatingHours || '');
      setAvailabilitySlots(
        existing.availabilitySlots && existing.availabilitySlots.length > 0
          ? existing.availabilitySlots
          : ['08:00', '09:30', '11:00', '13:00', '14:30', '16:00']
      );
      setWeekendAvailable(Boolean(existing.weekendAvailable));
      setEmergencyAvailable(Boolean(existing.emergencyAvailable));
      setCredentialNote(existing.credentialNote || '');
      const dossier = await fetchVerificationDossier(existing.providerId);
      if (dossier?.documentURLs) {
        setVerificationDocURLs(dossier.documentURLs);
      }
    });
  }, [user, step]);

  const completionPct = useMemo(() => {
    let score = 20;
    if (displayName.trim().length >= 2) score += 20;
    if (description.trim().length >= 10) score += 15;
    if (city.trim().length >= 2) score += 15;
    if (deliveryTypes.length > 0) score += 10;
    if (logoURL || coverURL) score += 10;
    if (firstServiceTitle.trim().length >= 2) score += 10;
    return Math.min(100, score);
  }, [displayName, description, city, deliveryTypes, logoURL, coverURL, firstServiceTitle]);

  const handleUpload = async (
    file: File | undefined,
    target: 'logo' | 'cover' | 'portfolio' | 'verification'
  ) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url =
        target === 'verification'
          ? await uploadMarketplaceImage(file, 'verificationDocs')
          : await uploadMarketplaceImage(file, 'providers');
      if (target === 'logo') setLogoURL(url);
      else if (target === 'cover') setCoverURL(url);
      else if (target === 'verification')
        setVerificationDocURLs((prev) => [...prev, url].slice(0, 6));
      else setPortfolioURLs((prev) => [...prev, url].slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const toggleDelivery = (mode: DeliveryType) => {
    setDeliveryTypes((prev) =>
      prev.includes(mode) ? prev.filter((x) => x !== mode) : [...prev, mode]
    );
  };

  const handlePublish = async (asDraft: boolean) => {
    setError('');
    if (!user) {
      setStep(0);
      return;
    }
    if (!user.emailVerified) {
      setError('Verify your email address before publishing your provider storefront.');
      return;
    }
    if (displayName.trim().length < 2 || description.trim().length < 10) {
      setError('Provide a business/professional name and a description (at least 10 characters).');
      return;
    }
    if (deliveryTypes.length === 0) {
      setError('Select at least one service delivery mode.');
      return;
    }

    setSubmitting(true);
    try {
      const allCategories = Array.from(new Set([primaryCategory, ...additionalCats]));
      const serviceAreas = serviceAreasText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const cleanLogoUrl = sanitizeExternalUrl(logoURL) || '';
      const cleanCoverUrl = sanitizeExternalUrl(coverURL) || '';
      const cleanPortfolioUrls = portfolioURLs
        .map((url) => sanitizeExternalUrl(url))
        .filter((url): url is string => Boolean(url))
        .slice(0, 10);

      const saved = await upsertProviderProfile({
        providerId: existingId,
        providerType,
        displayName,
        slug: '',
        headline,
        description,
        logoURL: cleanLogoUrl,
        coverURL: cleanCoverUrl,
        primaryCategory,
        categories: allCategories,
        subcategories: [],
        country,
        province,
        city,
        suburb,
        serviceAreas,
        serviceDeliveryTypes: deliveryTypes,
        operatingHours,
        availabilitySlots,
        weekendAvailable,
        emergencyAvailable,
        whatsappNumber,
        businessEmail: businessEmail || user.email || '',
        website,
        portfolioURLs: cleanPortfolioUrls,
        verificationStatus: 'not_submitted',
        credentialNote,
        profileStatus: asDraft ? 'draft' : 'published',
        requestVerification,
      });

      if (requestVerification || verificationDocURLs.length > 0) {
        await submitVerificationDossier({
          providerId: saved.providerId,
          providerName: saved.displayName,
          credentialNote,
          documentURLs: verificationDocURLs,
        });
      }

      if (firstServiceTitle.trim().length >= 2) {
        const catObj = categories.find((c) => c.name === primaryCategory) || categories[0];
        await saveServiceListing({
          providerId: saved.providerId,
          title: firstServiceTitle.trim(),
          description:
            firstServiceDesc.trim() ||
            `Service offered by ${saved.displayName} in ${saved.city}.`,
          categoryId: catObj.categoryId,
          categoryName: catObj.name,
          pricingModel: firstServicePricing,
          price:
            firstServicePricing === 'custom_quote' || firstServicePricing === 'contact'
              ? 0
              : Number(firstServicePrice || 0),
          currency: 'ZAR',
          deliveryTypes,
          status: 'published',
        });
      }

      await refreshProfile();
      await refreshMarketplace();
      navigate('/provider-dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save provider profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1D1D1F] tracking-[-0.025em]">
            Service Provider Onboarding
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73]">
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </p>
        </div>
        <div className="text-right">
          <span className="font-mono tabular-nums text-xs font-semibold text-[#0066CC]">
            {completionPct}% complete
          </span>
          <div className="w-40 h-2 rounded-full bg-black/[0.08] mt-1.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0066CC] transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Step Pill Bar */}
      <div className="mb-6 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            disabled={idx === 0 && Boolean(user)}
            onClick={() => {
              if (user || idx === 0) setStep(idx);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
              idx === step
                ? 'bg-[#1D1D1F] text-white shadow-sm'
                : idx < step
                  ? 'bg-[#EAF6F0] text-[#21865A]'
                  : 'bg-white border border-black/[0.07] text-[#6E6E73]'
            }`}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      {user && !user.emailVerified && (
        <div className="mb-6 rounded-2xl bg-[#FFF8EB] border border-[#E5A23B]/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#7A4D0B]">
          <span>
            Your email address is not yet verified. Verify via the link sent to your inbox, then refresh.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                void resendVerification().catch((err) => setError(formatAuthError(err)))
              }
              className="px-3.5 py-1.5 rounded-full bg-white border border-[#E5A23B] font-semibold cursor-pointer"
            >
              Resend Email
            </button>
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="px-3.5 py-1.5 rounded-full bg-[#1D1D1F] text-white font-semibold cursor-pointer"
            >
              I Verified
            </button>
          </div>
        </div>
      )}

      <div className="apple-card p-6 sm:p-8 space-y-6 tag-animate-fade-up">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Step 1: Account Creation
            </h2>
            <p className="text-sm text-[#6E6E73]">
              Sign in with Google or register an account to manage your TAG ME provider storefront.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  void signInWithGoogle('provider').catch((err) => setError(formatAuthError(err)))
                }
                className="px-5 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Continue with Google
              </button>
              <Link
                to="/register?role=provider"
                className="px-5 py-2.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] hover:bg-white text-sm font-semibold text-[#1D1D1F] transition-colors"
              >
                Register with Email &amp; Password
              </Link>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Step 2: Provider Type
            </h2>
            <p className="text-sm text-[#6E6E73]">
              Formal company registration is optional. Independent professionals and freelancers are welcome.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  { id: 'independent', label: 'Independent Professional' },
                  { id: 'freelancer', label: 'Freelancer' },
                  { id: 'small_business', label: 'Small Business' },
                  { id: 'company', label: 'Registered Company' },
                  { id: 'organisation', label: 'Other Organisation' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProviderType(opt.id)}
                  className={`p-4 rounded-2xl border text-left text-sm font-semibold transition-all cursor-pointer ${
                    providerType === opt.id
                      ? 'bg-[#1D1D1F] border-[#1D1D1F] text-white shadow-sm'
                      : 'bg-[#F5F5F7] border-black/[0.06] text-[#1D1D1F] hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Step 3: Business or Professional Information
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                Public Business or Professional Name
              </label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Khumalo Electrical & Solar"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                Short Headline
              </label>
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Certified residential electrician & backup power installer"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                Description
              </label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your experience, what makes your service dependable, and who you serve..."
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Main Category
                </label>
                <select
                  value={primaryCategory}
                  onChange={(e) => setPrimaryCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                >
                  {categories.map((c) => (
                    <option key={c.categoryId} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  WhatsApp / Business Phone (optional)
                </label>
                <input
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+27 82 000 0000"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1.5">
                Additional Categories (optional)
              </label>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((c) => c.name !== primaryCategory)
                  .map((c) => {
                    const checked = additionalCats.includes(c.name);
                    return (
                      <button
                        key={c.categoryId}
                        type="button"
                        onClick={() =>
                          setAdditionalCats((prev) =>
                            checked ? prev.filter((x) => x !== c.name) : [...prev, c.name]
                          )
                        }
                        className={`px-3.5 py-1.5 rounded-full border text-xs font-medium cursor-pointer transition-all ${
                          checked
                            ? 'bg-[#0066CC] border-[#0066CC] text-white'
                            : 'bg-[#F5F5F7] border-black/[0.06] text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Step 4: Location &amp; Service Delivery
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Country
                </label>
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Province
                </label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                >
                  {SA_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  City
                </label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Suburb (private street address stays hidden)
                </label>
                <input
                  value={suburb}
                  onChange={(e) => setSuburb(e.target.value)}
                  placeholder="e.g. Sandton"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                Suburbs / Areas Served (comma-separated)
              </label>
              <input
                value={serviceAreasText}
                onChange={(e) => setServiceAreasText(e.target.value)}
                placeholder="Sandton, Rosebank, Midrand, Randburg"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-2">
                How do you deliver your service?
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'mobile', label: 'Travel to Customer' },
                    { id: 'physical', label: 'Physical Premises' },
                    { id: 'remote', label: 'Remote / Online' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDelivery(d.id)}
                    className={`py-2.5 px-4 rounded-full border text-xs font-semibold cursor-pointer transition-all ${
                      deliveryTypes.includes(d.id)
                        ? 'bg-[#1D1D1F] border-[#1D1D1F] text-white shadow-sm'
                        : 'bg-[#F5F5F7] border-black/[0.07] text-[#1D1D1F]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
                Step 5: Profile Images &amp; Credentials
              </h2>
              <p className="mt-1 text-xs text-[#6E6E73]">
                All images and documents on this step are optional. Upload files (requires Firebase Storage enabled in Firebase Console), paste a public HTTPS image link, or click Continue to finish setup without images.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] p-4">
                <label htmlFor="onboard-logo-file" className="block text-xs font-semibold text-[#1D1D1F]">
                  Profile Photo or Logo (optional, max 4 MB)
                </label>
                <input
                  id="onboard-logo-file"
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => {
                    void handleUpload(e.target.files?.[0], 'logo');
                    e.currentTarget.value = '';
                  }}
                  className="text-xs text-[#6E6E73] block w-full"
                />
                <input
                  type="url"
                  aria-label="Or paste HTTPS logo URL"
                  value={logoURL}
                  onChange={(e) => setLogoURL(e.target.value)}
                  placeholder="Or paste https://... logo URL"
                  className="w-full px-3.5 py-2 rounded-full border border-black/[0.08] bg-white text-xs"
                />
                {sanitizeExternalUrl(logoURL) && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={sanitizeExternalUrl(logoURL) || ''}
                      alt="Logo preview"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-2xl object-cover border border-black/[0.08]"
                    />
                    <button
                      type="button"
                      onClick={() => setLogoURL('')}
                      className="text-xs font-semibold text-[#D9534F] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] p-4">
                <label htmlFor="onboard-cover-file" className="block text-xs font-semibold text-[#1D1D1F]">
                  Storefront Cover Image (optional, max 4 MB)
                </label>
                <input
                  id="onboard-cover-file"
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => {
                    void handleUpload(e.target.files?.[0], 'cover');
                    e.currentTarget.value = '';
                  }}
                  className="text-xs text-[#6E6E73] block w-full"
                />
                <input
                  type="url"
                  aria-label="Or paste HTTPS cover URL"
                  value={coverURL}
                  onChange={(e) => setCoverURL(e.target.value)}
                  placeholder="Or paste https://... cover banner URL"
                  className="w-full px-3.5 py-2 rounded-full border border-black/[0.08] bg-white text-xs"
                />
                {sanitizeExternalUrl(coverURL) && (
                  <div className="space-y-1 pt-1">
                    <img
                      src={sanitizeExternalUrl(coverURL) || ''}
                      alt="Cover preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-20 rounded-2xl object-cover border border-black/[0.08]"
                    />
                    <button
                      type="button"
                      onClick={() => setCoverURL('')}
                      className="text-xs font-semibold text-[#D9534F] hover:underline cursor-pointer"
                    >
                      Remove cover
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] p-4">
              <label htmlFor="onboard-portfolio-file" className="block text-xs font-semibold text-[#1D1D1F]">
                Portfolio Samples (optional)
              </label>
              <input
                id="onboard-portfolio-file"
                type="file"
                accept="image/*"
                disabled={uploading || portfolioURLs.length >= 8}
                onChange={(e) => {
                  void handleUpload(e.target.files?.[0], 'portfolio');
                  e.currentTarget.value = '';
                }}
                className="text-xs text-[#6E6E73] block w-full"
              />
              <div className="flex gap-2">
                <input
                  type="url"
                  aria-label="Add portfolio HTTPS image URL"
                  value={portfolioUrlInput}
                  onChange={(e) => setPortfolioUrlInput(e.target.value)}
                  placeholder="Or paste https://... portfolio image URL"
                  className="flex-1 px-3.5 py-2 rounded-full border border-black/[0.08] bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={portfolioURLs.length >= 8}
                  onClick={() => {
                    const clean = sanitizeExternalUrl(portfolioUrlInput);
                    if (!clean) {
                      setError('Enter a valid http:// or https:// image URL.');
                      return;
                    }
                    setError('');
                    setPortfolioURLs((prev) => [...prev, clean].slice(0, 8));
                    setPortfolioUrlInput('');
                  }}
                  className="px-4 py-2 rounded-full border border-black/[0.08] bg-white hover:bg-[#1D1D1F] hover:text-white text-xs font-semibold text-[#1D1D1F] cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
                >
                  Add Link
                </button>
              </div>
              {portfolioURLs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {portfolioURLs.map((u, i) => {
                    const safeU = sanitizeExternalUrl(u);
                    if (!safeU) return null;
                    return (
                      <div key={`${safeU}-${i}`} className="relative">
                        <img
                          src={safeU}
                          alt={`Portfolio ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-2xl object-cover border border-black/[0.08]"
                        />
                        <button
                          type="button"
                          aria-label={`Remove portfolio image ${i + 1}`}
                          onClick={() =>
                            setPortfolioURLs((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="mt-1 block text-[11px] font-semibold text-[#D9534F] hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-black/[0.06] space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium text-[#1D1D1F] cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestVerification}
                  onChange={(e) => setRequestVerification(e.target.checked)}
                />
                <span>Submit profile for administrator verification review</span>
              </label>
              <input
                value={credentialNote}
                onChange={(e) => setCredentialNote(e.target.value)}
                placeholder="Optional trade registration, Wireman's licence, or professional body reference"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
              <div>
                <label htmlFor="onboard-verification-file" className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                  Private Verification Document Upload (ID / Licence / Certificate PDF or Image, max 5 MB — visible only to admins)
                </label>
                <input
                  id="onboard-verification-file"
                  type="file"
                  accept="image/*,application/pdf"
                  disabled={uploading}
                  onChange={(e) => {
                    void handleUpload(e.target.files?.[0], 'verification');
                    e.currentTarget.value = '';
                  }}
                  className="text-xs text-[#6E6E73]"
                />
                {verificationDocURLs.length > 0 && (
                  <p className="mt-1.5 text-xs font-medium text-[#21865A]">
                    {verificationDocURLs.length} private credential document(s) attached.
                  </p>
                )}
              </div>
            </div>

            {uploading && (
              <p role="status" aria-live="polite" className="text-xs font-medium text-[#0066CC]">
                Uploading file to Firebase Storage...
              </p>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Step 6: Initial Service Listing &amp; Operating Hours
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#1D1D1F] mb-1">
                Operating Hours
              </label>
              <input
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#1D1D1F]">
                Bookable Appointment Time Slots (Africa/Johannesburg)
              </label>
              <div className="flex flex-wrap gap-2">
                {CANDIDATE_TIME_SLOTS.map((slot) => {
                  const selected = availabilitySlots.includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() =>
                        setAvailabilitySlots((prev) =>
                          selected
                            ? prev.filter((x) => x !== slot)
                            : [...prev, slot].sort()
                        )
                      }
                      className={`px-3.5 py-1.5 rounded-full border text-xs font-mono cursor-pointer transition-all ${
                        selected
                          ? 'bg-[#1D1D1F] border-[#1D1D1F] text-white'
                          : 'bg-[#F5F5F7] border-black/[0.06] text-[#6E6E73]'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-4 pt-1 text-xs text-[#1D1D1F]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={weekendAvailable}
                    onChange={(e) => setWeekendAvailable(e.target.checked)}
                  />
                  <span>Weekend bookings available</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emergencyAvailable}
                    onChange={(e) => setEmergencyAvailable(e.target.checked)}
                  />
                  <span>Emergency / same-day call-outs</span>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-black/[0.06] space-y-4">
              <p className="text-xs font-semibold text-[#6E6E73]">
                First Service Offering (you can add more from your Provider Dashboard)
              </p>
              <input
                value={firstServiceTitle}
                onChange={(e) => setFirstServiceTitle(e.target.value)}
                placeholder="Service title (e.g. Residential Plumbing Call-Out)"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
              <textarea
                rows={3}
                value={firstServiceDesc}
                onChange={(e) => setFirstServiceDesc(e.target.value)}
                placeholder="Describe what is included in this service..."
                className="w-full px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <select
                  value={firstServicePricing}
                  onChange={(e) => setFirstServicePricing(e.target.value as PricingModel)}
                  className="px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm focus:bg-white focus:outline-none focus:border-[#0066CC]"
                >
                  <option value="starting_from">Starting From (ZAR)</option>
                  <option value="fixed">Fixed Price (ZAR)</option>
                  <option value="hourly">Hourly Rate (ZAR)</option>
                  <option value="daily">Daily Rate (ZAR)</option>
                  <option value="custom_quote">Custom Quotation</option>
                  <option value="contact">Contact for Pricing</option>
                </select>
                {firstServicePricing !== 'custom_quote' &&
                  firstServicePricing !== 'contact' && (
                    <input
                      type="number"
                      min={0}
                      value={firstServicePrice}
                      onChange={(e) => setFirstServicePrice(e.target.value)}
                      placeholder="Amount in ZAR"
                      className="px-3.5 py-2.5 rounded-2xl border border-black/[0.08] bg-[#F5F5F7] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#0066CC]"
                    />
                  )}
              </div>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1D1D1F]">
              Step 7: Review &amp; Publish
            </h2>
            <div className="rounded-2xl bg-[#F5F5F7] border border-black/[0.06] p-5 space-y-2 text-sm">
              <p className="font-display text-lg font-bold text-[#1D1D1F]">
                {displayName || 'Unnamed Provider'}
              </p>
              <p className="text-xs text-[#6E6E73]">
                {primaryCategory} · {[suburb, city, province].filter(Boolean).join(', ')}
              </p>
              <p className="text-[#1D1D1F] pt-2">{description}</p>
              {firstServiceTitle && (
                <p className="pt-2 text-xs font-semibold text-[#0066CC]">
                  Initial Service: {firstServiceTitle}
                </p>
              )}
              <p className="text-xs text-[#6E6E73]">
                Verification: {requestVerification ? 'Will be submitted for admin review' : 'Not requested yet (can request later)'}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-2xl bg-[#FDF0EF] border border-[#D9534F]/25 px-4 py-3 text-xs text-[#D9534F]"
          >
            {error}
          </div>
        )}

        <div className="pt-4 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 0 || (step === 1 && Boolean(user))}
            onClick={() => {
              setError('');
              setStep((s) => Math.max(0, s - 1));
            }}
            className="px-5 py-2.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] hover:bg-white disabled:opacity-40 text-sm font-semibold text-[#1D1D1F] cursor-pointer transition-colors"
          >
            Previous
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              disabled={step === 0 && !user}
              onClick={() => {
                setError('');
                setStep((s) => Math.min(STEPS.length - 1, s + 1));
              }}
              className="px-6 py-2.5 rounded-full bg-[#1D1D1F] hover:bg-[#0066CC] disabled:opacity-40 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Continue
            </button>
          ) : (
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handlePublish(true)}
                className="px-5 py-2.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] hover:bg-white text-sm font-semibold text-[#1D1D1F] cursor-pointer transition-colors"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handlePublish(false)}
                className="px-6 py-2.5 rounded-full bg-[#0066CC] hover:bg-[#0052A3] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors shadow-sm"
              >
                {submitting ? 'Publishing...' : 'Publish Listing'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
