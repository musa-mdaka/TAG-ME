import { PlanTier } from '../types/marketplace';

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  audience: string;
  monthlyZar: number;
  listingLimit: string;
  highlights: string[];
}

export const SUBSCRIPTION_PLANS: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Starter Listing',
    audience: 'For independent professionals getting discovered',
    monthlyZar: 0,
    listingLimit: 'Up to 3 active services',
    highlights: [
      'Public TAG ME storefront profile',
      'Direct enquiries and quotation requests',
      'In-app customer messaging',
    ],
  },
  {
    id: 'growth',
    name: 'Growth Studio',
    audience: 'For active freelancers & growing teams',
    monthlyZar: 249,
    listingLimit: 'Up to 15 active services',
    highlights: [
      'Priority search placement eligibility',
      'Full appointment slot scheduling',
      'Detailed profile & enquiry analytics',
    ],
  },
  {
    id: 'featured',
    name: 'Promoted Partner',
    audience: 'For established businesses scaling regionally',
    monthlyZar: 599,
    listingLimit: 'Unlimited service listings',
    highlights: [
      'Explicitly labelled Promoted placement slots',
      'Multi-category & multi-province coverage',
      'Dedicated verification fast-track review',
    ],
  },
];

export interface PaymentGatewayAdapter {
  gatewayName: string;
  mode: 'demonstration' | 'live';
  supportedCurrencies: string[];
  createCheckoutSession: (params: {
    providerId: string;
    plan: PlanTier;
    email: string;
  }) => Promise<{ status: 'demo_preview'; message: string }>;
}

export const paystackAdapterPlaceholder: PaymentGatewayAdapter = {
  gatewayName: 'Paystack South Africa (Adapter Ready)',
  mode: 'demonstration',
  supportedCurrencies: ['ZAR', 'NGN', 'KES', 'USD'],
  async createCheckoutSession({ plan }) {
    return {
      status: 'demo_preview',
      message: `Demonstration Mode: Plan "${plan}" selected for preview. Real billing requires Paystack merchant onboarding, webhook verification, and server-side secret configuration.`,
    };
  },
};
