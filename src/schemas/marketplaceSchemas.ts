import { z } from 'zod';

const idRegex = /^[a-zA-Z0-9_-]+$/;

export const providerProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Business or provider name must be at least 2 characters.')
    .max(120, 'Display name must be at most 120 characters.'),
  providerType: z.enum([
    'independent',
    'freelancer',
    'small_business',
    'company',
    'organisation',
  ]),
  headline: z.string().trim().max(180).optional().default(''),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(2500, 'Description must be at most 2500 characters.'),
  primaryCategory: z.string().trim().min(2, 'Select a primary category.').max(80),
  categories: z.array(z.string().trim().min(1)).min(1).max(8),
  subcategories: z.array(z.string().trim()).max(16).optional().default([]),
  country: z.string().trim().min(2).max(80).default('South Africa'),
  province: z.string().trim().min(2, 'Select a province or region.').max(80),
  city: z.string().trim().min(2, 'Enter a city or town.').max(80),
  suburb: z.string().trim().max(80).optional().default(''),
  postalCode: z.string().trim().max(20).optional().default(''),
  serviceAreas: z.array(z.string().trim()).max(20).optional().default([]),
  serviceDeliveryTypes: z
    .array(z.enum(['physical', 'mobile', 'remote']))
    .min(1, 'Select at least one service delivery method.')
    .max(4),
  operatingHours: z.string().trim().max(500).optional().default(''),
  yearsExperience: z.number().min(0).max(100).optional().default(0),
  languages: z.array(z.string().trim()).max(8).optional().default(['English']),
  whatsappNumber: z.string().trim().max(40).optional().default(''),
  businessEmail: z
    .string()
    .trim()
    .max(180)
    .refine((val) => !val || z.string().email().safeParse(val).success, {
      message: 'Enter a valid business email address.',
    })
    .optional()
    .default(''),
  website: z
    .string()
    .trim()
    .max(300)
    .refine(
      (val) => !val || /^https?:\/\/.+/i.test(val),
      'Website URL must start with http:// or https://'
    )
    .optional()
    .default(''),
  credentialNote: z.string().trim().max(300).optional().default(''),
  availabilitySlots: z
    .array(z.string().regex(/^\d{2}:\d{2}$/, 'Slots must use HH:mm format'))
    .max(24)
    .optional()
    .default(['09:00', '10:30', '12:00', '14:00', '15:30', '17:00']),
  weekendAvailable: z.boolean().optional().default(false),
  emergencyAvailable: z.boolean().optional().default(false),
});

export const serviceListingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Service title must be at least 2 characters.')
    .max(140, 'Service title must be at most 140 characters.'),
  description: z
    .string()
    .trim()
    .min(5, 'Service description must be at least 5 characters.')
    .max(1500, 'Service description must be at most 1500 characters.'),
  categoryId: z.string().trim().min(1).max(80),
  categoryName: z.string().trim().min(1).max(80),
  subcategory: z.string().trim().max(80).optional().default(''),
  pricingModel: z.enum([
    'fixed',
    'starting_from',
    'hourly',
    'daily',
    'custom_quote',
    'contact',
  ]),
  price: z.number().min(0, 'Price cannot be negative.').optional().default(0),
  currency: z.string().trim().min(3).max(10).default('ZAR'),
  duration: z.string().trim().max(60).optional().default(''),
  deliveryTypes: z.array(z.enum(['physical', 'mobile', 'remote'])).max(4).optional().default([]),
  images: z.array(z.string().trim().max(500)).max(6).optional().default([]),
  status: z.enum(['published', 'paused', 'suspended']).default('published'),
});

export const enquirySchema = z.object({
  providerId: z.string().regex(idRegex).max(128),
  subject: z
    .string()
    .trim()
    .min(2, 'Subject must be at least 2 characters.')
    .max(160, 'Subject must be at most 160 characters.'),
  description: z
    .string()
    .trim()
    .min(5, 'Please include at least 5 characters describing what you need.')
    .max(2000, 'Description must be at most 2000 characters.'),
  requestedLocation: z.string().trim().max(160).optional().default(''),
  preferredDate: z.string().trim().max(40).optional().default(''),
  contactPreference: z.enum(['in_app', 'email', 'phone', 'whatsapp']),
  attachmentURL: z.string().trim().max(500).optional().default(''),
});

export const quotationRequestSchema = z.object({
  providerId: z.string().regex(idRegex).max(128),
  serviceTitle: z
    .string()
    .trim()
    .min(2, 'Enter a service name.')
    .max(140, 'Service title must be at most 140 characters.'),
  description: z
    .string()
    .trim()
    .min(3, 'Please describe the scope for this quotation.')
    .max(2000, 'Description must be at most 2000 characters.'),
});

export const quotationProposalSchema = z.object({
  amount: z.number().min(0, 'Quote amount cannot be negative.'),
  currency: z.string().trim().min(3).max(10).default('ZAR'),
  description: z
    .string()
    .trim()
    .min(3, 'Provide scope breakdown details.')
    .max(2000),
  includedItems: z.string().trim().max(1000).optional().default(''),
  estimatedTimeline: z.string().trim().max(120).optional().default(''),
  expiryDate: z.string().trim().max(40).optional().default(''),
});

export const bookingRequestSchema = z.object({
  providerId: z.string().regex(idRegex).max(128),
  serviceTitle: z.string().trim().min(2).max(140),
  dateStr: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid booking date (YYYY-MM-DD).'),
  timeSlot: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a valid time slot (HH:mm).'),
  location: z.string().trim().max(180).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(3, 'Please write at least a short review (3+ characters).')
    .max(1500, 'Review cannot exceed 1500 characters.'),
});

export const reportSchema = z.object({
  targetType: z.enum(['provider', 'listing', 'review', 'conversation', 'user']),
  targetId: z.string().trim().min(1).max(128),
  reason: z.string().trim().min(3, 'Reason must be at least 3 characters.').max(140),
  description: z
    .string()
    .trim()
    .min(5, 'Please provide at least 5 characters explaining the issue.')
    .max(1500),
});

export const categorySchema = z.object({
  categoryId: z.string().regex(idRegex).max(128),
  name: z.string().trim().min(2, 'Category name is too short.').max(80),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(300),
  icon: z.string().trim().min(1).max(60),
  subcategories: z.array(z.string().trim().min(1)).max(20),
  active: z.boolean(),
  displayOrder: z.number().min(0),
});
