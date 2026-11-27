/** Canonical account roles after migration. Legacy DRIVER/HOST remain readable until DB migrate. */
export type AccountRole = "SEEKER" | "PROVIDER" | "ADMIN" | "DRIVER" | "HOST";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  status: string;
  phone?: string;
  image?: string;
  hostVerified?: boolean;
  createdAt?: string;
}

export interface EmailChallenge {
  purpose: "login" | "signup";
  pendingToken: string;
  maskedEmail: string;
  expiresAt: string;
  resendAvailableAt: string;
}

export interface GoogleRegistration {
  registrationToken: string;
  maskedEmail: string;
  expiresAt: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export type GoogleStart =
  | { kind: "email"; challenge: EmailChallenge }
  | { kind: "registration"; registration: GoogleRegistration };

export interface SignupInput {
  name: string;
  email: string;
  password: string;
  phone: string;
  role: "SEEKER" | "PROVIDER";
  acceptTerms: boolean;
  acceptPrivacy: boolean;
}
