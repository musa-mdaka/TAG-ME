export type UserRole = 'seeker' | 'provider' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export type ProviderType =
  | 'independent'
  | 'freelancer'
  | 'small_business'
  | 'company'
  | 'organisation';

export type DeliveryType = 'physical' | 'mobile' | 'remote';

export type VerificationStatus =
  | 'not_submitted'
  | 'pending_review'
  | 'verified'
  | 'rejected'
  | 'suspended';

export type ProfileStatus = 'draft' | 'published' | 'suspended';

export type PricingModel =
  | 'fixed'
  | 'starting_from'
  | 'hourly'
  | 'daily'
  | 'custom_quote'
  | 'contact';

export type ServiceStatus = 'published' | 'paused' | 'suspended';

export type EnquiryStatus = 'new' | 'in_progress' | 'resolved' | 'closed';

export type QuotationStatus =
  | 'pending'
  | 'viewed'
  | 'responded'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'cancelled';

export type BookingStatus =
  | 'requested'
  | 'confirmed'
  | 'rescheduled'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type ReportStatus = 'open' | 'investigating' | 'resolved' | 'dismissed';

export type PlanTier = 'free' | 'growth' | 'featured';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  photoURL?: string;
  role: UserRole;
  accountStatus: AccountStatus;
  country: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  subcategories: string[];
  active: boolean;
  displayOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProviderProfile {
  providerId: string;
  ownerUid: string;
  providerType: ProviderType;
  displayName: string;
  slug: string;
  headline?: string;
  description: string;
  logoURL?: string;
  coverURL?: string;
  primaryCategory: string;
  categories: string[];
  subcategories?: string[];
  country: string;
  province: string;
  city: string;
  suburb?: string;
  postalCode?: string;
  serviceAreas?: string[];
  serviceDeliveryTypes: DeliveryType[];
  operatingHours?: string;
  yearsExperience?: number;
  languages?: string[];
  whatsappNumber?: string;
  businessEmail?: string;
  website?: string;
  portfolioURLs?: string[];
  verificationStatus: VerificationStatus;
  credentialNote?: string;
  profileStatus: ProfileStatus;
  featured: boolean;
  ratingAverage: number;
  reviewCount: number;
  availabilitySlots?: string[];
  weekendAvailable?: boolean;
  emergencyAvailable?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  isDemo?: boolean;
}

export interface VerificationSubmission {
  providerId: string;
  ownerUid: string;
  providerName: string;
  credentialNote: string;
  documentURLs: string[];
  status: 'pending_review' | 'verified' | 'rejected';
  reviewNote?: string;
  submittedAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceListing {
  serviceId: string;
  providerId: string;
  ownerUid: string;
  title: string;
  slug: string;
  description: string;
  categoryId: string;
  categoryName: string;
  subcategory?: string;
  pricingModel: PricingModel;
  price?: number;
  currency: string;
  duration?: string;
  deliveryTypes?: DeliveryType[];
  images?: string[];
  status: ServiceStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  isDemo?: boolean;
}

export interface Enquiry {
  enquiryId: string;
  customerUid: string;
  customerName: string;
  providerId: string;
  providerOwnerUid: string;
  providerName: string;
  serviceId?: string;
  serviceTitle?: string;
  subject: string;
  description: string;
  requestedLocation?: string;
  preferredDate?: string;
  contactPreference: 'in_app' | 'email' | 'phone' | 'whatsapp';
  attachmentURL?: string;
  status: EnquiryStatus;
  providerReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Quotation {
  quotationId: string;
  enquiryId?: string;
  providerId: string;
  providerOwnerUid: string;
  providerName: string;
  customerUid: string;
  customerName: string;
  serviceTitle: string;
  amount: number;
  currency: string;
  description: string;
  includedItems?: string;
  estimatedTimeline?: string;
  expiryDate?: string;
  status: QuotationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Booking {
  bookingId: string;
  customerUid: string;
  customerName: string;
  providerId: string;
  providerOwnerUid: string;
  providerName: string;
  serviceId?: string;
  serviceTitle: string;
  dateStr: string;
  timeSlot: string;
  timezone: string;
  location?: string;
  notes?: string;
  status: BookingStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Conversation {
  conversationId: string;
  customerUid: string;
  customerName: string;
  providerId: string;
  providerOwnerUid: string;
  providerName: string;
  lastMessage: string;
  lastMessageAt?: unknown;
  unreadByCustomer: number;
  unreadByProvider: number;
  blockedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  messageId: string;
  conversationId: string;
  senderUid: string;
  text: string;
  attachmentURL?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface Review {
  reviewId: string;
  providerId: string;
  providerOwnerUid: string;
  customerUid: string;
  customerName: string;
  bookingId: string;
  rating: number;
  comment: string;
  providerResponse?: string;
  status: 'published' | 'hidden' | 'flagged';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Favourite {
  favouriteId: string;
  customerUid: string;
  providerId: string;
  providerName: string;
  primaryCategory?: string;
  city?: string;
  createdAt?: unknown;
}

export interface AppNotification {
  notificationId: string;
  recipientUid: string;
  actorUid: string;
  type: 'enquiry' | 'quotation' | 'booking' | 'review' | 'verification' | 'message';
  title: string;
  message: string;
  relatedId?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface ReportItem {
  reportId: string;
  reporterUid: string;
  targetType: 'provider' | 'listing' | 'review' | 'conversation' | 'user';
  targetId: string;
  reason: string;
  description: string;
  status: ReportStatus;
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionRecord {
  subscriptionId: string;
  providerId: string;
  ownerUid: string;
  plan: PlanTier;
  status: 'active' | 'cancelled' | 'demo_preview';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnalyticsEvent {
  eventId: string;
  providerId: string;
  providerOwnerUid: string;
  eventType: 'profile_view' | 'enquiry_click' | 'quote_request' | 'booking_request';
  actorUid?: string;
  createdAt?: unknown;
}

export interface AdminRecord {
  uid: string;
  email: string;
  grantedByUid: string;
  createdAt?: unknown;
}

export interface PlatformSettings {
  platformName: string;
  tagline: string;
  supportEmail: string;
  defaultCurrency: string;
  supportedCountries: string[];
  demoListingsEnabled: boolean;
  updatedAt?: unknown;
}

export interface SearchFilters {
  query: string;
  location: string;
  category: string;
  subcategory: string;
  province: string;
  city?: string;
  deliveryType: '' | DeliveryType;
  providerType: '' | ProviderType;
  verifiedOnly: boolean;
  weekendOnly?: boolean;
  emergencyOnly?: boolean;
  minRating: number;
  maxPrice: number | null;
  sortBy: 'relevance' | 'highest_rated' | 'most_reviewed' | 'newest' | 'price_low';
}
