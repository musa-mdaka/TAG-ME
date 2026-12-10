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
    title: 'List Your Services · Become a Provider on TAG',
    description:
      'Create a service provider profile on TAG. Publish your services, operating hours, coverage areas, and start receiving customer enquiries and bookings.',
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

      const saved = await upsertProviderProfile({
        providerId: existingId,
        providerType,
        displayName,
        slug: '',
        headline,
        description,
        logoURL,
        coverURL,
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
        portfolioURLs,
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
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#162D50]">
            Service Provider Onboarding
          </h1>
          <p className="mt-1 text-sm text-[#5B6B82]">
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </p>
        </div>
        <div className="text-right">
          <span className="font-mono tabular-nums text-xs font-semibold text-[#0F766E]">
            {completionPct}% complete
          </span>
          <div className="w-36 h-1.5 rounded-full bg-[#E5EAF0] mt-1 overflow-hidden">
            <div
              className="h-full bg-[#17A89B] transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </div>

      {user && !user.emailVerified && (
        <div className="mb-6 rounded-xl bg-[#FFF8EB] border border-[#E5A23B]/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#7A4D0B]">
          <span>
            Your email address is not yet verified. Verify via the link sent to your inbox, then refresh.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                void resendVerification().catch((err) => setError(formatAuthError(err)))
              }
              className="px-3 py-1.5 rounded-md bg-white border border-[#E5A23B] font-semibold cursor-pointer"
            >
              Resend Email
            </button>
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="px-3 py-1.5 rounded-md bg-[#162D50] text-white font-semibold cursor-pointer"
            >
              I Verified
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl bg-white border border-[#E5EAF0] p-6 sm:p-8 space-y-6">
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Step 1: Account Creation
            </h2>
            <p className="text-sm text-[#5B6B82]">
              Sign in with Google or register an account to manage your TAG provider storefront.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  void signInWithGoogle('provider').catch((err) => setError(formatAuthError(err)))
                }
                className="px-5 py-2.5 rounded-lg bg-[#162D50] text-white text-sm font-semibold cursor-pointer"
              >
                Continue with Google
              </button>
              <Link
                to="/register?role=provider"
                className="px-5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm font-semibold text-[#172337]"
              >
                Register with Email &amp; Password
              </Link>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Step 2: Provider Type
            </h2>
            <p className="text-sm text-[#5B6B82]">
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
                  className={`p-4 rounded-xl border text-left text-sm font-semibold transition-colors cursor-pointer ${
                    providerType === opt.id
                      ? 'bg-[#162D50] border-[#162D50] text-white'
                      : 'bg-white border-[#E5EAF0] text-[#172337] hover:border-[#17A89B]'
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
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Step 3: Business or Professional Information
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#172337] mb-1">
                Public Business or Professional Name
              </label>
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Khumalo Electrical & Solar"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172337] mb-1">
                Short Headline
              </label>
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Certified residential electrician & backup power installer"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172337] mb-1">
                Description
              </label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your experience, what makes your service dependable, and who you serve..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1">
                  Main Category
                </label>
                <select
                  value={primaryCategory}
                  onChange={(e) => setPrimaryCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.categoryId} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1">
                  WhatsApp / Business Phone (optional)
                </label>
                <input
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+27 82 000 0000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172337] mb-1.5">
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
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                          checked
                            ? 'bg-[#0F766E] border-[#0F766E] text-white'
                            : 'bg-[#F7F9FC] border-[#E5EAF0] text-[#5B6B82]'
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
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Step 4: Location &amp; Service Delivery
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1">
                  Country
                </label>
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1">
                  Province
                </label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
                >
                  {SA_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1">
                  City
                </label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1">
                  Suburb (private street address stays hidden)
                </label>
                <input
                  value={suburb}
                  onChange={(e) => setSuburb(e.target.value)}
                  placeholder="e.g. Sandton"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172337] mb-1">
                Suburbs / Areas Served (comma-separated)
              </label>
              <input
                value={serviceAreasText}
                onChange={(e) => setServiceAreasText(e.target.value)}
                placeholder="Sandton, Rosebank, Midrand, Randburg"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172337] mb-2">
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
                    className={`py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      deliveryTypes.includes(d.id)
                        ? 'bg-[#162D50] border-[#162D50] text-white'
                        : 'bg-white border-[#E5EAF0] text-[#172337]'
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
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Step 5: Profile Images &amp; Credentials
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1.5">
                  Profile Photo or Logo (max 4 MB)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUpload(e.target.files?.[0], 'logo')}
                  className="text-xs text-[#5B6B82]"
                />
                {logoURL && (
                  <img
                    src={logoURL}
                    alt="Uploaded logo preview"
                    className="mt-2 w-16 h-16 rounded-lg object-cover border border-[#E5EAF0]"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1.5">
                  Storefront Cover Image (max 4 MB)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUpload(e.target.files?.[0], 'cover')}
                  className="text-xs text-[#5B6B82]"
                />
                {coverURL && (
                  <img
                    src={coverURL}
                    alt="Uploaded cover preview"
                    className="mt-2 w-full h-20 rounded-lg object-cover border border-[#E5EAF0]"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172337] mb-1.5">
                Portfolio Samples (optional)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleUpload(e.target.files?.[0], 'portfolio')}
                className="text-xs text-[#5B6B82]"
              />
              {portfolioURLs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {portfolioURLs.map((u, i) => (
                    <img
                      key={i}
                      src={u}
                      alt={`Portfolio ${i + 1}`}
                      className="w-16 h-16 rounded-lg object-cover border border-[#E5EAF0]"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#E5EAF0] space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium text-[#172337] cursor-pointer">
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
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
              />
              <div>
                <label className="block text-xs font-semibold text-[#172337] mb-1">
                  Private Verification Document Upload (ID / Licence / Certificate PDF or Image, max 5 MB — visible only to admins)
                </label>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => void handleUpload(e.target.files?.[0], 'verification')}
                  className="text-xs text-[#5B6B82]"
                />
                {verificationDocURLs.length > 0 && (
                  <p className="mt-1.5 text-xs font-medium text-[#21865A]">
                    {verificationDocURLs.length} private credential document(s) attached.
                  </p>
                )}
              </div>
            </div>

            {uploading && <p className="text-xs font-medium text-[#0F766E]">Uploading file to Firebase Storage...</p>}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Step 6: Initial Service Listing &amp; Operating Hours
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#172337] mb-1">
                Operating Hours
              </label>
              <input
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#172337]">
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
                      className={`px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                        selected
                          ? 'bg-[#162D50] border-[#162D50] text-white'
                          : 'bg-[#F7F9FC] border-[#E5EAF0] text-[#5B6B82]'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-4 pt-1 text-xs text-[#172337]">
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

            <div className="pt-3 border-t border-[#E5EAF0] space-y-4">
              <p className="text-xs font-semibold text-[#5B6B82]">
                First Service Offering (you can add more from your Provider Dashboard)
              </p>
              <input
                value={firstServiceTitle}
                onChange={(e) => setFirstServiceTitle(e.target.value)}
                placeholder="Service title (e.g. Residential Plumbing Call-Out)"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
              />
              <textarea
                rows={3}
                value={firstServiceDesc}
                onChange={(e) => setFirstServiceDesc(e.target.value)}
                placeholder="Describe what is included in this service..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <select
                  value={firstServicePricing}
                  onChange={(e) => setFirstServicePricing(e.target.value as PricingModel)}
                  className="px-3 py-2.5 rounded-lg border border-[#E5EAF0] bg-white text-sm"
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
                      className="px-3.5 py-2.5 rounded-lg border border-[#E5EAF0] text-sm font-mono tabular-nums"
                    />
                  )}
              </div>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#162D50]">
              Step 7: Review &amp; Publish
            </h2>
            <div className="rounded-xl bg-[#F7F9FC] border border-[#E5EAF0] p-5 space-y-2 text-sm">
              <p className="font-display text-lg font-bold text-[#172337]">
                {displayName || 'Unnamed Provider'}
              </p>
              <p className="text-xs text-[#5B6B82]">
                {primaryCategory} · {[suburb, city, province].filter(Boolean).join(', ')}
              </p>
              <p className="text-[#172337] pt-2">{description}</p>
              {firstServiceTitle && (
                <p className="pt-2 text-xs font-semibold text-[#162D50]">
                  Initial Service: {firstServiceTitle}
                </p>
              )}
              <p className="text-xs text-[#5B6B82]">
                Verification: {requestVerification ? 'Will be submitted for admin review' : 'Not requested yet (can request later)'}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-[#FDF0EF] border border-[#D9534F]/25 px-4 py-3 text-xs text-[#D9534F]">
            {error}
          </div>
        )}

        <div className="pt-4 border-t border-[#E5EAF0] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 0 || (step === 1 && Boolean(user))}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="px-4 py-2.5 rounded-lg border border-[#E5EAF0] disabled:opacity-40 text-sm font-semibold text-[#172337] cursor-pointer"
          >
            Previous
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              disabled={step === 0 && !user}
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
              className="px-5 py-2.5 rounded-lg bg-[#162D50] hover:bg-[#243F61] disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
            >
              Continue
            </button>
          ) : (
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handlePublish(true)}
                className="px-4 py-2.5 rounded-lg border border-[#E5EAF0] text-sm font-semibold text-[#172337] cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handlePublish(false)}
                className="px-5 py-2.5 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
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
