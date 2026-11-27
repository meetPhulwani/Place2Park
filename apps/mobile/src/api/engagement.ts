import type { ApiClient } from "./client";
import { parseFaqs, parseNotifications, parsePendingReviews, parseSupportCase, parseSupportCases } from "../lib/marketplace";

export function fetchPendingReviews(client: ApiClient) {
  return client.request<unknown>("/reviews/pending").then(parsePendingReviews);
}

export function submitReview(client: ApiClient, body: { bookingId: string; rating: number; comment: string }) {
  return client.request<unknown>("/reviews", { method: "POST", body });
}

export function skipReview(client: ApiClient, id: string) {
  return client.request<unknown>(`/reviews/pending/${id}/skip`, { method: "POST", body: {} });
}

export function fetchNotifications(client: ApiClient) {
  return client.request<unknown>("/notifications").then(parseNotifications);
}

export function fetchFaqs(client: ApiClient) {
  return client.request<unknown>("/faqs").then(parseFaqs);
}

export function fetchSupportCases(client: ApiClient) {
  return client.request<unknown>("/support/mine").then(parseSupportCases);
}

export function fetchSupportCase(client: ApiClient, kind: string, id: string) {
  return client.request<unknown>(`/support/cases/${kind}/${id}`).then(parseSupportCase);
}

export function sendFaqFeedback(client: ApiClient, id: string, helpful: boolean) {
  return client.request<unknown>(`/faqs/${id}/feedback`, { method: "POST", body: { helpful } });
}

export function reportListing(client: ApiClient, body: { spaceId: string; reason: string; details: string }) {
  return client.request<unknown>("/reports", { method: "POST", body });
}

export function createSupportTicket(client: ApiClient, body: { category: string; subject: string; description: string; bookingId?: string }) {
  return client.request<unknown>("/support/tickets", { method: "POST", body });
}

export function reportBooking(client: ApiClient, body: { bookingId: string; category: string; description: string }) {
  return client.request<unknown>("/support/reports", { method: "POST", body });
}

export function replyToCase(client: ApiClient, kind: string, id: string, body: string) {
  return client.request<unknown>(`/support/cases/${kind}/${id}/messages`, { method: "POST", body: { body } });
}

export function saveNotificationPrefs(client: ApiClient, notifications: { email: Record<string, boolean>; inApp: Record<string, boolean> }) {
  return client.request<unknown>("/account/notifications", { method: "PUT", body: notifications });
}

export function fetchAccountSettings(client: ApiClient) {
  return client.request<{ notifications?: { email?: Record<string, boolean>; inApp?: Record<string, boolean> } }>("/account/settings");
}

export function registerPushToken(client: ApiClient, token: string, platform: "android" | "ios") {
  return client.request<unknown>("/account/push-token", { method: "POST", body: { token, platform } });
}
