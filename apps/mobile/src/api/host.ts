import type { ApiClient } from "./client";
import {
  parseBlockedSlots,
  parseHostBookings,
  parseHostEarnings,
  parseHostListings,
  parseHostOverview,
  parseHostReviews,
  type HostBooking,
  type HostEarnings,
  type HostListing,
  type HostOverview,
  type HostReview,
} from "../lib/marketplace";

export function fetchHostOverview(client: ApiClient) {
  return client.request<unknown>("/host/overview").then(parseHostOverview);
}

export function fetchHostListings(client: ApiClient) {
  return client.request<unknown>("/host/listings").then(parseHostListings);
}

export function createHostListing(client: ApiClient, body: Record<string, unknown>) {
  return client.request<unknown>("/host/listings", { method: "POST", body });
}

export function updateHostListing(client: ApiClient, id: string, body: Record<string, unknown>) {
  return client.request<unknown>(`/host/listings/${id}`, { method: "PUT", body });
}

export function setListingStatus(client: ApiClient, id: string, action: "pause" | "activate" | "submit" | "delete") {
  return client.request<unknown>(`/host/listings/${id}/status`, { method: "POST", body: { action } });
}

export function fetchHostBookings(client: ApiClient, status?: string): Promise<HostBooking[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return client.request<unknown>(`/host/bookings${query}`).then(parseHostBookings);
}

export function checkVehicle(client: ApiClient, id: string, decision: "MATCH" | "MISMATCH_DECLINED" | "MISMATCH_OVERRIDE", acknowledgement?: string) {
  return client.request<unknown>(`/host/bookings/${id}/vehicle-check`, { method: "POST", body: { decision, acknowledgement } });
}

export function submitArrivalCode(client: ApiClient, id: string, code: string) {
  return client.request<unknown>(`/host/bookings/${id}/access-code`, { method: "POST", body: { code } });
}

export function fetchHostEarnings(client: ApiClient): Promise<HostEarnings> {
  return client.request<unknown>("/host/earnings").then(parseHostEarnings);
}

export function fetchHostReviews(client: ApiClient): Promise<HostReview[]> {
  return client.request<unknown>("/host/reviews").then(parseHostReviews);
}

export function requestPayout(client: ApiClient) {
  return client.request<unknown>("/host/payouts/request", { method: "POST", body: {} });
}

export function fetchHostCalendar(client: ApiClient, spaceId: string) {
  const query = spaceId ? `?spaceId=${encodeURIComponent(spaceId)}` : "";
  return client.request<unknown>(`/host/calendar${query}`).then(parseBlockedSlots);
}

export function blockSlot(client: ApiClient, body: { spaceId: string; start: string; end: string; reason: string }) {
  return client.request<unknown>("/host/calendar/block", { method: "POST", body });
}

export function unblockSlot(client: ApiClient, id: string) {
  return client.request<unknown>(`/host/calendar/block/${id}`, { method: "DELETE" });
}

export function becomeHost(client: ApiClient) {
  return client.request<unknown>("/users/me/become-host", { method: "POST", body: {} });
}

export type { HostListing, HostOverview, HostReview };
