# Seeker / Provider Roles + Legacy BOTH Resolution

**Status:** Draft for approval (no production writes, no deploy)  
**Date:** 2026-11-28

## Goal

Replace marketplace account roles `DRIVER | HOST | BOTH` with exactly **`SEEKER | PROVIDER`**, force a one-time in-app choice for existing `BOTH` users, then run a controlled rename migration. Keep marketplace `ADMIN` and console `AdminAccount` unchanged. Do not rename review/report `authorRole` values.

## Current state (inspected)

### Live DB (read-only audit)

| Role | Count |
|------|------:|
| DRIVER | 7 |
| HOST | 3 |
| BOTH | 2 |
| ADMIN | 1 |

BOTH profiles:

1. ACTIVE, `hostVerified: true`, **7 listings**, 0 seeker bookings → recommend PROVIDER (explicit confirm required).
2. ACTIVE, `hostVerified: false`, 0 listings, 0 seeker bookings → either choice.

### Code hotspots

- Account enum: `server/src/utils/constants.ts` `ROLES`
- AuthZ: `server/src/middleware/auth.ts` `hostOnly = authorize("HOST", "BOTH")`
- Signup validation: `server/src/utils/validation.ts`
- OTP / Google registration: `server/src/services/email-otp.ts`
- Mobile auth types + parsers: `apps/mobile/src/types/auth.ts`, `apps/mobile/src/api/auth.ts`
- Website auth: `client/src/context/auth.tsx`, signup/google-role pages
- Review side roles (unchanged): `Review.authorRole`, `ReviewRequest.authorRole` = `DRIVER | HOST`

## Non-goals

- No role switcher after resolution.
- No silent BOTH conversion.
- No review/report `authorRole` rename.
- No marketplace ADMIN / AdminAccount migration in this work.
- No production DB writes / deploy / EAS without explicit approval.
- Do not tighten Mongo enum until legacy rows are gone.

## Target account model

| Phase | `User.role` allowed values |
|-------|----------------------------|
| Transition | `DRIVER`, `HOST`, `BOTH`, `ADMIN`, `SEEKER`, `PROVIDER` |
| After rename migration | `SEEKER`, `PROVIDER`, `ADMIN` (plus leftover `BOTH` must be 0) |
| Final (enum tighten) | `SEEKER`, `PROVIDER`, `ADMIN` |

New signup / Google registration accept only `SEEKER | PROVIDER`.

## Auth gate for unresolved BOTH

1. Login / OTP / Google / `/auth/me` still issue or refresh a normal JWT (role always loaded from DB).
2. Response user payload includes:
   - `role: "BOTH"`
   - `roleResolutionRequired: true`
   - `roleRecommendation: "PROVIDER" | null` (server-computed; never pre-selected in UI)
3. `authenticate` middleware: if `user.role === "BOTH"`, allow only a small allowlist:
   - `GET /auth/me`
   - `POST /auth/resolve-legacy-role`
   - (optional) logout is client-local; no special API required
   - All other authenticated marketplace routes → `403` with stable code `ROLE_RESOLUTION_REQUIRED`
4. Clients (mobile + website) treat `roleResolutionRequired` as a dedicated session step and block normal navigation until resolved.

## Endpoint contract: resolve legacy role

`POST /api/auth/resolve-legacy-role`  
Auth: Bearer session required  
Body:

```json
{ "role": "SEEKER" | "PROVIDER" }
```

Behavior:

1. Load user by JWT `sub`; reject if not ACTIVE.
2. If `role` not in `{SEEKER, PROVIDER}` → `400`.
3. Atomic update:

```js
User.findOneAndUpdate(
  { _id: userId, role: "BOTH", status: "ACTIVE" },
  { $set: { role: chosen } },
  { new: true }
)
```

4. Outcomes:
   - Document returned → `200` `{ user, token? }` (re-issue token with same `tokenVersion`; role is DB-sourced anyway).
   - No document, current role already equals `chosen` → `200` idempotent success.
   - No document, current role is `SEEKER`/`PROVIDER` but different from `chosen` → `409` already resolved.
   - No document, role still unexpected → `409`/`400`.
5. Never allow this endpoint to change `SEEKER`↔`PROVIDER` after first resolution.
6. Preserve listings, bookings, reviews, verification, payouts (role field only).

Recommendation helper (read-only, used by `/auth/me` and clients):

- If `role !== "BOTH"` → `roleRecommendation: null`, `roleResolutionRequired: false`
- If BOTH and (`hostVerified === true` OR listingCount > 0) → `roleRecommendation: "PROVIDER"`
- Else → `roleRecommendation: null`

## Authorization updates (transition)

| Helper | Transition accepts | Final accepts |
|--------|--------------------|---------------|
| Provider routes (`hostOnly` → `providerOnly`) | `HOST`, `PROVIDER`, (`BOTH` blocked by gate) | `PROVIDER` |
| Seeker-only checks (if any) | `DRIVER`, `SEEKER` | `SEEKER` |
| Signup | `SEEKER`, `PROVIDER` only | same |

`BOTH` must not pass `providerOnly` while unresolved; the authenticate allowlist is the primary block.

## Client / nav (after role is SEEKER or PROVIDER)

### SEEKER

Unchanged Seeker nav (Android drawer Explore/Saved/Bookings/Profile/Settings; iOS pill tabs).

### PROVIDER

- Android: right drawer — Dashboard, My Spaces, Bookings, Earnings, Profile, Settings, divider, Log out → existing `/(app)/host/*` and settings routes.
- iOS: five tabs — Dashboard, Parkings (= host bookings), Earnings, My Spaces, Profile.
- Reviews: Profile → Activity via existing `GET /host/reviews` (wire mobile client; no nav item).

## Controlled migrations (scripts only; approval required to run)

### M1 — Verify BOTH resolved (preflight)

Fail if any `role: "BOTH"` remains.

### M2 — Rename DRIVER→SEEKER, HOST→PROVIDER

```js
updateMany({ role: "DRIVER" }, { $set: { role: "SEEKER" } })
updateMany({ role: "HOST" }, { $set: { role: "PROVIDER" } })
```

Dry-run mode prints counts; write mode requires `--execute` and approval.

### M3 — Tighten enum

Only after M1+M2 and code no longer references DRIVER/HOST/BOTH for accounts: set `ROLES = ["SEEKER","PROVIDER","ADMIN"]`.

## Rollback

| Stage | Rollback |
|-------|----------|
| Code only (pre-M2) | Redeploy previous build; dual enum still holds legacy values. |
| After BOTH resolution | One-way by product; ops may manually set `role` back to `BOTH` only in emergency before M2 (document who/why). Prefer not to. |
| After M2 rename | Reverse script: `SEEKER→DRIVER`, `PROVIDER→HOST` (ADMIN untouched). Run only if no new SEEKER/PROVIDER signups conflict with expectations. |
| After M3 enum tighten | Restore prior enum array in code + redeploy before any reverse rename. |

## Testing

- Unit: resolve endpoint atomicity, idempotency, 403 gate, recommendation helper.
- Mobile/web: BOTH session lands on resolution UI; recommendation shown not pre-checked; after resolve, PROVIDER/SEEKER nav.
- E2E seeds: replace BOTH demo host with PROVIDER; signup only SEEKER/PROVIDER.
- Do not change review authorRole tests except where they incorrectly assume account BOTH.

## Open confirmation

Approve this design + the linked implementation plan before any coding or DB writes.
