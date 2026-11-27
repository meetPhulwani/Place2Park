# Seeker / Provider Roles + BOTH Resolution Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move marketplace accounts to `SEEKER`/`PROVIDER`, force one-time in-app resolution for legacy `BOTH`, then rename `DRIVER`/`HOST` via controlled scripts—without silent conversion, without renaming review `authorRole`, and without touching ADMIN.

**Architecture:** Expand `User.role` enum temporarily; gate authenticated APIs for `BOTH`; add atomic `POST /auth/resolve-legacy-role`; update clients to a resolution screen; later run approved rename + enum tighten. Provider navigation (Android drawer / iOS tabs) and Profile → Activity reuse existing `/(app)/host/*` and `GET /host/reviews`.

**Tech Stack:** Express + Mongoose, Expo Router mobile, Vite React website, Node test runner, Playwright E2E.

**Spec:** `docs/superpowers/specs/2026-11-28-seeker-provider-roles-design.md`

## Global Constraints

- No production DB writes, deploy, commit, push, or EAS build without explicit user approval.
- Never silently convert BOTH → SEEKER/PROVIDER.
- Temporary read compatibility for DRIVER/HOST/BOTH until M2 completes.
- Do not tighten Mongo/Mongoose enums before legacy users are migrated.
- Keep marketplace ADMIN and AdminAccount out of this migration.
- Do not rename review/report `authorRole` (`DRIVER`/`HOST` stay).
- Preserve auth, bookings, payments, reviews, listings behavior aside from role gates/nav.
- Work may touch `server/`, `apps/mobile/`, `client/`, `e2e/` for consistency.

## File map (planned)

| Area | Files |
|------|--------|
| Role constants / helpers | `server/src/utils/constants.ts`, new `server/src/utils/roles.ts` (legacy maps, `isProviderRole`, `isSeekerRole`, recommendation) |
| Auth middleware | `server/src/middleware/auth.ts` (BOTH allowlist + 403 code) |
| Resolve endpoint | `server/src/controllers/auth.controller.ts`, `server/src/services/role-resolution.ts`, `server/src/routes/index.ts`, `server/src/utils/validation.ts` |
| User JSON extras | `server/src/models/User.ts` or controller `publicUser` enrichment |
| Signup / Google | `server/src/services/email-otp.ts`, `EmailOtpPending` enum expand |
| Migration scripts | `server/scripts/migrate-roles-preflight.mjs`, `migrate-rename-driver-host.mjs`, `migrate-roles-rollback-rename.mjs` |
| Mobile | auth types/parsers, session state, resolution screen, drawer/tabs by role, Profile Activity, `isProviderRole` |
| Website | auth types, signup/google role pickers, resolution route/guard, `isHostRole` → provider |
| Admin UI labels | `client/src/pages/admin/users.tsx` (display + filters; no ADMIN schema change) |
| Seeds / E2E | `server/src/seed.ts`, e2e fixtures/actors, Playwright specs |
| Tests | server role-resolution + auth middleware; mobile settings/nav; client footer/auth tests |

---

## Endpoint contract (lock before coding)

### `POST /api/auth/resolve-legacy-role`

**Auth:** `Authorization: Bearer <session JWT>`  
**Body:** `{ "role": "SEEKER" | "PROVIDER" }`  
**Success 200:**

```json
{
  "success": true,
  "data": {
    "user": { "id": "...", "role": "PROVIDER", "roleResolutionRequired": false, "roleRecommendation": null, "...": "..." },
    "token": "<same-version JWT optional refresh>"
  }
}
```

**Errors:**

| Status | When |
|--------|------|
| 400 | Body role missing/invalid |
| 401 | Missing/invalid session |
| 403 | Account suspended / not allowed |
| 409 | Account already resolved to a different role, or not a resolvable BOTH row |

**Atomicity:** `findOneAndUpdate({ _id, role: "BOTH", status: "ACTIVE" }, { $set: { role } }, { new: true })`  
**Idempotency:** If current role already equals requested role → 200 with current user.

### `GET /api/auth/me` (and login/OTP/Google session payloads)

Enrich user with:

- `roleResolutionRequired: boolean` (`role === "BOTH"`)
- `roleRecommendation: "PROVIDER" | null`

### Authenticate allowlist while `role === "BOTH"`

Allowed paths only:

- `GET /auth/me`
- `POST /auth/resolve-legacy-role`

All other `authenticate`-protected routes → `403` `{ code: "ROLE_RESOLUTION_REQUIRED", message: "Choose Seeker or Provider to continue." }`

---

## Migration scripts (dry-run default; `--execute` only with approval)

### Preflight — `server/scripts/migrate-roles-preflight.mjs`

- Print counts by role.
- Exit non-zero if any `BOTH` remain when run with `--require-both-zero`.
- No writes.

### Rename — `server/scripts/migrate-rename-driver-host.mjs`

1. Refuse `--execute` if BOTH count > 0.
2. Dry-run: print how many DRIVER→SEEKER and HOST→PROVIDER would change.
3. `--execute`: two `updateMany` calls; print `modifiedCount`.
4. Never touch ADMIN, SEEKER, PROVIDER, BOTH.

### Rollback rename — `server/scripts/migrate-roles-rollback-rename.mjs`

- Dry-run / `--execute`: SEEKER→DRIVER, PROVIDER→HOST.
- Document: unsafe after new signups if product assumes SEEKER/PROVIDER-only UX; use only immediately after M2 if needed.

### BOTH resolution rollback

- Not automated. Emergency ops: set `role: "BOTH"` only before rename migration; log ticket. Prefer forward fix.

---

## Task 1: Server role helpers + transition enum

**Files:** `server/src/utils/constants.ts`, `server/src/utils/roles.ts`, `server/src/utils/roles.test.ts`

- [ ] Add transition `ROLES = ["DRIVER","HOST","BOTH","ADMIN","SEEKER","PROVIDER"]`
- [ ] Implement `isProviderRole`, `isSeekerRole`, `isLegacyBoth`, `roleRecommendationFor(user, listingCount)`
- [ ] Map helpers: legacy→canonical display (`DRIVER`↔seeker, `HOST`↔provider)
- [ ] Tests for recommendation: verified/listings → PROVIDER; idle → null
- [ ] Run `node --test` on the new file

## Task 2: BOTH API gate + resolve endpoint (TDD)

**Files:** `server/src/services/role-resolution.ts`, tests, `auth` middleware/controller/routes/validation

- [ ] Write failing tests: BOTH cannot call `/host/overview`; can call `/auth/me` and resolve
- [ ] Write failing tests: atomic resolve, idempotent same role, 409 on second different role
- [ ] Implement allowlist in `authenticate`
- [ ] Implement `resolveLegacyRole` service + controller + zod schema `z.enum(["SEEKER","PROVIDER"])`
- [ ] Enrich `publicUser` / me responses with resolution flags
- [ ] Update `hostOnly` to accept `HOST` and `PROVIDER` (BOTH excluded by gate)
- [ ] Run server unit/integration tests for auth + host routes

## Task 3: Signup / Google accept only SEEKER|PROVIDER

**Files:** `validation.ts`, `email-otp.ts`, `EmailOtpPending`, auth controller types, related tests

- [ ] Change signup + google-complete schemas to `z.enum(["SEEKER","PROVIDER"])`
- [ ] Expand pending OTP model enum to include new + legacy values during transition
- [ ] Remove BOTH creation paths; update email-otp tests (delete “creates BOTH” cases; add SEEKER/PROVIDER)
- [ ] Keep reading existing DRIVER/HOST/BOTH users

## Task 4: Seed + E2E fixture updates

**Files:** `server/src/seed.ts`, e2e actor helpers / docs references

- [ ] Seed former BOTH demo as `PROVIDER` (or DRIVER→SEEKER / HOST→PROVIDER labels)
- [ ] Update e2e expectations for roles in actors if exposed
- [ ] Do **not** run production seed against live DB

## Task 5: Website auth + resolution UI + labels

**Files:** `client/src/context/auth.tsx`, signup / google-signup / signup-role, new resolve page, guards, footer/navbar `isHostRole`, settings labels, admin users filters

- [ ] Types: accept legacy + SEEKER/PROVIDER; treat resolution required
- [ ] Route guard: if BOTH → `/resolve-role` (name TBD); block host/seeker app shells
- [ ] UI: two choices, show recommendation badge for PROVIDER when `roleRecommendation === "PROVIDER"`, no default selection
- [ ] Call resolve endpoint; refresh session; navigate by role
- [ ] Replace BOTH from registration UI
- [ ] Update `isHostRole` → provider roles (`HOST`|`PROVIDER`) during transition
- [ ] Run client unit tests

## Task 6: Mobile auth + resolution screen

**Files:** `apps/mobile/src/types/auth.ts`, `api/auth.ts`, `services/session.ts`, `auth-context.tsx`, new `app/(auth)/resolve-role.tsx` (or under app group), layouts

- [ ] Parser accepts transition roles + resolution flags
- [ ] Session status `resolve-role` when signed-in user has `roleResolutionRequired`
- [ ] Screen: SEEKER / PROVIDER buttons; recommend PROVIDER visually when flagged; require tap
- [ ] Block `(app)` stack until resolved; mirror website
- [ ] Update signup + google-role pickers to SEEKER/PROVIDER only
- [ ] Update mobile auth tests

## Task 7: Mobile Provider navigation (Android drawer / iOS tabs)

**Files:** `android-drawer.tsx`, `(tabs)/_layout.tsx`, optional host tab layout, `settings.ts` helpers, profile

- [ ] Branch drawer items by `isProviderRole(user.role)` vs seeker (unchanged seeker items)
- [ ] Provider Android order: Dashboard, My Spaces, Bookings, Earnings, Profile, Settings, divider, Log out → real routes under `/(app)/host/*`, `/(app)/(tabs)/profile`, `/(app)/settings`
- [ ] iOS Provider: five tabs Dashboard / Parkings / Earnings / My Spaces / Profile (Parkings → `host/bookings`); Settings+Logout via Profile
- [ ] Seeker nav unchanged
- [ ] Update `android-navigation` / navigation tests

## Task 8: Profile → Activity (reviews received)

**Files:** `apps/mobile/src/api/host.ts` (+ parser), `profile.tsx` or `host/activity` section, reuse seeker UI primitives

- [ ] Client for `GET /host/reviews`
- [ ] Activity section: average from real ratings, list comments, space titles; loading/empty/error
- [ ] No Reviews nav item on drawer/tabs
- [ ] Do not alter submit/pending review workflow at `/(app)/reviews`

## Task 9: Controlled migration scripts (no execute)

**Files:** scripts listed above + short `docs/superpowers/specs` note or script `--help`

- [ ] Implement dry-run preflight + rename + rollback-rename
- [ ] Document exact approval command lines in script headers
- [ ] Run dry-run locally against configured DB **read-only** (no `--execute`) and capture counts for the report

## Task 10: Verification matrix

- [ ] Server `typecheck` + unit tests
- [ ] Mobile `typecheck` + unit tests + `expo config` validation
- [ ] Client typecheck + unit tests
- [ ] Targeted auth/role tests; note E2E needs seed role updates
- [ ] Report: files changed, what still needs device testing, **no** production writes performed

## Task 11: Post-approval production steps (DO NOT RUN NOW)

Only after explicit approval, in order:

1. Deploy API with transition enum + resolve endpoint + gate (clients can be staggered if old clients still send DRIVER/HOST for signup—prefer deploy API first with new signup enums and updated clients together).
2. Confirm BOTH users can resolve in-app.
3. Run preflight `--require-both-zero`.
4. Run rename `--execute`.
5. Deploy enum-tighten build removing DRIVER/HOST/BOTH from account `ROLES`.
6. Verify ADMIN untouched; review authorRole still DRIVER/HOST.

---

## Rollback strategy (summary)

1. **Before any DB write:** revert code deploy.  
2. **After BOTH resolutions:** avoid reverse; emergency manual `BOTH` only if unresolved product bug and before rename.  
3. **After rename:** `migrate-roles-rollback-rename.mjs --execute` then redeploy transition build.  
4. **After enum tighten:** redeploy transition `ROLES` array before any reverse rename.

## Out of scope until approved

- Executing `--execute` migrations  
- Commit / push / deploy / EAS  
- Renaming review `authorRole`  
- Changing AdminAccount / marketplace ADMIN users  
