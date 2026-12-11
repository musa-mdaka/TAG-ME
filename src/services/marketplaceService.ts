import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ZodSchema } from 'zod';
import { DEMO_PROVIDERS, DEMO_SERVICES } from '../data/demoCatalog';
import { CATEGORY_SEED_CATALOG } from '../data/marketplaceConstants';
import { auth, db, handleFirestoreError, OperationType } from '../firebase/config';
import {
  bookingRequestSchema,
  categorySchema,
  enquirySchema,
  providerProfileSchema,
  quotationProposalSchema,
  quotationRequestSchema,
  reportSchema,
  reviewSchema,
  serviceListingSchema,
} from '../schemas/marketplaceSchemas';
import {
  AdminRecord,
  AnalyticsEvent,
  AppNotification,
  Booking,
  BookingStatus,
  Category,
  ChatMessage,
  Conversation,
  Enquiry,
  EnquiryStatus,
  Favourite,
  PlatformSettings,
  ProfileStatus,
  ProviderProfile,
  Quotation,
  QuotationStatus,
  ReportItem,
  ReportStatus,
  Review,
  ServiceListing,
  ServiceStatus,
  SubscriptionRecord,
  UserProfile,
  VerificationSubmission,
} from '../types/marketplace';

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function assertValid<T>(schema: ZodSchema<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Validation failed.');
  }
  return parsed.data;
}

function toMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return (ts as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function assertVerifiedAuth(): { uid: string; displayName: string } {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to perform this action.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before submitting or editing marketplace records.');
  }
  return {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'TAG ME User',
  };
}

// ---------------------------------------------------------------------------
// Categories & Platform Settings
// ---------------------------------------------------------------------------
export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = includeInactive
      ? query(collection(db, path), orderBy('displayOrder', 'asc'), limit(50))
      : query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as Category);
    return items.sort((a, b) => a.displayOrder - b.displayOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function seedDefaultCategories(): Promise<void> {
  assertVerifiedAuth();
  const path = 'categories';
  try {
    const batch = writeBatch(db);
    for (const cat of CATEGORY_SEED_CATALOG) {
      const ref = doc(db, path, cat.categoryId);
      batch.set(ref, {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCategory(
  category: Omit<Category, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  assertVerifiedAuth();
  const normalized = assertValid(categorySchema, {
    ...category,
    slug: slugify(category.slug || category.name) || 'category',
  });
  const path = `categories/${normalized.categoryId}`;
  try {
    const ref = doc(db, 'categories', normalized.categoryId);
    if (isNew) {
      await setDoc(ref, {
        ...normalized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: normalized.name,
        slug: normalized.slug,
        description: normalized.description,
        icon: normalized.icon,
        subcategories: normalized.subcategories,
        active: normalized.active,
        displayOrder: normalized.displayOrder,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  const path = 'platformSettings/config';
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'config'));
    if (snap.exists()) {
      return snap.data() as PlatformSettings;
    }
    return {
      platformName: 'TAG ME',
      tagline: 'Find services. Connect. Get things done.',
      supportEmail: 'support@tagmarketplace.co.za',
      defaultCurrency: 'ZAR',
      supportedCountries: ['South Africa'],
      demoListingsEnabled: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlatformSettings(
  settings: Omit<PlatformSettings, 'updatedAt'>
): Promise<void> {
  assertVerifiedAuth();
  const path = 'platformSettings/config';
  try {
    await setDoc(doc(db, 'platformSettings', 'config'), {
      platformName: settings.platformName.trim().slice(0, 80) || 'TAG ME',
      tagline: settings.tagline.trim().slice(0, 160),
      supportEmail: settings.supportEmail.trim().slice(0, 180),
      defaultCurrency: settings.defaultCurrency.trim().slice(0, 10) || 'ZAR',
      supportedCountries: settings.supportedCountries.slice(0, 30),
      demoListingsEnabled: settings.demoListingsEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Providers & Service Listings
// ---------------------------------------------------------------------------
export async function fetchPublishedProviders(maxCount = 50): Promise<ProviderProfile[]> {
  const path = 'providers';
  try {
    const q = query(
      collection(db, path),
      where('profileStatus', '==', 'published'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProviderProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProvidersForAdmin(maxCount = 80): Promise<ProviderProfile[]> {
  const path = 'providers';
  try {
    const q = query(collection(db, path), orderBy(documentId()), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProviderProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProviderByIdOrSlug(idOrSlug: string): Promise<ProviderProfile | null> {
  const path = `providers/${idOrSlug}`;
  try {
    const direct = await getDoc(doc(db, 'providers', idOrSlug));
    if (direct.exists()) return direct.data() as ProviderProfile;

    const q = query(
      collection(db, 'providers'),
      where('slug', '==', idOrSlug),
      where('profileStatus', '==', 'published'),
      limit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as ProviderProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMyProviderProfile(uid: string): Promise<ProviderProfile | null> {
  const path = 'providers';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(1));
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as ProviderProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertProviderProfile(
  draft: Omit<
    ProviderProfile,
    'providerId' | 'ownerUid' | 'ratingAverage' | 'reviewCount' | 'featured' | 'createdAt' | 'updatedAt'
  > & { providerId?: string; requestVerification?: boolean }
): Promise<ProviderProfile> {
  const { uid } = assertVerifiedAuth();
  const validDraft = assertValid(providerProfileSchema, {
    ...draft,
    country: draft.country || 'South Africa',
    yearsExperience: Number(draft.yearsExperience || 0),
    availabilitySlots: draft.availabilitySlots?.length
      ? draft.availabilitySlots
      : ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'],
  });
  const providerId = draft.providerId || `prov-${uid.slice(0, 12)}`;
  const path = `providers/${providerId}`;

  try {
    const ref = doc(db, 'providers', providerId);
    const existingSnap = await getDoc(ref);
    const slugBase = slugify(validDraft.displayName) || providerId;

    if (!existingSnap.exists()) {
      const payload: ProviderProfile = {
        providerId,
        ownerUid: uid,
        providerType: validDraft.providerType,
        displayName: validDraft.displayName,
        slug: `${slugBase}-${uid.slice(0, 4).toLowerCase()}`,
        headline: validDraft.headline,
        description: validDraft.description,
        logoURL: (draft.logoURL || '').slice(0, 500),
        coverURL: (draft.coverURL || '').slice(0, 500),
        primaryCategory: validDraft.primaryCategory,
        categories: validDraft.categories,
        subcategories: validDraft.subcategories,
        country: validDraft.country,
        province: validDraft.province,
        city: validDraft.city,
        suburb: validDraft.suburb,
        postalCode: validDraft.postalCode,
        serviceAreas: validDraft.serviceAreas,
        serviceDeliveryTypes: validDraft.serviceDeliveryTypes,
        operatingHours: validDraft.operatingHours,
        yearsExperience: validDraft.yearsExperience,
        languages: validDraft.languages,
        whatsappNumber: validDraft.whatsappNumber,
        businessEmail: validDraft.businessEmail,
        website: validDraft.website,
        portfolioURLs: (draft.portfolioURLs || []).slice(0, 10),
        verificationStatus: draft.requestVerification ? 'pending_review' : 'not_submitted',
        credentialNote: validDraft.credentialNote,
        profileStatus: draft.profileStatus === 'draft' ? 'draft' : 'published',
        featured: false,
        ratingAverage: 0,
        reviewCount: 0,
        availabilitySlots: validDraft.availabilitySlots,
        weekendAvailable: Boolean(validDraft.weekendAvailable),
        emergencyAvailable: Boolean(validDraft.emergencyAvailable),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);

      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists() && userSnap.data().role === 'seeker') {
        await updateDoc(userRef, { role: 'provider', updatedAt: serverTimestamp() });
      }
      return payload;
    }

    const curr = existingSnap.data() as ProviderProfile;
    const nextVerification =
      draft.requestVerification &&
      (curr.verificationStatus === 'not_submitted' || curr.verificationStatus === 'rejected')
        ? 'pending_review'
        : curr.verificationStatus;

    const nextProfileStatus: ProfileStatus =
      curr.profileStatus === 'suspended'
        ? 'suspended'
        : draft.profileStatus === 'draft'
          ? 'draft'
          : 'published';

    const updatePayload = {
      providerType: validDraft.providerType,
      displayName: validDraft.displayName,
      slug: curr.slug,
      headline: validDraft.headline,
      description: validDraft.description,
      logoURL: (draft.logoURL || '').slice(0, 500),
      coverURL: (draft.coverURL || '').slice(0, 500),
      primaryCategory: validDraft.primaryCategory,
      categories: validDraft.categories,
      subcategories: validDraft.subcategories,
      country: validDraft.country,
      province: validDraft.province,
      city: validDraft.city,
      suburb: validDraft.suburb,
      postalCode: validDraft.postalCode,
      serviceAreas: validDraft.serviceAreas,
      serviceDeliveryTypes: validDraft.serviceDeliveryTypes,
      operatingHours: validDraft.operatingHours,
      yearsExperience: validDraft.yearsExperience,
      languages: validDraft.languages,
      whatsappNumber: validDraft.whatsappNumber,
      businessEmail: validDraft.businessEmail,
      website: validDraft.website,
      portfolioURLs: (draft.portfolioURLs || []).slice(0, 10),
      verificationStatus: nextVerification,
      credentialNote: validDraft.credentialNote,
      profileStatus: nextProfileStatus,
      availabilitySlots: validDraft.availabilitySlots,
      weekendAvailable: Boolean(validDraft.weekendAvailable),
      emergencyAvailable: Boolean(validDraft.emergencyAvailable),
      updatedAt: serverTimestamp(),
    };

    await updateDoc(ref, updatePayload);
    return { ...curr, ...updatePayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateProviderPortfolio(
  providerId: string,
  portfolioURLs: string[]
): Promise<string[]> {
  assertVerifiedAuth();
  const cleaned = portfolioURLs
    .map((u) => u.trim())
    .filter((u) => u.length > 0 && u.length <= 500)
    .slice(0, 10);
  const path = `providers/${providerId}`;
  try {
    await updateDoc(doc(db, 'providers', providerId), {
      portfolioURLs: cleaned,
      updatedAt: serverTimestamp(),
    });
    return cleaned;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProviderProfileStatus(
  providerId: string,
  profileStatus: 'draft' | 'published'
): Promise<void> {
  assertVerifiedAuth();
  const path = `providers/${providerId}`;
  try {
    await updateDoc(doc(db, 'providers', providerId), {
      profileStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublishedServices(maxCount = 80): Promise<ServiceListing[]> {
  const path = 'services';
  try {
    const q = query(collection(db, path), where('status', '==', 'published'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ServiceListing);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchServicesByProvider(
  providerId: string,
  includePaused = false
): Promise<ServiceListing[]> {
  const path = 'services';
  try {
    const q = includePaused
      ? query(collection(db, path), where('providerId', '==', providerId), limit(40))
      : query(
          collection(db, path),
          where('providerId', '==', providerId),
          where('status', '==', 'published'),
          limit(40)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ServiceListing);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveServiceListing(
  listing: Omit<ServiceListing, 'serviceId' | 'ownerUid' | 'slug' | 'createdAt' | 'updatedAt'> & {
    serviceId?: string;
  }
): Promise<ServiceListing> {
  const { uid } = assertVerifiedAuth();
  const valid = assertValid(serviceListingSchema, listing);
  const serviceId = listing.serviceId || makeId('svc');
  const path = `services/${serviceId}`;

  try {
    const ref = doc(db, 'services', serviceId);
    const snap = await getDoc(ref);
    const slug = slugify(valid.title) || serviceId;

    if (!snap.exists()) {
      const payload: ServiceListing = {
        serviceId,
        providerId: listing.providerId,
        ownerUid: uid,
        title: valid.title,
        slug,
        description: valid.description,
        categoryId: valid.categoryId,
        categoryName: valid.categoryName,
        subcategory: valid.subcategory,
        pricingModel: valid.pricingModel,
        price: valid.price,
        currency: valid.currency,
        duration: valid.duration,
        deliveryTypes: valid.deliveryTypes,
        images: valid.images,
        status: valid.status === 'paused' ? 'paused' : 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return payload;
    }

    const curr = snap.data() as ServiceListing;
    const updates = {
      title: valid.title,
      slug,
      description: valid.description,
      categoryId: valid.categoryId,
      categoryName: valid.categoryName,
      subcategory: valid.subcategory,
      pricingModel: valid.pricingModel,
      price: valid.price,
      currency: valid.currency,
      duration: valid.duration,
      deliveryTypes: valid.deliveryTypes,
      images: valid.images,
      status: curr.status === 'suspended' ? 'suspended' : valid.status,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(ref, updates);
    return { ...curr, ...updates };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteServiceListing(serviceId: string): Promise<void> {
  assertVerifiedAuth();
  const path = `services/${serviceId}`;
  try {
    await deleteDoc(doc(db, 'services', serviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Enquiries, Quotations, Bookings
// ---------------------------------------------------------------------------
async function pushNotification(params: {
  recipientUid: string;
  actorUid: string;
  type: AppNotification['type'];
  title: string;
  message: string;
  relatedId: string;
}): Promise<void> {
  if (!params.recipientUid || params.recipientUid.startsWith('demo-')) return;
  const notificationId = makeId('notif');
  const path = `notifications/${notificationId}`;
  try {
    await setDoc(doc(db, 'notifications', notificationId), {
      notificationId,
      recipientUid: params.recipientUid,
      actorUid: params.actorUid,
      type: params.type,
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 400),
      relatedId: params.relatedId.slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createEnquiry(input: {
  provider: ProviderProfile;
  serviceId?: string;
  serviceTitle?: string;
  subject: string;
  description: string;
  requestedLocation?: string;
  preferredDate?: string;
  contactPreference: Enquiry['contactPreference'];
  attachmentURL?: string;
}): Promise<Enquiry> {
  const { uid, displayName } = assertVerifiedAuth();
  const valid = assertValid(enquirySchema, {
    providerId: input.provider.providerId,
    subject: input.subject,
    description: input.description,
    requestedLocation: input.requestedLocation || '',
    preferredDate: input.preferredDate || '',
    contactPreference: input.contactPreference,
    attachmentURL: input.attachmentURL || '',
  });
  const enquiryId = makeId('enq');
  const path = `enquiries/${enquiryId}`;

  try {
    const payload: Enquiry = {
      enquiryId,
      customerUid: uid,
      customerName: displayName.slice(0, 120),
      providerId: input.provider.providerId,
      providerOwnerUid: input.provider.ownerUid,
      providerName: input.provider.displayName.slice(0, 120),
      serviceId: (input.serviceId || '').slice(0, 128),
      serviceTitle: (input.serviceTitle || '').slice(0, 140),
      subject: valid.subject,
      description: valid.description,
      requestedLocation: valid.requestedLocation,
      preferredDate: valid.preferredDate,
      contactPreference: valid.contactPreference,
      attachmentURL: valid.attachmentURL,
      status: 'new',
      providerReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'enquiries', enquiryId), payload);
    await pushNotification({
      recipientUid: input.provider.ownerUid,
      actorUid: uid,
      type: 'enquiry',
      title: 'New Service Enquiry',
      message: `${displayName} enquired about "${payload.subject}"`,
      relatedId: enquiryId,
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEnquiryByProvider(
  enquiry: Enquiry,
  status: EnquiryStatus,
  providerReply: string
): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const path = `enquiries/${enquiry.enquiryId}`;
  try {
    await updateDoc(doc(db, 'enquiries', enquiry.enquiryId), {
      status,
      providerReply: providerReply.trim().slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
    await pushNotification({
      recipientUid: enquiry.customerUid,
      actorUid: uid,
      type: 'enquiry',
      title: 'Enquiry Update',
      message: `${enquiry.providerName} updated your enquiry "${enquiry.subject}" to ${status.replace('_', ' ')}.`,
      relatedId: enquiry.enquiryId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function closeEnquiryByCustomer(enquiry: Enquiry): Promise<void> {
  assertVerifiedAuth();
  const path = `enquiries/${enquiry.enquiryId}`;
  try {
    await updateDoc(doc(db, 'enquiries', enquiry.enquiryId), {
      status: 'closed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function requestQuotation(input: {
  provider: ProviderProfile;
  enquiryId?: string;
  serviceTitle: string;
  description: string;
}): Promise<Quotation> {
  const { uid, displayName } = assertVerifiedAuth();
  const valid = assertValid(quotationRequestSchema, {
    providerId: input.provider.providerId,
    serviceTitle: input.serviceTitle,
    description: input.description,
  });
  const quotationId = makeId('quote');
  const path = `quotations/${quotationId}`;

  try {
    const payload: Quotation = {
      quotationId,
      enquiryId: (input.enquiryId || '').slice(0, 128),
      providerId: input.provider.providerId,
      providerOwnerUid: input.provider.ownerUid,
      providerName: input.provider.displayName.slice(0, 120),
      customerUid: uid,
      customerName: displayName.slice(0, 120),
      serviceTitle: valid.serviceTitle,
      amount: 0,
      currency: 'ZAR',
      description: valid.description,
      includedItems: '',
      estimatedTimeline: '',
      expiryDate: '',
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'quotations', quotationId), payload);
    await pushNotification({
      recipientUid: input.provider.ownerUid,
      actorUid: uid,
      type: 'quotation',
      title: 'New Quotation Request',
      message: `${displayName} requested a quote for "${payload.serviceTitle}".`,
      relatedId: quotationId,
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondToQuotation(
  quote: Quotation,
  proposal: {
    amount: number;
    currency: string;
    description: string;
    includedItems: string;
    estimatedTimeline: string;
    expiryDate: string;
  }
): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const valid = assertValid(quotationProposalSchema, proposal);
  const path = `quotations/${quote.quotationId}`;
  try {
    await updateDoc(doc(db, 'quotations', quote.quotationId), {
      amount: valid.amount,
      currency: valid.currency,
      description: valid.description,
      includedItems: valid.includedItems,
      estimatedTimeline: valid.estimatedTimeline,
      expiryDate: valid.expiryDate,
      status: 'responded',
      updatedAt: serverTimestamp(),
    });
    await pushNotification({
      recipientUid: quote.customerUid,
      actorUid: uid,
      type: 'quotation',
      title: 'Quotation Received',
      message: `${quote.providerName} sent a quote of ${valid.currency} ${valid.amount} for "${quote.serviceTitle}".`,
      relatedId: quote.quotationId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendDirectQuotation(input: {
  provider: ProviderProfile;
  enquiryId?: string;
  customerUid: string;
  customerName: string;
  serviceTitle: string;
  amount: number;
  currency: string;
  description: string;
  includedItems: string;
  estimatedTimeline: string;
  expiryDate: string;
}): Promise<Quotation> {
  const { uid } = assertVerifiedAuth();
  const valid = assertValid(quotationProposalSchema, {
    amount: input.amount,
    currency: input.currency,
    description: input.description,
    includedItems: input.includedItems,
    estimatedTimeline: input.estimatedTimeline,
    expiryDate: input.expiryDate,
  });
  const quotationId = makeId('quote');
  const path = `quotations/${quotationId}`;
  const cleanTitle = input.serviceTitle.trim().slice(0, 140) || 'Custom Service Quote';

  try {
    const payload: Quotation = {
      quotationId,
      enquiryId: (input.enquiryId || '').slice(0, 128),
      providerId: input.provider.providerId,
      providerOwnerUid: uid,
      providerName: input.provider.displayName.slice(0, 120),
      customerUid: input.customerUid,
      customerName: input.customerName.slice(0, 120),
      serviceTitle: cleanTitle,
      amount: valid.amount,
      currency: valid.currency,
      description: valid.description,
      includedItems: valid.includedItems,
      estimatedTimeline: valid.estimatedTimeline,
      expiryDate: valid.expiryDate,
      status: 'responded',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'quotations', quotationId), payload);
    await pushNotification({
      recipientUid: input.customerUid,
      actorUid: uid,
      type: 'quotation',
      title: 'New Formal Quotation',
      message: `${input.provider.displayName} sent a formal quote of ${valid.currency} ${valid.amount} for "${cleanTitle}".`,
      relatedId: quotationId,
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuotationStatusByProvider(
  quote: Quotation,
  status: Extract<QuotationStatus, 'declined' | 'expired'>
): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const path = `quotations/${quote.quotationId}`;
  try {
    await updateDoc(doc(db, 'quotations', quote.quotationId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await pushNotification({
      recipientUid: quote.customerUid,
      actorUid: uid,
      type: 'quotation',
      title: `Quotation ${status === 'expired' ? 'Expired' : 'Closed'}`,
      message: `${quote.providerName} marked the quotation for "${quote.serviceTitle}" as ${status}.`,
      relatedId: quote.quotationId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateQuotationStatusByCustomer(
  quote: Quotation,
  status: Extract<QuotationStatus, 'viewed' | 'accepted' | 'declined' | 'cancelled'>
): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const path = `quotations/${quote.quotationId}`;
  try {
    await updateDoc(doc(db, 'quotations', quote.quotationId), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (status === 'accepted' || status === 'declined') {
      await pushNotification({
        recipientUid: quote.providerOwnerUid,
        actorUid: uid,
        type: 'quotation',
        title: `Quotation ${status === 'accepted' ? 'Accepted' : 'Declined'}`,
        message: `${quote.customerName} ${status} your quotation for "${quote.serviceTitle}".`,
        relatedId: quote.quotationId,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchBookedSlotsForProviderDate(
  providerId: string,
  dateStr: string
): Promise<string[]> {
  const path = `providers/${providerId}/bookedSlots`;
  try {
    const q = query(
      collection(db, 'providers', providerId, 'bookedSlots'),
      where('slotKey', '>=', `${dateStr}_00-00`),
      where('slotKey', '<=', `${dateStr}_23-59`),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const key = String((d.data() as { slotKey: string }).slotKey);
      return key.split('_')[1]?.replace('-', ':') || '';
    });
  } catch {
    return [];
  }
}

export async function createBookingRequest(input: {
  provider: ProviderProfile;
  serviceId?: string;
  serviceTitle: string;
  dateStr: string;
  timeSlot: string;
  location?: string;
  notes?: string;
}): Promise<Booking> {
  const { uid, displayName } = assertVerifiedAuth();
  const valid = assertValid(bookingRequestSchema, {
    providerId: input.provider.providerId,
    serviceTitle: input.serviceTitle,
    dateStr: input.dateStr,
    timeSlot: input.timeSlot,
    location: input.location || '',
    notes: input.notes || '',
  });
  const bookingId = makeId('book');
  const path = `bookings/${bookingId}`;

  try {
    const payload: Booking = {
      bookingId,
      customerUid: uid,
      customerName: displayName.slice(0, 120),
      providerId: valid.providerId,
      providerOwnerUid: input.provider.ownerUid,
      providerName: input.provider.displayName.slice(0, 120),
      serviceId: (input.serviceId || '').slice(0, 128),
      serviceTitle: valid.serviceTitle,
      dateStr: valid.dateStr,
      timeSlot: valid.timeSlot,
      timezone: 'Africa/Johannesburg',
      location: valid.location,
      notes: valid.notes,
      status: 'requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'bookings', bookingId), payload);
    await pushNotification({
      recipientUid: input.provider.ownerUid,
      actorUid: uid,
      type: 'booking',
      title: 'New Booking Request',
      message: `${displayName} requested ${input.dateStr} at ${input.timeSlot} (${payload.serviceTitle}).`,
      relatedId: bookingId,
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBookingStatus(
  booking: Booking,
  nextStatus: BookingStatus,
  reschedule?: { dateStr: string; timeSlot: string }
): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const path = `bookings/${booking.bookingId}`;

  try {
    const targetDate = reschedule?.dateStr || booking.dateStr;
    const targetTime = reschedule?.timeSlot || booking.timeSlot;
    const slotKey = `${targetDate}_${targetTime.replace(':', '-')}`;
    const oldSlotKey = `${booking.dateStr}_${booking.timeSlot.replace(':', '-')}`;
    const bookingRef = doc(db, 'bookings', booking.bookingId);
    const slotRef = doc(db, 'providers', booking.providerId, 'bookedSlots', slotKey);
    const oldSlotRef = doc(db, 'providers', booking.providerId, 'bookedSlots', oldSlotKey);

    if (nextStatus === 'confirmed' || nextStatus === 'rescheduled') {
      await runTransaction(db, async (tx) => {
        const slotSnap = await tx.get(slotRef);
        const oldSlotSnap =
          oldSlotKey !== slotKey ? await tx.get(oldSlotRef) : null;

        if (slotSnap.exists() && slotSnap.data().bookingId !== booking.bookingId) {
          throw new Error(
            `Time slot ${targetDate} ${targetTime} is already confirmed for another customer.`
          );
        }

        if (oldSlotSnap && oldSlotSnap.exists() && oldSlotSnap.data().bookingId === booking.bookingId) {
          tx.delete(oldSlotRef);
        }

        tx.set(slotRef, {
          slotKey,
          bookingId: booking.bookingId,
          providerId: booking.providerId,
          createdAt: serverTimestamp(),
        });
        tx.update(bookingRef, {
          dateStr: targetDate,
          timeSlot: targetTime,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      });
    } else if (
      nextStatus === 'cancelled' &&
      (booking.status === 'confirmed' || booking.status === 'rescheduled')
    ) {
      await runTransaction(db, async (tx) => {
        const oldSlotSnap = await tx.get(oldSlotRef);
        tx.update(bookingRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        if (oldSlotSnap.exists() && oldSlotSnap.data().bookingId === booking.bookingId) {
          tx.delete(oldSlotRef);
        }
      });
    } else {
      await updateDoc(bookingRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }

    const recipientUid =
      uid === booking.providerOwnerUid ? booking.customerUid : booking.providerOwnerUid;
    await pushNotification({
      recipientUid,
      actorUid: uid,
      type: 'booking',
      title: `Booking ${nextStatus.replace('_', ' ')}`,
      message: `Booking for "${booking.serviceTitle}" (${targetDate} ${targetTime}) is now ${nextStatus.replace('_', ' ')}.`,
      relatedId: booking.bookingId,
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already confirmed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Conversations & Messages
// ---------------------------------------------------------------------------
export async function getOrCreateConversation(provider: ProviderProfile): Promise<Conversation> {
  const { uid, displayName } = assertVerifiedAuth();
  const conversationId = `conv_${uid}_${provider.providerId}`;
  const path = `conversations/${conversationId}`;
  try {
    const ref = doc(db, 'conversations', conversationId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as Conversation;
    }
    const conv: Conversation = {
      conversationId,
      customerUid: uid,
      customerName: displayName.slice(0, 120),
      providerId: provider.providerId,
      providerOwnerUid: provider.ownerUid,
      providerName: provider.displayName.slice(0, 120),
      lastMessage: 'Conversation started',
      lastMessageAt: serverTimestamp(),
      unreadByCustomer: 0,
      unreadByProvider: 0,
      blockedByUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, conv);
    return conv;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendChatMessage(
  conversation: Conversation,
  text: string,
  attachmentURL?: string
): Promise<void> {
  const { uid, displayName } = assertVerifiedAuth();
  const messageId = makeId('msg');
  const trimmed = text.trim().slice(0, 2000);
  const cleanAttachment = (attachmentURL || '').trim().slice(0, 500);
  if (!trimmed && !cleanAttachment) return;
  const effectiveText = trimmed || 'Image attachment';

  const path = `conversations/${conversation.conversationId}/messages/${messageId}`;
  try {
    const batch = writeBatch(db);
    const msgRef = doc(db, 'conversations', conversation.conversationId, 'messages', messageId);
    const convRef = doc(db, 'conversations', conversation.conversationId);

    batch.set(msgRef, {
      messageId,
      conversationId: conversation.conversationId,
      senderUid: uid,
      text: effectiveText,
      ...(cleanAttachment ? { attachmentURL: cleanAttachment } : {}),
      read: false,
      createdAt: serverTimestamp(),
    });

    const senderIsCustomer = uid === conversation.customerUid;
    batch.update(convRef, {
      lastMessage: effectiveText.slice(0, 400),
      lastMessageAt: serverTimestamp(),
      unreadByCustomer: senderIsCustomer ? 0 : (conversation.unreadByCustomer || 0) + 1,
      unreadByProvider: senderIsCustomer ? (conversation.unreadByProvider || 0) + 1 : 0,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    const recipientUid = senderIsCustomer
      ? conversation.providerOwnerUid
      : conversation.customerUid;
    await pushNotification({
      recipientUid,
      actorUid: uid,
      type: 'message',
      title: `New message from ${displayName}`,
      message: effectiveText.slice(0, 160),
      relatedId: conversation.conversationId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markConversationRead(
  conversation: Conversation,
  role: 'customer' | 'provider'
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const unreadCount =
    role === 'customer' ? conversation.unreadByCustomer : conversation.unreadByProvider;
  if (!unreadCount) return;

  const path = `conversations/${conversation.conversationId}`;
  try {
    await updateDoc(doc(db, 'conversations', conversation.conversationId), {
      ...(role === 'customer' ? { unreadByCustomer: 0 } : { unreadByProvider: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking read receipt sync
  }
}

export async function toggleBlockConversation(
  conversation: Conversation,
  block: boolean
): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const path = `conversations/${conversation.conversationId}`;
  try {
    await updateDoc(doc(db, 'conversations', conversation.conversationId), {
      blockedByUid: block ? uid : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Reviews, Favourites, Reports, Analytics
// ---------------------------------------------------------------------------
export async function fetchReviewsForProvider(providerId: string): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, path),
      where('providerId', '==', providerId),
      where('status', '==', 'published'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Review);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitBookingReview(input: {
  booking: Booking;
  rating: number;
  comment: string;
}): Promise<Review> {
  const { uid, displayName } = assertVerifiedAuth();
  const valid = assertValid(reviewSchema, {
    rating: Math.round(input.rating),
    comment: input.comment,
  });
  const reviewId = input.booking.bookingId; // 1 review per booking
  const path = `reviews/${reviewId}`;

  try {
    const review: Review = {
      reviewId,
      providerId: input.booking.providerId,
      providerOwnerUid: input.booking.providerOwnerUid,
      customerUid: uid,
      customerName: displayName.slice(0, 120),
      bookingId: input.booking.bookingId,
      rating: valid.rating,
      comment: valid.comment,
      providerResponse: '',
      status: 'published',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'reviews', reviewId), review);
    await pushNotification({
      recipientUid: input.booking.providerOwnerUid,
      actorUid: uid,
      type: 'review',
      title: 'New Customer Review',
      message: `${displayName} left a ${review.rating}-star review.`,
      relatedId: reviewId,
    });
    return review;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function replyToReview(review: Review, responseText: string): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const path = `reviews/${review.reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', review.reviewId), {
      providerResponse: responseText.trim().slice(0, 1200),
      updatedAt: serverTimestamp(),
    });
    await pushNotification({
      recipientUid: review.customerUid,
      actorUid: uid,
      type: 'review',
      title: 'Provider Replied to Review',
      message: `The provider responded to your review.`,
      relatedId: review.reviewId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleFavouriteProvider(
  provider: ProviderProfile,
  currentlySaved: boolean
): Promise<boolean> {
  const { uid } = assertVerifiedAuth();
  const favouriteId = `${uid}_${provider.providerId}`;
  const path = `favourites/${favouriteId}`;
  try {
    const ref = doc(db, 'favourites', favouriteId);
    if (currentlySaved) {
      await deleteDoc(ref);
      return false;
    }
    const fav: Favourite = {
      favouriteId,
      customerUid: uid,
      providerId: provider.providerId,
      providerName: provider.displayName.slice(0, 120),
      primaryCategory: provider.primaryCategory.slice(0, 80),
      city: provider.city.slice(0, 80),
      createdAt: serverTimestamp(),
    };
    await setDoc(ref, fav);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitReport(input: {
  targetType: ReportItem['targetType'];
  targetId: string;
  reason: string;
  description: string;
}): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const valid = assertValid(reportSchema, input);
  const reportId = makeId('rep');
  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reportId,
      reporterUid: uid,
      targetType: valid.targetType,
      targetId: valid.targetId,
      reason: valid.reason,
      description: valid.description,
      status: 'open',
      resolutionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordAnalyticsEvent(
  provider: ProviderProfile,
  eventType: AnalyticsEvent['eventType']
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || provider.isDemo) return;
  const eventId = makeId('evt');
  try {
    await setDoc(doc(db, 'analyticsEvents', eventId), {
      eventId,
      providerId: provider.providerId,
      providerOwnerUid: provider.ownerUid,
      eventType,
      actorUid: user.uid,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Telemetry should never interrupt user navigation
  }
}

// ---------------------------------------------------------------------------
// Dashboard Queries (Scoped & Bounded)
// ---------------------------------------------------------------------------
export async function fetchUserFavourites(uid: string): Promise<Favourite[]> {
  const path = 'favourites';
  try {
    const q = query(collection(db, path), where('customerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Favourite);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserNotifications(uid: string): Promise<AppNotification[]> {
  const path = 'notifications';
  try {
    try {
      const q = query(
        collection(db, path),
        where('recipientUid', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(40)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as AppNotification);
    } catch {
      const q = query(collection(db, path), where('recipientUid', '==', uid), limit(40));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as AppNotification)
        .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  assertVerifiedAuth();
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(notificationIds: string[]): Promise<void> {
  assertVerifiedAuth();
  const uniqueIds = Array.from(new Set(notificationIds.filter(Boolean))).slice(0, 500);
  if (uniqueIds.length === 0) return;
  const path = 'notifications';
  try {
    const batch = writeBatch(db);
    for (const id of uniqueIds) {
      batch.update(doc(db, 'notifications', id), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchEnquiriesForRole(
  uid: string,
  role: 'customer' | 'provider'
): Promise<Enquiry[]> {
  const path = 'enquiries';
  const field = role === 'customer' ? 'customerUid' : 'providerOwnerUid';
  try {
    try {
      const q = query(
        collection(db, path),
        where(field, '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Enquiry);
    } catch {
      const q = query(collection(db, path), where(field, '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as Enquiry)
        .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchQuotationsForRole(
  uid: string,
  role: 'customer' | 'provider'
): Promise<Quotation[]> {
  const path = 'quotations';
  const field = role === 'customer' ? 'customerUid' : 'providerOwnerUid';
  try {
    try {
      const q = query(
        collection(db, path),
        where(field, '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Quotation);
    } catch {
      const q = query(collection(db, path), where(field, '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as Quotation)
        .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchBookingsForRole(
  uid: string,
  role: 'customer' | 'provider'
): Promise<Booking[]> {
  const path = 'bookings';
  const field = role === 'customer' ? 'customerUid' : 'providerOwnerUid';
  try {
    try {
      const q = query(
        collection(db, path),
        where(field, '==', uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Booking);
    } catch {
      const q = query(collection(db, path), where(field, '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as Booking)
        .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchConversationsForRole(
  uid: string,
  role: 'customer' | 'provider'
): Promise<Conversation[]> {
  const path = 'conversations';
  const field = role === 'customer' ? 'customerUid' : 'providerOwnerUid';
  try {
    try {
      const q = query(
        collection(db, path),
        where(field, '==', uid),
        orderBy('lastMessageAt', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Conversation);
    } catch {
      const q = query(collection(db, path), where(field, '==', uid), limit(30));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as Conversation)
        .sort((a, b) => toMs(b.lastMessageAt) - toMs(a.lastMessageAt));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMessagesForConversation(
  conversationId: string,
  pageLimit = 50
): Promise<ChatMessage[]> {
  const path = `conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'conversations', conversationId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(pageLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatMessage);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCustomerReviews(uid: string): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), where('customerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Review);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProviderAnalytics(uid: string): Promise<AnalyticsEvent[]> {
  const path = 'analyticsEvents';
  try {
    const q = query(collection(db, path), where('providerOwnerUid', '==', uid), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AnalyticsEvent)
      .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDemoSubscription(
  providerId: string,
  plan: SubscriptionRecord['plan']
): Promise<SubscriptionRecord> {
  const { uid } = assertVerifiedAuth();
  const subscriptionId = `sub_${providerId}`;
  const path = `subscriptions/${subscriptionId}`;
  try {
    const ref = doc(db, 'subscriptions', subscriptionId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as SubscriptionRecord;
      await updateDoc(ref, {
        plan,
        status: 'demo_preview',
        updatedAt: serverTimestamp(),
      });
      return { ...existing, plan, status: 'demo_preview' };
    }
    const record: SubscriptionRecord = {
      subscriptionId,
      providerId,
      ownerUid: uid,
      plan,
      status: 'demo_preview',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, record);
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Verification Credential Submissions (Private Owner + Admin)
// ---------------------------------------------------------------------------
export async function submitVerificationDossier(input: {
  providerId: string;
  providerName: string;
  credentialNote: string;
  documentURLs: string[];
}): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const path = `verificationSubmissions/${input.providerId}`;
  try {
    const ref = doc(db, 'verificationSubmissions', input.providerId);
    const existing = await getDoc(ref);
    const payload: VerificationSubmission = {
      providerId: input.providerId,
      ownerUid: uid,
      providerName: input.providerName.trim().slice(0, 120),
      credentialNote: input.credentialNote.trim().slice(0, 500),
      documentURLs: input.documentURLs.slice(0, 10),
      status: 'pending_review',
      submittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, {
        providerName: payload.providerName,
        credentialNote: payload.credentialNote,
        documentURLs: payload.documentURLs,
        status: 'pending_review',
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchVerificationDossier(
  providerId: string
): Promise<VerificationSubmission | null> {
  const path = `verificationSubmissions/${providerId}`;
  try {
    const snap = await getDoc(doc(db, 'verificationSubmissions', providerId));
    return snap.exists() ? (snap.data() as VerificationSubmission) : null;
  } catch {
    return null;
  }
}

export async function fetchAllVerificationDossiers(): Promise<VerificationSubmission[]> {
  const path = 'verificationSubmissions';
  try {
    const q = query(collection(db, path), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as VerificationSubmission);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Operations
// ---------------------------------------------------------------------------
export async function fetchAdminUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserStatus(
  targetUid: string,
  accountStatus: UserProfile['accountStatus']
): Promise<void> {
  assertVerifiedAuth();
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateProviderModeration(
  provider: ProviderProfile,
  updates: Partial<Pick<ProviderProfile, 'verificationStatus' | 'profileStatus' | 'featured'>>,
  reviewNote?: string
): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const path = `providers/${provider.providerId}`;
  try {
    await updateDoc(doc(db, 'providers', provider.providerId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    if (updates.verificationStatus) {
      try {
        const subRef = doc(db, 'verificationSubmissions', provider.providerId);
        const subSnap = await getDoc(subRef);
        if (subSnap.exists()) {
          const dossierStatus =
            updates.verificationStatus === 'verified' ? 'verified' : 'rejected';
          await updateDoc(subRef, {
            status: dossierStatus,
            ...(reviewNote ? { reviewNote: reviewNote.trim().slice(0, 500) } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Optional dossier may not exist for providers without uploaded docs
      }
      await pushNotification({
        recipientUid: provider.ownerUid,
        actorUid: uid,
        type: 'verification',
        title: 'Verification Application Reviewed',
        message: `Your verification status is now "${updates.verificationStatus.replace('_', ' ')}".`,
        relatedId: provider.providerId,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllServicesForAdmin(maxCount = 100): Promise<ServiceListing[]> {
  const path = 'services';
  try {
    const q = query(collection(db, path), orderBy(documentId()), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ServiceListing);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateServiceStatus(
  serviceId: string,
  status: ServiceStatus
): Promise<void> {
  assertVerifiedAuth();
  const path = `services/${serviceId}`;
  try {
    await updateDoc(doc(db, 'services', serviceId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllSubscriptionsForAdmin(): Promise<SubscriptionRecord[]> {
  const path = 'subscriptions';
  try {
    const q = query(collection(db, path), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SubscriptionRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdmins(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function grantAdminAccess(targetUid: string, email: string): Promise<void> {
  const { uid } = assertVerifiedAuth();
  const cleanUid = targetUid.trim();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanUid || !cleanEmail) {
    throw new Error('Both user UID and email are required.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: cleanEmail.slice(0, 180),
      grantedByUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeAdminAccess(targetUid: string): Promise<void> {
  assertVerifiedAuth();
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminReports(): Promise<ReportItem[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, path), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ReportItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminResolveReport(
  reportId: string,
  status: ReportStatus,
  resolutionNote: string
): Promise<void> {
  assertVerifiedAuth();
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      resolutionNote: resolutionNote.trim().slice(0, 800),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchAllReviews(): Promise<Review[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Review);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateReviewStatus(
  reviewId: string,
  status: Review['status']
): Promise<void> {
  assertVerifiedAuth();
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchOverviewStats(): Promise<{
  users: number;
  providers: number;
  services: number;
  enquiries: number;
  bookings: number;
  openReports: number;
}> {
  const [usersSnap, provSnap, svcSnap, enqSnap, bookSnap, repSnap] = await Promise.all([
    getDocs(query(collection(db, 'users'), limit(100))),
    getDocs(query(collection(db, 'providers'), limit(100))),
    getDocs(query(collection(db, 'services'), limit(100))),
    getDocs(query(collection(db, 'enquiries'), limit(100))),
    getDocs(query(collection(db, 'bookings'), limit(100))),
    getDocs(query(collection(db, 'reports'), where('status', '==', 'open'), limit(100))),
  ]);
  return {
    users: usersSnap.size,
    providers: provSnap.size,
    services: svcSnap.size,
    enquiries: enqSnap.size,
    bookings: bookSnap.size,
    openReports: repSnap.size,
  };
}

export async function seedDemoCatalogToFirestore(): Promise<{
  providers: number;
  services: number;
}> {
  assertVerifiedAuth();
  const path = 'providers';
  try {
    const [existingCatsSnap, existingProvsSnap, existingSvcsSnap, settingsSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'categories'), limit(50))),
        getDocs(query(collection(db, 'providers'), where('isDemo', '==', true), limit(100))),
        getDocs(query(collection(db, 'services'), where('isDemo', '==', true), limit(160))),
        getDoc(doc(db, 'platformSettings', 'config')),
      ]);

    const catCreatedMap = new Map(
      existingCatsSnap.docs.map((d) => [d.id, d.data().createdAt])
    );
    const provCreatedMap = new Map(
      existingProvsSnap.docs.map((d) => [d.id, d.data().createdAt])
    );
    const svcCreatedMap = new Map(
      existingSvcsSnap.docs.map((d) => [d.id, d.data().createdAt])
    );

    const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

    for (const cat of CATEGORY_SEED_CATALOG) {
      const existingCreated = catCreatedMap.get(cat.categoryId);
      ops.push({
        ref: doc(db, 'categories', cat.categoryId),
        data: {
          ...cat,
          createdAt: existingCreated || serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const prov of DEMO_PROVIDERS) {
      const existingCreated = provCreatedMap.get(prov.providerId);
      ops.push({
        ref: doc(db, 'providers', prov.providerId),
        data: {
          ...prov,
          logoURL: (prov.logoURL || '').slice(0, 500),
          coverURL: (prov.coverURL || '').slice(0, 500),
          portfolioURLs: (prov.portfolioURLs || []).slice(0, 10),
          isDemo: true,
          createdAt: existingCreated || serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const svc of DEMO_SERVICES) {
      const existingCreated = svcCreatedMap.get(svc.serviceId);
      ops.push({
        ref: doc(db, 'services', svc.serviceId),
        data: {
          ...svc,
          images: (svc.images || []).slice(0, 6),
          isDemo: true,
          createdAt: existingCreated || serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }

    const currentSettings = settingsSnap.exists()
      ? (settingsSnap.data() as PlatformSettings)
      : {
          platformName: 'TAG ME',
          tagline: 'Find services. Connect. Get things done.',
          supportEmail: 'support@tagmarketplace.co.za',
          defaultCurrency: 'ZAR',
          supportedCountries: ['South Africa'],
        };

    ops.push({
      ref: doc(db, 'platformSettings', 'config'),
      data: {
        platformName: currentSettings.platformName || 'TAG ME',
        tagline: currentSettings.tagline || 'Find services. Connect. Get things done.',
        supportEmail: currentSettings.supportEmail || 'support@tagmarketplace.co.za',
        defaultCurrency: currentSettings.defaultCurrency || 'ZAR',
        supportedCountries:
          currentSettings.supportedCountries?.length
            ? currentSettings.supportedCountries.slice(0, 30)
            : ['South Africa'],
        demoListingsEnabled: true,
        updatedAt: serverTimestamp(),
      },
    });

    const CHUNK = 400;
    for (let i = 0; i < ops.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK)) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }

    return {
      providers: DEMO_PROVIDERS.length,
      services: DEMO_SERVICES.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeDemoCatalogFromFirestore(): Promise<{
  removedProviders: number;
  removedServices: number;
}> {
  assertVerifiedAuth();
  const path = 'providers';
  try {
    const [demoProvsSnap, demoSvcsSnap, settingsSnap] = await Promise.all([
      getDocs(query(collection(db, 'providers'), where('isDemo', '==', true), limit(100))),
      getDocs(query(collection(db, 'services'), where('isDemo', '==', true), limit(160))),
      getDoc(doc(db, 'platformSettings', 'config')),
    ]);

    const deleteRefs = [
      ...demoProvsSnap.docs.map((d) => d.ref),
      ...demoSvcsSnap.docs.map((d) => d.ref),
    ];

    const CHUNK = 400;
    for (let i = 0; i < deleteRefs.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const ref of deleteRefs.slice(i, i + CHUNK)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    const currentSettings = settingsSnap.exists()
      ? (settingsSnap.data() as PlatformSettings)
      : {
          platformName: 'TAG ME',
          tagline: 'Find services. Connect. Get things done.',
          supportEmail: 'support@tagmarketplace.co.za',
          defaultCurrency: 'ZAR',
          supportedCountries: ['South Africa'],
        };

    await setDoc(doc(db, 'platformSettings', 'config'), {
      platformName: currentSettings.platformName || 'TAG ME',
      tagline: currentSettings.tagline || 'Find services. Connect. Get things done.',
      supportEmail: currentSettings.supportEmail || 'support@tagmarketplace.co.za',
      defaultCurrency: currentSettings.defaultCurrency || 'ZAR',
      supportedCountries:
        currentSettings.supportedCountries?.length
          ? currentSettings.supportedCountries.slice(0, 30)
          : ['South Africa'],
      demoListingsEnabled: false,
      updatedAt: serverTimestamp(),
    });

    return {
      removedProviders: demoProvsSnap.size,
      removedServices: demoSvcsSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
