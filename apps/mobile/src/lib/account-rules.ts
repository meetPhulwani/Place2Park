export const PASSWORD_MESSAGE =
  "Use at least 8 characters with one uppercase letter, one number, and one special character.";

export const PASSWORD_MISMATCH_MESSAGE = "Passwords do not match.";

export const RESET_SENT_MESSAGE =
  "If an account exists for that email, we sent reset instructions. The message does not confirm that the address is registered.";

/** Live checklist items — same rules as website + server passwordIssue. */
export const PASSWORD_REQUIREMENTS = [
  { id: "length", label: "At least 8 characters", test: (password: string) => password.length >= 8 && password.length <= 100 },
  { id: "upper", label: "One uppercase letter", test: (password: string) => /[A-Z]/.test(password) },
  { id: "digit", label: "One number", test: (password: string) => /\d/.test(password) },
  { id: "special", label: "One special character", test: (password: string) => /[^A-Za-z0-9\s]/.test(password) },
] as const;

export type PasswordRequirementId = (typeof PASSWORD_REQUIREMENTS)[number]["id"];

export function passwordRequirementStatus(password: string): Record<PasswordRequirementId, boolean> {
  return {
    length: PASSWORD_REQUIREMENTS[0].test(password),
    upper: PASSWORD_REQUIREMENTS[1].test(password),
    digit: PASSWORD_REQUIREMENTS[2].test(password),
    special: PASSWORD_REQUIREMENTS[3].test(password),
  };
}

/** Same rule the API enforces in passwordIssue. */
export function passwordIssue(password: string): string | null {
  const status = passwordRequirementStatus(password);
  if (!status.length || !status.upper || !status.digit || !status.special) return PASSWORD_MESSAGE;
  return null;
}

export function confirmPasswordIssue(password: string, confirmPassword: string): string | null {
  if (password !== confirmPassword) return PASSWORD_MISMATCH_MESSAGE;
  return null;
}

export function emailIssue(email: string): string | null {
  const value = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || value.length > 254) return "Enter a valid email.";
  return null;
}

/** Indian mobiles, stored as +91 and 10 digits starting 6-9. Matches the API. */
export function normalizeIndianMobile(input: string): string | null {
  const digits = String(input ?? "").replace(/\D/g, "");
  let local = digits;
  if (digits.length === 12 && digits.startsWith("91")) local = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) local = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return `+91${local}`;
}

export function phoneIssue(input: string): string | null {
  return normalizeIndianMobile(input) ? null : "Enter a valid 10-digit mobile number.";
}

export function loginIssues(email: string, password: string) {
  return {
    email: emailIssue(email),
    password: password.length === 0 ? "Enter your password." : password.length > 100 ? "Password must be 100 characters or fewer." : null,
  };
}

export function signupIssues(input: {
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
  phone: string;
  acceptTerms?: boolean;
  acceptPrivacy?: boolean;
}) {
  const name = input.name.trim();
  const confirm =
    input.confirmPassword === undefined ? null : confirmPasswordIssue(input.password, input.confirmPassword);
  return {
    name: name.length >= 2 && name.length <= 80 ? null : "Enter your name.",
    email: emailIssue(input.email),
    password: passwordIssue(input.password),
    confirmPassword: confirm,
    phone: phoneIssue(input.phone),
    acceptTerms: input.acceptTerms === true ? null : "Accept the Terms & Conditions.",
    acceptPrivacy: input.acceptPrivacy === true ? null : "Acknowledge the Privacy Policy.",
  };
}

export function signupPasswordsReady(password: string, confirmPassword: string) {
  return passwordIssue(password) === null && confirmPasswordIssue(password, confirmPassword) === null;
}

export function resetIssues(token: string, password: string) {
  const trimmed = token.trim();
  return {
    token: trimmed.length >= 20 && trimmed.length <= 200 ? null : "Enter the reset token from the email.",
    password: passwordIssue(password),
  };
}
