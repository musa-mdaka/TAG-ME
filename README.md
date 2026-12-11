# TAG ME — Universal Service Discovery, Connection & Booking Marketplace

> **Find services. Connect. Get things done.**

TAG ME is a full-stack React, TypeScript, Tailwind CSS, and Firebase marketplace connecting service seekers with independent professionals, freelancers, small businesses, and established companies across South Africa (`ZAR` · `Africa/Johannesburg`) and beyond.

## Features Implemented
- **Public Discovery & Search (`/explore`, `/search`)**: Multi-criteria `SearchService` across service titles, categories, subcategories, suburbs, cities, provinces, postal codes, delivery modes (`mobile`, `physical`, `remote`), minimum ratings, indicative pricing, URL query synchronization, and South African geolocation hub detection.
- **Provider Storefronts (`/provider/:slug`)**: Public profiles with services, pricing models, coverage areas, operating hours, availability slots, portfolio gallery, genuine completed-booking reviews, enquiry submission with optional image attachment, quotation requests, atomic slot-checked booking requests, and dynamic `LocalBusiness` JSON-LD metadata.
- **7-Step Provider Onboarding (`/become-provider`)**: Progressive profile setup, Firebase Storage uploads, customisable availability slots, service listing creation, and private administrator verification credential dossier uploads (`/verificationSubmissions`).
- **Customer & Provider Dashboards (`/dashboard`, `/provider-dashboard`)**: Real-time `onSnapshot` listeners for notifications and conversations, modular enquiry/quotation/booking management (including customer enquiry/quote cancellation, provider booking rescheduling with atomic slot lock release, and live paginated messaging with image attachments).
- **Protected Administration Console (`/admin`)**: Dynamic category creation & editing, private verification dossier inspection with review notes, individual service listing moderation, `/admins/{uid}` registry management, subscription tracking, user suspension/restoration, report & review moderation, and full platform settings.
- **Cloud Functions (`/functions`)**: Automatic provider `ratingAverage` / `reviewCount` aggregation triggers (`onReviewWritten`), `/admins/{uid}` custom claims sync (`syncAdminClaim`), and verified Paystack HMAC-SHA512 webhook endpoint (`paystackWebhook`).

## Firebase Configuration & Deployment
1. **Client Configuration**: Stored in `firebase-applet-config.json` and overridable at build/deploy time via `VITE_FIREBASE_*` environment variables (see `.env.example`).
2. **Security Rules, Storage & Indexes**:
   - `firestore.rules` (enforces verified emails, active account status, owner/admin scoping, atomic booking slot locks, and private verification dossiers)
   - `storage.rules` (enforces verified image uploads up to 3 MB for avatars, 4 MB for enquiries/chat attachments, 5 MB for provider storefronts/portfolios, and private verification docs up to 5 MB including PDFs)
   - `firestore.indexes.json` (composite indexes for marketplace queries)
   - `firebase.json` (deployment targets for Firestore, Storage, Cloud Functions, and Hosting)
3. **Deploying Firebase Backend Assets**:
   ```bash
   firebase deploy --only firestore:rules,storage,firestore:indexes
   ```
4. **Deploying Cloud Functions**:
   ```bash
   cd functions && npm install && npm run build
   firebase functions:secrets:set PAYSTACK_SECRET_KEY
   firebase deploy --only functions
   ```
5. **Authentication Providers**:
   - **Google Sign-In** works immediately.
   - To enable **Email/Password** registration and login, open Firebase Console -> **Authentication -> Sign-in method** -> enable **Email/Password**.
6. **Administrator Access**:
   - The bootstrap verified administrator email (`Musamdpu@gmail.com`) or any UID registered in `/admins/{uid}` is authorised by Firestore security rules.

## Local Development, Tests & Verification
```bash
npm install
npm test
npm run lint
npm run build
npx eslint firestore.rules
```

## Netlify Deployment
`netlify.toml` is pre-configured with `npm run build`, publish directory `dist`, security headers, and single-page application routing (`/* -> /index.html`). Set `VITE_FIREBASE_*` variables in Netlify Environment Variables if deploying against a separate Firebase project.
