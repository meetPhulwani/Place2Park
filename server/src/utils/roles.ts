import { ACCOUNT_ROLES, LEGACY_ACCOUNT_ROLES, SIGNUP_ROLES, type AccountRole, type SignupRole } from "./constants.js";

/** Provider listing / earnings (legacy HOST authorized until DB migration). */
const PROVIDER_ROLES = new Set<string>(["PROVIDER", "HOST", "ADMIN"]);
/** Seeker booking-side checks (legacy DRIVER until migration). */
const SEEKER_ROLES = new Set<string>(["SEEKER", "DRIVER"]);
const SIGNUP = new Set<string>(SIGNUP_ROLES);
const CANONICAL = new Set<string>(ACCOUNT_ROLES);
const LEGACY = new Set<string>(LEGACY_ACCOUNT_ROLES);

/** Express `authorize(...)` list for provider-only routes during transition. */
export const PROVIDER_AUTH_ROLES = ["PROVIDER", "HOST", "ADMIN"] as const;

export function isProviderRole(role: string | undefined | null) {
  return typeof role === "string" && PROVIDER_ROLES.has(role);
}

export function isSeekerRole(role: string | undefined | null) {
  return typeof role === "string" && SEEKER_ROLES.has(role);
}

export function isSignupRole(role: string | undefined | null): role is SignupRole {
  return typeof role === "string" && SIGNUP.has(role);
}

export function isCanonicalAccountRole(role: string | undefined | null): role is AccountRole {
  return typeof role === "string" && CANONICAL.has(role);
}

export function isLegacyAccountRole(role: string | undefined | null) {
  return typeof role === "string" && LEGACY.has(role);
}

/** Display label for account settings / admin UI. */
export function accountRoleLabel(role: string | undefined | null) {
  if (role === "SEEKER" || role === "DRIVER") return "Seeker";
  if (role === "PROVIDER" || role === "HOST") return "Provider";
  if (role === "ADMIN") return "Administrator";
  return role || "Unknown";
}
