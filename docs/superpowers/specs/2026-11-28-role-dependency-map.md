# Account-role dependency map (2026-11-28)

## Account roles (migrate)

| Location | Usage |
|----------|--------|
| `User.role` / `ROLES` | Account auth role |
| Signup / Google / EmailOtpPending.role | Chosen account type |
| `hostOnly` / `authorize(...)` | API authorization |
| Client/mobile `AuthUser.role`, `isHostRole` | Nav and feature gates |
| Seed / e2e / tests creating `User` | Fixtures |
| Admin users directory filters | Marketplace user admin |

**Mapping:** DRIVER→SEEKER, HOST→PROVIDER, ADMIN→ADMIN. BOTH/ALL_ROUNDER unsupported (accounts deleted).

## Not account roles (do not rename)

| Location | Meaning |
|----------|---------|
| `Review.authorRole` / `ReviewRequest.authorRole` | Participant side: DRIVER=booker, HOST=listing owner |
| `review-migration.ts` backfill | Historical review authorRole |
| Report `direction` DRIVER_REPORTS_HOST / HOST_REPORTS_DRIVER | Report side |
| `reviews.ts` REVIEW_ROLES | Participant roles |
| Booking detail UI `role={isOwner ? "DRIVER" : "HOST"}` | Review form participant |
| Parking public reviews `authorRole: { $ne: "HOST" }` | Hide host-authored reviews from public listing |

## Out of scope

- Admin console `AdminAccount.role` (ADMIN/SUPPORT) — separate model
- Map provider `PROVIDER_GOOGLE` — Maps SDK, not account role
