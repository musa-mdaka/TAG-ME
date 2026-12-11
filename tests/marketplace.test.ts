import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  bookingRequestSchema,
  categorySchema,
  enquirySchema,
  providerProfileSchema,
  reviewSchema,
} from '../src/schemas/marketplaceSchemas';
import {
  computeProviderAnalyticsSummary,
  extractTimestampMs,
} from '../src/services/providerAnalyticsService';
import {
  filterAndSortServiceResults,
  FirestoreClientSearchService,
  mapCoordinatesToSACity,
} from '../src/services/searchService';
import {
  AnalyticsEvent,
  Booking,
  Enquiry,
  ProviderProfile,
  Quotation,
  Review,
  SearchFilters,
  ServiceListing,
} from '../src/types/marketplace';
import {
  formatStorageError,
  isStorageNotInitializedError,
} from '../src/firebase/storage';
import { formatServicePrice, sanitizeExternalUrl } from '../src/utils/formatters';

const TEST_PROVIDERS: ProviderProfile[] = [
  {
    providerId: 'prov-jhb-1',
    ownerUid: 'owner-1',
    providerType: 'independent',
    displayName: 'Thabo Plumbing & Geysers',
    slug: 'thabo-plumbing-geysers',
    description: 'Licensed residential plumbing and emergency geyser repairs.',
    primaryCategory: 'Home and Property',
    categories: ['Home and Property'],
    subcategories: ['Plumbing', 'Solar & Backups'],
    country: 'South Africa',
    province: 'Gauteng',
    city: 'Johannesburg',
    suburb: 'Sandton',
    serviceDeliveryTypes: ['mobile'],
    verificationStatus: 'verified',
    profileStatus: 'published',
    featured: true,
    ratingAverage: 4.8,
    reviewCount: 12,
    weekendAvailable: true,
    emergencyAvailable: true,
    createdAt: 1700000000000,
  },
  {
    providerId: 'prov-cpt-1',
    ownerUid: 'owner-2',
    providerType: 'small_business',
    displayName: 'Atlantic Digital Studio',
    slug: 'atlantic-digital-studio',
    description: 'Brand identity, web design, and product UI.',
    primaryCategory: 'Business Services',
    categories: ['Business Services', 'Technology and IT'],
    subcategories: ['Graphic Design', 'Web Development'],
    country: 'South Africa',
    province: 'Western Cape',
    city: 'Cape Town',
    suburb: 'Sea Point',
    serviceDeliveryTypes: ['remote', 'physical'],
    verificationStatus: 'not_submitted',
    profileStatus: 'published',
    featured: false,
    ratingAverage: 4.2,
    reviewCount: 4,
    weekendAvailable: false,
    emergencyAvailable: false,
    createdAt: 1750000000000,
  },
];

const TEST_SERVICES: ServiceListing[] = [
  {
    serviceId: 'svc-1',
    providerId: 'prov-jhb-1',
    ownerUid: 'owner-1',
    title: 'Geyser Thermostat Replacement',
    slug: 'geyser-thermostat-replacement',
    description: 'Same-day geyser inspection and thermostat replacement.',
    categoryId: 'cat-home',
    categoryName: 'Home and Property',
    subcategory: 'Plumbing',
    pricingModel: 'fixed',
    price: 950,
    currency: 'ZAR',
    deliveryTypes: ['mobile'],
    status: 'published',
    createdAt: 1700000000000,
  },
  {
    serviceId: 'svc-2',
    providerId: 'prov-cpt-1',
    ownerUid: 'owner-2',
    title: 'Brand Identity Starter Pack',
    slug: 'brand-identity-starter-pack',
    description: 'Logo system, palette, and typography guidelines.',
    categoryId: 'cat-biz',
    categoryName: 'Business Services',
    subcategory: 'Graphic Design',
    pricingModel: 'starting_from',
    price: 3500,
    currency: 'ZAR',
    deliveryTypes: ['remote'],
    status: 'published',
    createdAt: 1750000000000,
  },
];

test('formatServicePrice formats ZAR pricing models consistently', () => {
  assert.equal(
    formatServicePrice({ pricingModel: 'fixed', price: 750, currency: 'ZAR' }),
    'ZAR 750'
  );
  assert.equal(
    formatServicePrice({ pricingModel: 'starting_from', price: 450, currency: 'ZAR' }),
    'From ZAR 450'
  );
  assert.equal(
    formatServicePrice({ pricingModel: 'hourly', price: 300, currency: 'ZAR' }),
    'ZAR 300 / hr'
  );
  assert.equal(
    formatServicePrice({ pricingModel: 'custom_quote', price: 0, currency: 'ZAR' }),
    'Custom quotation'
  );
});

test('sanitizeExternalUrl accepts http/https and rejects javascript/data URIs', () => {
  assert.equal(sanitizeExternalUrl('https://example.co.za'), 'https://example.co.za/');
  assert.equal(sanitizeExternalUrl('example.co.za'), 'https://example.co.za/');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,hi'), null);
  assert.equal(sanitizeExternalUrl('   '), null);
});

test('formatStorageError translates 404/NoSuchBucket (storage/unknown) and permission errors clearly', () => {
  const missingBucketErr = {
    code: 'storage/unknown',
    message:
      'Firebase Storage: An unknown error occurred, please check the error payload for server response. (storage/unknown)',
    customData: {
      serverResponse: '{\n  "error": {\n    "code": 404,\n    "message": "Not Found."\n  }\n}',
    },
  };
  assert.equal(isStorageNotInitializedError(missingBucketErr), true);
  assert.match(
    formatStorageError(missingBucketErr, 'example.firebasestorage.app'),
    /not enabled yet.*example\.firebasestorage\.app/
  );

  const authErr = { code: 'storage/unauthorized', message: 'Permission denied.' };
  assert.equal(isStorageNotInitializedError(authErr), false);
  assert.match(formatStorageError(authErr), /Permission denied by Firebase Storage rules/);
});

test('Zod schemas validate valid payloads and reject invalid ones', () => {
  const validBooking = bookingRequestSchema.safeParse({
    providerId: 'prov_123',
    serviceTitle: 'Emergency Geyser Repair',
    dateStr: '2026-12-20',
    timeSlot: '09:30',
    location: 'Sandton',
  });
  assert.equal(validBooking.success, true);

  const badBooking = bookingRequestSchema.safeParse({
    providerId: 'prov_123',
    serviceTitle: 'Emergency Geyser Repair',
    dateStr: '20/12/2026',
    timeSlot: '9am',
  });
  assert.equal(badBooking.success, false);

  const badReview = reviewSchema.safeParse({ rating: 6, comment: 'ok' });
  assert.equal(badReview.success, false);

  const validEnquiry = enquirySchema.safeParse({
    providerId: 'prov_123',
    subject: 'Office Wiring Quote',
    description: 'Need COC electrical inspection for 3-room studio.',
    contactPreference: 'in_app',
  });
  assert.equal(validEnquiry.success, true);

  const validProvider = providerProfileSchema.safeParse({
    displayName: 'Thabo Electrical',
    providerType: 'independent',
    description: 'Registered Johannesburg electrician offering compliance certificates.',
    primaryCategory: 'Home and Property',
    categories: ['Home and Property'],
    province: 'Gauteng',
    city: 'Johannesburg',
    serviceDeliveryTypes: ['mobile'],
  });
  assert.equal(validProvider.success, true);

  const badCat = categorySchema.safeParse({
    categoryId: 'cat-1',
    name: 'A',
    slug: 'INVALID SLUG',
    description: '',
    icon: 'Home',
    subcategories: [],
    active: true,
    displayOrder: 1,
  });
  assert.equal(badCat.success, false);
});

test('mapCoordinatesToSACity resolves closest South African urban hub', () => {
  const jhb = mapCoordinatesToSACity(-26.195, 28.034);
  assert.equal(jhb.city, 'Johannesburg');
  assert.equal(jhb.province, 'Gauteng');

  const cpt = mapCoordinatesToSACity(-33.925, 18.424);
  assert.equal(cpt.city, 'Cape Town');
  assert.equal(cpt.province, 'Western Cape');

  const dbn = mapCoordinatesToSACity(-29.858, 31.021);
  assert.equal(dbn.city, 'Durban');
  assert.equal(dbn.province, 'KwaZulu-Natal');
});

test('FirestoreClientSearchService filters by query, subcategory, city, delivery, availability, and sorts cleanly', () => {
  const engine = new FirestoreClientSearchService();
  const baseFilters: SearchFilters = {
    query: '',
    location: '',
    category: '',
    subcategory: '',
    province: '',
    city: '',
    deliveryType: '',
    providerType: '',
    verifiedOnly: false,
    weekendOnly: false,
    emergencyOnly: false,
    minRating: 0,
    maxPrice: null,
    sortBy: 'relevance',
  };

  const all = engine.search(TEST_PROVIDERS, TEST_SERVICES, baseFilters);
  assert.equal(all.length, TEST_PROVIDERS.length);

  const gauteng = engine.search(TEST_PROVIDERS, TEST_SERVICES, {
    ...baseFilters,
    province: 'Gauteng',
  });
  assert.equal(gauteng.length, 1);
  assert.equal(gauteng[0].provider.province, 'Gauteng');

  const bySubcategory = engine.search(TEST_PROVIDERS, TEST_SERVICES, {
    ...baseFilters,
    subcategory: 'Graphic Design',
  });
  assert.equal(bySubcategory.length, 1);
  assert.equal(bySubcategory[0].provider.providerId, 'prov-cpt-1');

  const byDeliveryAndEmergency = engine.search(TEST_PROVIDERS, TEST_SERVICES, {
    ...baseFilters,
    deliveryType: 'mobile',
    emergencyOnly: true,
  });
  assert.equal(byDeliveryAndEmergency.length, 1);
  assert.equal(byDeliveryAndEmergency[0].provider.providerId, 'prov-jhb-1');

  const byCity = engine.search(TEST_PROVIDERS, TEST_SERVICES, {
    ...baseFilters,
    city: 'Cape Town',
  });
  assert.equal(byCity.length, 1);
  assert.equal(byCity[0].provider.city, 'Cape Town');

  const byKeyword = engine.search(TEST_PROVIDERS, TEST_SERVICES, {
    ...baseFilters,
    query: 'thermostat',
  });
  assert.equal(byKeyword.length, 1);
  assert.equal(byKeyword[0].matchedServices?.[0]?.serviceId, 'svc-1');

  const newestFirst = engine.search(TEST_PROVIDERS, TEST_SERVICES, {
    ...baseFilters,
    sortBy: 'newest',
  });
  assert.equal(newestFirst[0].provider.providerId, 'prov-cpt-1');

  const sortedByPrice = engine.search(TEST_PROVIDERS, TEST_SERVICES, {
    ...baseFilters,
    sortBy: 'price_low',
  });
  assert.equal(sortedByPrice[0].provider.providerId, 'prov-jhb-1');
});

test('filterAndSortServiceResults discovers matching service packages across providers', () => {
  const providerMap = new Map(TEST_PROVIDERS.map((p) => [p.providerId, p]));
  const baseFilters: SearchFilters = {
    query: '',
    location: '',
    category: '',
    subcategory: '',
    province: '',
    deliveryType: '',
    providerType: '',
    verifiedOnly: false,
    minRating: 0,
    maxPrice: null,
    sortBy: 'price_low',
  };

  const remoteServices = filterAndSortServiceResults(TEST_SERVICES, providerMap, {
    ...baseFilters,
    deliveryType: 'remote',
  });
  assert.equal(remoteServices.length, 1);
  assert.equal(remoteServices[0].service.serviceId, 'svc-2');

  const budgetFiltered = filterAndSortServiceResults(TEST_SERVICES, providerMap, {
    ...baseFilters,
    maxPrice: 1200,
  });
  assert.equal(budgetFiltered.length, 1);
  assert.equal(budgetFiltered[0].service.serviceId, 'svc-1');
});

test('firestore.rules enforces active account, email verification, and security hardening', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rulesText, /function isActiveAccount\(\)/);
  assert.match(rulesText, /function isVerifiedUser\(\)/);
  assert.match(rulesText, /match \/verificationSubmissions\/\{providerId\}/);
  assert.match(rulesText, /match \/bookedSlots\/\{slotKey\}/);
  assert.match(rulesText, /match \/admins\/\{uid\}/);
  assert.match(rulesText, /incoming\(\)\.status in \['demo_preview', 'cancelled'\]/);
  assert.match(rulesText, /incoming\(\)\.actorUid == request\.auth\.uid/);
  assert.match(rulesText, /existing\(\)\.blockedByUid == request\.auth\.uid && incoming\(\)\.blockedByUid == ''/);
});

test('deployment manifests and Cloud Functions webhook enforce security and cache policies', () => {
  const netlifyText = fs.readFileSync(path.resolve(process.cwd(), 'netlify.toml'), 'utf8');
  assert.match(netlifyText, /X-Content-Type-Options = "nosniff"/);
  assert.match(netlifyText, /Referrer-Policy = "strict-origin-when-cross-origin"/);
  assert.match(netlifyText, /Permissions-Policy = "camera=\(\), microphone=\(\)"/);
  assert.match(netlifyText, /Cache-Control = "public, max-age=31536000, immutable"/);
  assert.doesNotMatch(netlifyText, /X-Frame-Options/i);

  const firebaseJson = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8')
  ) as {
    firestore?: { database?: string; rules?: string };
    storage?: { rules?: string };
    hosting?: { public?: string; headers?: Array<{ source: string }>; rewrites?: Array<{ destination: string }> };
  };
  assert.equal(firebaseJson.firestore?.database, 'ai-studio-tag-473a9683-206a-4d1a-9c09-b58dd2accdcc');
  assert.equal(firebaseJson.firestore?.rules, 'firestore.rules');
  assert.equal(firebaseJson.storage?.rules, 'storage.rules');
  assert.equal(firebaseJson.hosting?.public, 'dist');
  assert.equal(firebaseJson.hosting?.rewrites?.[0]?.destination, '/index.html');

  const functionsText = fs.readFileSync(
    path.resolve(process.cwd(), 'functions/src/index.ts'),
    'utf8'
  );
  assert.match(functionsText, /crypto\.timingSafeEqual/);
  assert.match(functionsText, /providerSnap\.exists/);
  assert.match(functionsText, /sub_\$\{providerId\}/);
});

test('computeProviderAnalyticsSummary calculates conversion rates, ZAR pipeline, and 7-day buckets', () => {
  const nowMs = Date.UTC(2026, 5, 15, 12, 0, 0);
  const dayMs = 86_400_000;

  const events: AnalyticsEvent[] = [
    { eventId: 'e1', providerId: 'p1', providerOwnerUid: 'o1', eventType: 'profile_view', createdAt: nowMs },
    { eventId: 'e2', providerId: 'p1', providerOwnerUid: 'o1', eventType: 'profile_view', createdAt: nowMs - dayMs },
    { eventId: 'e3', providerId: 'p1', providerOwnerUid: 'o1', eventType: 'profile_view', createdAt: nowMs - 2 * dayMs },
    { eventId: 'e4', providerId: 'p1', providerOwnerUid: 'o1', eventType: 'profile_view', createdAt: nowMs - 3 * dayMs },
    { eventId: 'e5', providerId: 'p1', providerOwnerUid: 'o1', eventType: 'enquiry_click', createdAt: nowMs },
  ];

  const enquiries: Enquiry[] = [
    {
      enquiryId: 'enq1',
      customerUid: 'c1',
      customerName: 'Sam',
      providerId: 'p1',
      providerOwnerUid: 'o1',
      providerName: 'Pro',
      subject: 'Geyser leak',
      description: 'Need urgent help',
      contactPreference: 'in_app',
      status: 'new',
      createdAt: { seconds: Math.floor(nowMs / 1000) },
    },
    {
      enquiryId: 'enq2',
      customerUid: 'c2',
      customerName: 'Lee',
      providerId: 'p1',
      providerOwnerUid: 'o1',
      providerName: 'Pro',
      subject: 'Tap repair',
      description: 'Kitchen mixer replacement',
      contactPreference: 'email',
      status: 'resolved',
      createdAt: nowMs - dayMs,
    },
  ];

  const quotations: Quotation[] = [
    {
      quotationId: 'q1',
      providerId: 'p1',
      providerOwnerUid: 'o1',
      providerName: 'Pro',
      customerUid: 'c1',
      customerName: 'Sam',
      serviceTitle: 'Geyser Valve',
      amount: 1450,
      currency: 'ZAR',
      description: 'Parts and labour',
      status: 'accepted',
    },
    {
      quotationId: 'q2',
      providerId: 'p1',
      providerOwnerUid: 'o1',
      providerName: 'Pro',
      customerUid: 'c2',
      customerName: 'Lee',
      serviceTitle: 'Pipe Repointing',
      amount: 2200,
      currency: 'ZAR',
      description: 'Full inspection',
      status: 'responded',
    },
    {
      quotationId: 'q3',
      providerId: 'p1',
      providerOwnerUid: 'o1',
      providerName: 'Pro',
      customerUid: 'c3',
      customerName: 'Kagiso',
      serviceTitle: 'Bathroom Drain',
      amount: 900,
      currency: 'ZAR',
      description: 'Hydro jetting',
      status: 'declined',
    },
  ];

  const bookings: Booking[] = [
    {
      bookingId: 'b1',
      customerUid: 'c1',
      customerName: 'Sam',
      providerId: 'p1',
      providerOwnerUid: 'o1',
      providerName: 'Pro',
      serviceTitle: 'Geyser Valve',
      dateStr: '2026-06-16',
      timeSlot: '09:00',
      timezone: 'Africa/Johannesburg',
      status: 'completed',
      createdAt: nowMs,
    },
    {
      bookingId: 'b2',
      customerUid: 'c2',
      customerName: 'Lee',
      providerId: 'p1',
      providerOwnerUid: 'o1',
      providerName: 'Pro',
      serviceTitle: 'Tap Repair',
      dateStr: '2026-06-18',
      timeSlot: '11:00',
      timezone: 'Africa/Johannesburg',
      status: 'confirmed',
      createdAt: nowMs,
    },
  ];

  const reviews: Review[] = [
    {
      reviewId: 'r1',
      providerId: 'p1',
      providerOwnerUid: 'o1',
      customerUid: 'c1',
      customerName: 'Sam',
      bookingId: 'b1',
      rating: 5,
      comment: 'Fast and neat!',
      providerResponse: 'Thank you!',
      status: 'published',
    },
  ];

  assert.equal(extractTimestampMs({ toMillis: () => 12345 }), 12345);
  assert.equal(extractTimestampMs({ seconds: 10 }), 10000);

  const summary = computeProviderAnalyticsSummary({
    events,
    enquiries,
    quotations,
    bookings,
    reviews,
    services: TEST_SERVICES,
    nowMs,
  });

  assert.equal(summary.totalViews, 4);
  assert.equal(summary.newEnquiries, 1);
  assert.equal(summary.resolvedEnquiries, 1);
  assert.equal(summary.acceptedPipelineZar, 1450);
  assert.equal(summary.pendingPipelineZar, 2200);
  assert.equal(summary.quoteAcceptanceRate, 50);
  assert.equal(summary.completedBookings, 1);
  assert.equal(summary.activeBookings, 1);
  assert.equal(summary.bookingCompletionRate, 100);
  assert.equal(summary.publishedServices, 2);
  assert.equal(summary.averageRating, 5);
  assert.equal(summary.repliedReviews, 1);
  assert.equal(summary.last7Days.length, 7);
  assert.equal(summary.last7Days[6].bookings, 2);
});
