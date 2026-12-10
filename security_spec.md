# TAG Marketplace Security Specification

## 1. Data Invariants
1. **No Self-Promoted Admins**: No client can create or update `/users/{uid}` with `role == 'admin'` or modify `/admins/{uid}`. Admin privileges derive strictly from verified runtime email (`Musamdpu@gmail.com` with `email_verified == true`) or `/admins/{uid}` created by an existing admin.
2. **No Self-Verification or Fake Ratings**: Providers creating `/providers/{providerId}` must start with `verificationStatus` in `['not_submitted', 'pending_review']`, `featured == false`, `ratingAverage == 0`, and `reviewCount == 0`. Only an administrator can set `verificationStatus == 'verified'` or `featured == true`.
3. **PII Isolation**: `/users/{uid}` (email, phone) is readable only by the owning user or an administrator. Blanket `isSignedIn()` reads are forbidden.
4. **Master Gate on Subcollections**: Messages in `/conversations/{conversationId}/messages/{messageId}` verify parent conversation participation via `get()` and reject writes if the conversation is blocked.
5. **Eligible Reviews Only**: A `/reviews/{reviewId}` document requires an existing `bookingId` whose `customerUid == request.auth.uid`, `providerId == incoming().providerId`, and `status == 'completed'`.
6. **Atomic Double-Booking Prevention**: Confirming a booking writes both `/bookings/{bookingId}` and `/providers/{providerId}/bookedSlots/{slotKey}` in a Firestore transaction/batch, rejecting overlapping slots.
7. **Temporal & Immutable Integrity**: All `createdAt` fields must equal `request.time` on create and stay unchanged on update; `updatedAt` must equal `request.time` on write. Owner/author UIDs cannot be mutated.

## 2. Dirty Dozen Adversarial Payloads
1. **Privilege Escalation on Registration**: `POST /users/u1` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
2. **Role Escalation on Update**: `PATCH /users/u1` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
3. **Self-Verification Fraud**: `POST /providers/p1` with `{ verificationStatus: "verified" }` -> `PERMISSION_DENIED`.
4. **Shadow Featured Injection**: `PATCH /providers/p1` as owner adding `{ featured: true }` -> `PERMISSION_DENIED`.
5. **Email Spoof Admin**: Token with `email: "Musamdpu@gmail.com"` and `email_verified: false` attempting category write -> `PERMISSION_DENIED`.
6. **PII Blanket Read**: Authenticated non-owner reading `/users/otherUid` -> `PERMISSION_DENIED`.
7. **Cross-Tenant Message Snooping**: Non-participant listing `/conversations/c1/messages` -> `PERMISSION_DENIED`.
8. **Unverified Review Forgery**: Creating `/reviews/r1` referencing a non-existent or `requested` `bookingId` -> `PERMISSION_DENIED`.
9. **Rating Inflation Tampering**: Provider updating own `ratingAverage: 5.0` -> `PERMISSION_DENIED`.
10. **Oversized ID Poisoning**: Creating `/enquiries/<200-char-id>` -> `PERMISSION_DENIED` via `isValidId()`.
11. **Terminal Booking Mutation**: Customer updating a `completed` booking back to `requested` -> `PERMISSION_DENIED`.
12. **Shadow Field Injection**: Updating an enquiry with `{ secretAdminNote: "override" }` -> `PERMISSION_DENIED` via `affectedKeys().hasOnly(...)`.
