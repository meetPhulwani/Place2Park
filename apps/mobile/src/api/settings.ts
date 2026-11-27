import type { ApiClient } from "./client";
import { ApiRequestError } from "./client";
import { apiBaseUrl } from "../constants/env";
import { uploadMultipartFile } from "../lib/native-upload";
import { prepareJpegUpload } from "../lib/prepare-image-upload";
import { secureTokenStore } from "../lib/secure-storage";
import { parseAccountSettings, parsePayoutDetails, parseProfile, type NotificationPrefs } from "../lib/settings";
import { assertUploadSuccess } from "../lib/upload-response";

function record(value: unknown, message: string) {
  if (typeof value !== "object" || value === null) throw new ApiRequestError(message, null);
  return value as Record<string, unknown>;
}

export function fetchAccountSettings(client: ApiClient) {
  return client.request<unknown>("/account/settings").then(parseAccountSettings);
}

export async function changeAccountPassword(client: ApiClient, input: { currentPassword: string; newPassword: string; confirmPassword: string }) {
  const data = record(await client.request<unknown>("/account/password", { method: "POST", body: input }), "Password update did not return a session.");
  if (typeof data.token !== "string" || data.token.length < 20) {
    throw new ApiRequestError("Password update did not return a session.", null);
  }
  return data.token;
}

export function revokeSessions(client: ApiClient) {
  return client.request<unknown>("/account/sessions/revoke", { method: "POST", body: {} });
}

export function saveNotificationPreferences(client: ApiClient, notifications: NotificationPrefs) {
  return client.request<unknown>("/account/notifications", { method: "PUT", body: notifications }).then((data) => {
    const body = record(data, "Notification preferences could not be read.");
    return parseAccountSettings({ notifications: body.notifications }).notifications;
  });
}

export function savePrivacyPreferences(client: ApiClient, privacy: { showPublicHostName: boolean; marketingEmail: boolean }) {
  return client.request<unknown>("/account/privacy", { method: "PUT", body: privacy });
}

export function exportAccountData(client: ApiClient) {
  return client.request<unknown>("/account/export");
}

export function deleteAccount(client: ApiClient, confirmation: string) {
  return client.request<unknown>("/account/delete", { method: "POST", body: { confirmation } });
}

export async function requestEmailChange(client: ApiClient, email: string) {
  const data = record(await client.request<unknown>("/account/email/request", { method: "POST", body: { email } }), "The email code could not be sent.");
  if (typeof data.pendingToken !== "string" || typeof data.maskedEmail !== "string") {
    throw new ApiRequestError("The email code could not be sent.", null);
  }
  return { pendingToken: data.pendingToken, maskedEmail: data.maskedEmail };
}

export function confirmEmailChange(client: ApiClient, pendingToken: string, otp: string) {
  return client.request<unknown>("/account/email/confirm", { method: "POST", body: { pendingToken, otp } });
}

export function fetchProfile(client: ApiClient) {
  return client.request<unknown>("/users/me/profile").then(parseProfile);
}

export function saveProfile(
  client: ApiClient,
  input: { name: string; phone: string; preferredVehicleType: "CAR" | "BIKE"; notifyEmail: boolean; notifyReminders: boolean }
) {
  return client.request<unknown>("/users/me/profile", { method: "PUT", body: input });
}

export function fetchPayoutDetails(client: ApiClient) {
  return client.request<unknown>("/payout-details").then(parsePayoutDetails);
}

export function savePayoutDetails(client: ApiClient, configured: boolean, body: Record<string, string>) {
  return client
    .request<unknown>(configured ? "/payout-details" : "/payout-details", { method: configured ? "PATCH" : "POST", body })
    .then(parsePayoutDetails);
}

export async function uploadAccountPhoto(file: { uri: string; name: string; type: string }) {
  const token = await secureTokenStore.get();
  if (!token) throw new ApiRequestError("Your session has expired. Please log in again.", 401);
  let prepared: { uri: string; name: string; type: string };
  try {
    prepared = await prepareJpegUpload(file.uri, "profile.jpg");
  } catch (error) {
    throw new ApiRequestError(
      error instanceof Error && error.message ? error.message : "Couldn't prepare that photo for upload.",
      null
    );
  }
  const result = await uploadMultipartFile({
    url: `${apiBaseUrl()}/account/photo`,
    fileUri: prepared.uri,
    fieldName: "file",
    fileName: prepared.name,
    mimeType: prepared.type,
    token,
  });
  const data = assertUploadSuccess(result);
  return { image: data.image ?? "" };
}

export function removeAccountPhoto(client: ApiClient) {
  return client.request<unknown>("/account/photo", { method: "DELETE" });
}
