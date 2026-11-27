import type { ApiClient } from "./client";
import {
  parseBookingDetail,
  parseBookingPage,
  parseCreatedBooking,
  parseQuote,
  parseVehicles,
  type BookingDetail,
  type BookingPage,
  type BookingScope,
  type CreatedBooking,
  type AvailabilityQuote,
  type SavedVehicle,
  type VehicleCode,
} from "../lib/booking";

export async function fetchQuote(
  client: ApiClient,
  spaceId: string,
  start: string,
  durationMins: number,
  signal?: AbortSignal
): Promise<AvailabilityQuote> {
  const params = new URLSearchParams({ start, durationMins: String(durationMins) });
  const data = await client.request<unknown>(`/parking/${encodeURIComponent(spaceId)}/quote?${params.toString()}`, { signal });
  const quote = parseQuote(data, start);
  if (!quote) throw new Error("The price quote could not be read.");
  return quote;
}

export async function createBooking(
  client: ApiClient,
  input: { spaceId: string; start: string; durationMins: number; vehicleType: VehicleCode; vehiclePlate: string }
): Promise<CreatedBooking> {
  const data = await client.request<unknown>("/bookings", {
    method: "POST",
    body: {
      spaceId: input.spaceId,
      start: input.start,
      durationMins: input.durationMins,
      vehicleType: input.vehicleType,
      vehiclePlate: input.vehiclePlate,
    },
  });
  const created = parseCreatedBooking(data);
  if (!created) throw new Error("The booking response was incomplete.");
  return created;
}

export async function listBookings(client: ApiClient, scope: BookingScope, page: number, signal?: AbortSignal): Promise<BookingPage> {
  const params = new URLSearchParams({ scope, page: String(page) });
  const data = await client.request<unknown>(`/bookings?${params.toString()}`, { signal });
  return parseBookingPage(data);
}

export async function fetchBooking(client: ApiClient, id: string, signal?: AbortSignal): Promise<BookingDetail> {
  const data = await client.request<unknown>(`/bookings/${encodeURIComponent(id)}`, { signal });
  const booking = parseBookingDetail(data);
  if (!booking) throw new Error("This booking could not be read.");
  return booking;
}

export async function cancelBooking(client: ApiClient, id: string): Promise<{ refunded: boolean; refundStatus: string | null }> {
  const data = await client.request<unknown>(`/bookings/${encodeURIComponent(id)}/cancel`, { method: "POST", body: {} });
  if (typeof data !== "object" || data === null) throw new Error("The cancellation response was incomplete.");
  const payload = data as { refunded?: unknown; refundStatus?: unknown };
  return {
    refunded: payload.refunded === true,
    refundStatus: typeof payload.refundStatus === "string" ? payload.refundStatus : null,
  };
}

export async function listVehicles(client: ApiClient, signal?: AbortSignal): Promise<SavedVehicle[]> {
  const data = await client.request<unknown>("/users/me/vehicles", { signal });
  return parseVehicles(data);
}

export async function removeVehicle(client: ApiClient, id: string) {
  await client.request(`/users/me/vehicles/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function addVehicle(
  client: ApiClient,
  input: { type: VehicleCode; plate: string; make?: string; model?: string }
): Promise<void> {
  await client.request("/users/me/vehicles", {
    method: "POST",
    body: { type: input.type, plate: input.plate.trim(), make: input.make ?? "", model: input.model ?? "" },
  });
}
