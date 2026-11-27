import { OAuth2Client } from "google-auth-library";
import { timeouts } from "../config/timeouts.js";
import { withTimeout } from "../utils/async.js";
import { retryOperation } from "../utils/retry.js";

/** Unique non-empty Google OAuth client IDs allowed as ID-token audiences. */
export function googleIdTokenAudiences(ids: {
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
}): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of [ids.webClientId, ids.iosClientId, ids.androidClientId]) {
    const id = String(value ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * Checks a Google ID token.
 * Native mobile tokens often use the iOS/Android client ID as `aud`; pass every
 * client ID the app can issue so verification matches Expo Google Sign-In.
 */
export async function verifyGoogleIdToken(credential: string, audience: string | string[]) {
  const audiences = (Array.isArray(audience) ? audience : [audience]).map((item) => String(item ?? "").trim()).filter(Boolean);
  if (audiences.length === 0) {
    throw new Error("Google ID token audience is not configured.");
  }
  const client = new OAuth2Client(audiences[0]);
  const audienceOption = audiences.length === 1 ? audiences[0]! : audiences;
  return retryOperation(
    () =>
      withTimeout(
        client.verifyIdToken({ idToken: credential, audience: audienceOption }),
        timeouts.googleMs,
        "timeout contacting Google"
      ),
    {
      service: "google",
      operation: "verifyIdToken",
      maxAttempts: timeouts.readAttempts,
      deadlineMs: timeouts.googleMs * timeouts.readAttempts + timeouts.retryMaxDelayMs,
      retryCategories: ["timeout", "transient_network", "server", "rate_limited"],
    }
  );
}
