# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Client-side subscription activation | `firestore.rules` | 910–945 | Verified provider owners could create or update their own subscription records with `status: 'active'` without server payment verification. | High | Fixed | Restricted non-admin subscription writes to `status in ['demo_preview', 'cancelled']` and checked provider ownership; server webhook/admin handles `'active'`. |
| Unauthenticated analytics attribution & tampering | `firestore.rules` | 389–398, 947–959 | Analytics events lacked a required sender user ID (`actorUid`) matching the caller and did not verify `providerOwnerUid` against the target provider record. | Medium | Fixed | Added `actorUid` validation (`incoming().actorUid == request.auth.uid`) and cross-checked `providerOwnerUid` against `providers/{providerId}`. |
| Conversation unblock permission bypass | `firestore.rules` | 774–778 | Either chat participant could clear `blockedByUid` even if the other participant had blocked the thread. | Medium | Fixed | Restricted unblocking (`''`) strictly to the user matching `existing().blockedByUid == request.auth.uid`, and blocking only when `existing().blockedByUid == ''`. |
| Non-constant-time webhook signature & unvalidated metadata | `functions/src/index.ts` | 86–163 | The Paystack webhook compared HMAC-SHA512 hex strings with `!==`, did not verify `plan` membership or `providerId`/`ownerUid` ownership before activating subscriptions, and risked creating duplicate doc IDs. | High | Fixed | Switched signature comparison to `crypto.timingSafeEqual`, validated `VALID_PLANS` and Firestore provider ownership (`providerSnap.exists` + `ownerUid`), and aligned doc IDs to `sub_${providerId}`. |
| Unvalidated external image & redirect URLs | `src/pages/ProviderProfilePage.tsx`, `src/pages/CustomerDashboard.tsx`, `src/firebase/auth.ts` | 150–163 (`auth.ts`), 275–289 (`CustomerDashboard.tsx`) | User-supplied profile/storefront image URLs and login `?redirect=` targets needed strict protocol and relative-path enforcement before rendering or navigation. | Medium | Fixed | Enforced `sanitizeExternalUrl` (`http:`/`https:` allowlist) on storefront/portfolio/avatar images and restricted `resolvePostAuthPath` redirects to internal `/` paths (blocking `//` and external URLs). |
| Missing HTTP security & cache headers | `netlify.toml`, `firebase.json` | 5–21 (`netlify.toml`), 30–50 (`firebase.json`) | Deployment configurations lacked baseline `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and asset cache headers. | Low | Fixed | Added security headers and long-lived immutable asset caching while keeping iframe/popup-safe settings intact. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firebase Auth & Admin Access | `firestore.rules` | Write operations require verified email (`isVerifiedUser()`), active account status (`isActiveAccount()`), and dedicated `admins/{uid}` / bootstrap admin checks. |
| File Uploads | `storage.rules` | Restricts uploads to verified owners/participants, enforces strict MIME image/PDF types, and caps sizes per bucket folder (3 MB avatars, 4 MB enquiries/chat, 5 MB storefronts/verification docs). |
| Payment Secrets & Server Triggers | `functions/src/index.ts` | `PAYSTACK_SECRET_KEY` is read strictly from `process.env` inside Cloud Functions and never exposed to the browser bundle. |
| Input Validation | `src/schemas/marketplaceSchemas.ts` | Zod schemas validate provider profiles, services, enquiries, bookings, and reviews prior to Firestore writes, alongside database-level field/type allowlists. |
| Real-time & Async Error Handling | `src/components/messaging/MessagingPanel.tsx`, `src/pages/*` | Async listener errors, role actions, and broken image fallbacks are captured safely in component state rather than crashing the React tree. |

---

## PoC Verification

### 1. Client-Side Subscription Self-Activation Blocked

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Privilege / Billing Tier Check |
| Impact | High |
| Affected File | `firestore.rules:911-945` |
| Test Scenario | A verified provider owner attempts to write `{ subscriptionId: 'sub_prov1', providerId: 'prov1', ownerUid: '<theirUid>', plan: 'featured', status: 'active' }` directly from the browser SDK. |

#### How It Was Fixed
Non-admin `create` and `update` rules on `/subscriptions/{subscriptionId}` now require `incoming().status in ['demo_preview', 'cancelled']` and verify provider ownership, leaving `'active'` upgrades exclusively to admins or the signed Paystack webhook Cloud Function.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Signed-in provider sends a Firestore write with `status: 'active'` | Request reaches `/subscriptions/{subscriptionId}` rule |
| 2 | `isAdmin()` evaluates to `false`; rule checks `incoming().status in ['demo_preview', 'cancelled']` (`firestore.rules:925, 942`) | Condition fails |
| 3 | Firestore rejects the document write | **Handled Safely** |

#### Conclusion
**Fix Verified** - Verified users cannot self-activate paid subscription tiers directly from client code.

---

### 2. Paystack Webhook Signature & Ownership Validation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Timing-Unsafe Signature Check / Missing Ownership Check |
| Impact | High |
| Affected File | `functions/src/index.ts:86-163` |
| Test Scenario | An attacker sends a forged `POST` request with a truncated/invalid `x-paystack-signature` or valid webhook metadata pointing to another owner's `providerId`. |

#### How It Was Fixed
Webhook signature verification checks length equality and runs `crypto.timingSafeEqual` on the SHA-512 hex digest; even with a valid signature, metadata activation verifies `VALID_PLANS.has(plan)` and confirms `providers/{providerId}.ownerUid === ownerUid`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST` payload arrives at `paystackWebhook` (`functions/src/index.ts:101`) | Raw body hashed with `PAYSTACK_SECRET_KEY` |
| 2 | `isValidHexSignature(signature, expectedHash)` runs constant-time comparison (`functions/src/index.ts:86-96`) | Forged signature rejected with HTTP `401` |
| 3 | Ownership guard checks `providerSnap.exists && providerSnap.data()?.ownerUid === ownerUid` (`functions/src/index.ts:141-145`) | Mismatched provider claims rejected with HTTP `400` |

#### Conclusion
**Fix Verified** - Webhook payloads require constant-time HMAC-SHA512 verification and confirmed provider ownership before modifying subscriptions or featured status.

---

### 3. Open Redirect & Unsafe Image URI Filtering

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Redirect / Unsafe URI Protocol |
| Impact | Medium |
| Affected File | `src/firebase/auth.ts:150-163`, `src/utils/formatters.ts` |
| Test Scenario | User opens `/login?redirect=//evil.example` or a profile stores `javascript:alert(1)` in an external URL/photo field. |

#### How It Was Fixed
`resolvePostAuthPath` rejects any redirect not starting with a single `/` or starting with `//`; `sanitizeExternalUrl` parses URLs and drops non-`http:`/`https:` protocols before rendering links or images.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `resolvePostAuthPath` receives `requestedRedirect = '//evil.example'` (`src/firebase/auth.ts:150`) | `!requestedRedirect.startsWith('//')` fails |
| 2 | Handler falls back to role-based internal route (`/dashboard`, `/provider-dashboard`, or `/admin`) | External redirect ignored |
| 3 | `sanitizeExternalUrl('javascript:alert(1)')` returns `null` (`tests/marketplace.test.ts:143`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - Post-login navigation stays confined to internal app routes and unsafe URL protocols are stripped before rendering.
