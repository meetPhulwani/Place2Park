import { ApiRequestError } from "../api/client";

const CONFIG_HINT =
  /EXPO_PUBLIC_[A-Z0-9_]+|GOOGLE_CLIENT|client id|dependency|package\.json|node_modules|eas\.json|process\.env/i;
const RAW_VALIDATION_HINT = /unrecognized keys?|unrecognized key\(s\)|invalid literal value|expected true/i;

function logTechnical(err: unknown) {
  const dev = (globalThis as { __DEV__?: boolean }).__DEV__ === true;
  if (!dev) return;
  const message = err instanceof Error ? err.message : String(err);
  console.warn("[place2park] technical", message);
}

function friendlyValidationMessage(message: string): string | null {
  if (/unrecognized keys?/i.test(message) || /unrecognized key\(s\)/i.test(message)) {
    return "Registration could not be completed. Please update the app and try again.";
  }
  if (/acceptTerms|acceptPrivacy|expected true/i.test(message) && /literal|invalid/i.test(message)) {
    return "Accept the Terms & Conditions and acknowledge the Privacy Policy.";
  }
  return null;
}

/** Strip env/dependency names from any user-visible auth or config error. */
export function sanitizeUserFacingError(err: unknown, fallback: string): string {
  if (err instanceof ApiRequestError) {
    if (CONFIG_HINT.test(err.message) || RAW_VALIDATION_HINT.test(err.message)) {
      logTechnical(err);
      return friendlyValidationMessage(err.message) ?? fallback;
    }
    return err.message;
  }
  if (err instanceof Error) {
    if (CONFIG_HINT.test(err.message) || RAW_VALIDATION_HINT.test(err.message)) {
      logTechnical(err);
      return friendlyValidationMessage(err.message) ?? fallback;
    }
  }
  return fallback;
}

/** Login / auth screen copy. Never surfaces env var names, secrets, or raw Zod text. */
export function loginFailureMessage(err: unknown): string {
  if (err instanceof ApiRequestError) {
    const friendly = friendlyValidationMessage(err.message);
    if (friendly) {
      logTechnical(err);
      return friendly;
    }
    if (CONFIG_HINT.test(err.message)) {
      logTechnical(err);
      return "Can't reach the server. Please try again in a moment.";
    }
    return err.message;
  }
  if (err instanceof Error) {
    const friendly = friendlyValidationMessage(err.message);
    if (friendly) {
      logTechnical(err);
      return friendly;
    }
    if (CONFIG_HINT.test(err.message)) {
      logTechnical(err);
      return "Can't reach the server. Please try again in a moment.";
    }
  }
  return "Something went wrong. Please try again.";
}

export function googleSignInUnavailableMessage(reason: "missing-config" | "expo-go") {
  if (reason === "expo-go") {
    return "Google sign-in is available in the Place2Park app, not in Expo Go.";
  }
  return "Google sign-in is temporarily unavailable. Please use email and password.";
}

export function mapsUnavailableMessage() {
  return "Maps are temporarily unavailable on this build. You can still browse parking in the list.";
}
