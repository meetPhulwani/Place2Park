export function digitsOnly(value: string, length = 6): string {
  return value.replace(/\D/g, "").slice(0, length);
}

export const OTP_LENGTH = 6;

/** Result of applying a box/autofill/paste change to the central OTP string. */
export type OtpBoxChange = {
  code: string;
  focusIndex: number;
  /** True when the OS/paste supplied a multi-digit code (ignore racing single-digit events). */
  bulk: boolean;
};

/**
 * Applies text from one OTP box (or autofill/paste) onto the current code.
 * Multi-digit input always replaces the whole code so autofill cannot be
 * overwritten by per-box single-character events.
 */
export function applyOtpBoxChange(current: string, boxIndex: number, raw: string, length = OTP_LENGTH): OtpBoxChange {
  const incoming = digitsOnly(raw, length);
  if (incoming.length > 1) {
    return {
      code: incoming,
      focusIndex: Math.min(incoming.length, length - 1),
      bulk: true,
    };
  }
  const chars = digitsOnly(current, length).padEnd(length, " ").slice(0, length).split("");
  const index = Math.min(Math.max(boxIndex, 0), length - 1);
  chars[index] = incoming;
  const code = digitsOnly(chars.join(""), length);
  const focusIndex = incoming ? Math.min(index + 1, length - 1) : index;
  return { code, focusIndex, bulk: false };
}

/** Clears the previous digit and moves focus left when backspacing an empty box. */
export function applyOtpBackspace(current: string, boxIndex: number, length = OTP_LENGTH): OtpBoxChange | null {
  const chars = digitsOnly(current, length).padEnd(length, " ").slice(0, length).split("");
  const index = Math.min(Math.max(boxIndex, 0), length - 1);
  if (chars[index]?.trim()) return null;
  if (index <= 0) return null;
  chars[index - 1] = "";
  return {
    code: digitsOnly(chars.join(""), length),
    focusIndex: index - 1,
    bulk: false,
  };
}

export function resendWaitMs(resendAvailableAt: string, now = Date.now()): number {
  const at = Date.parse(resendAvailableAt);
  if (!Number.isFinite(at)) return 0;
  return Math.max(0, at - now);
}

export function isChallengeExpired(expiresAt: string, now = Date.now()): boolean {
  const at = Date.parse(expiresAt);
  return Number.isFinite(at) && at <= now;
}

export function formatWait(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${seconds}s`;
}
