export const ALLOWED_DURATIONS_MINS = [60, 120, 180, 240, 360, 480, 720, 1440] as const;
export const MAX_ADVANCE_DAYS = 30;
export const PAST_GRACE_MS = 5 * 60 * 1000;
export const HOLD_MINUTES = 12;
export const CANCELLATION_POLICY =
  "You can cancel a pending hold or a confirmed booking before it starts. A refund is shown only when the server reports one.";

export type VehicleCode = "CAR" | "BIKE";
export type BookingStatus = "PENDING" | "CONFIRMED" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "EXPIRED";
export type BookingScope = "upcoming" | "past" | "cancelled";

export interface PriceBreakdown {
  parkingFee: number;
  driverFee: number;
  total: number;
  hostCommission: number;
  hostEarning: number;
  durationMins: number;
}

export interface AvailabilityQuote extends PriceBreakdown {
  available: boolean;
  message: string | null;
  error: string | null;
  start: string;
}

export interface SavedVehicle {
  id: string;
  type: VehicleCode;
  plate: string;
  make: string;
  model: string;
  isDefault?: boolean;
}

export interface BookingSummary {
  id: string;
  code: string;
  status: BookingStatus;
  start: string;
  end: string;
  durationMins: number;
  vehicleType: string;
  vehiclePlate: string;
  expiresAt: string | null;
  parkingFee: number;
  driverFee: number;
  total: number;
  hostCommission: number;
  hostEarning: number;
  spaceId: string;
  title: string;
  area: string;
  imageUrl: string | null;
}

export interface BookingPage {
  bookings: BookingSummary[];
  page: number;
  hasMore: boolean;
  total: number;
}

export interface BookingDetail extends BookingSummary {
  address: string;
  instructions: string;
  accessCode: string;
  hostName: string;
  images: { url: string; alt: string }[];
  paymentStatus: string | null;
  refundStatus: string | null;
  revealExactLocation: boolean;
}

export interface CreatedBooking {
  bookingId: string;
  bookingCode: string;
  status: string;
  paymentStatus: string;
  breakdown: PriceBreakdown;
}

const STATUSES = new Set<BookingStatus>(["PENDING", "CONFIRMED", "ACTIVE", "COMPLETED", "CANCELLED", "EXPIRED"]);

export function durationChoices(minDurationMins: number, maxDurationMins: number): number[] {
  return ALLOWED_DURATIONS_MINS.filter((duration) => duration >= minDurationMins && duration <= maxDurationMins);
}

export function formatDuration(minutes: number): string {
  if (minutes === 60) return "1 hour";
  if (minutes % 60 === 0 && minutes < 1440) return `${minutes / 60} hours`;
  if (minutes === 1440) return "24 hours";
  return `${minutes} minutes`;
}

export function dateChoices(now = new Date()): string[] {
  const dates: string[] = [];
  for (let day = 0; day < MAX_ADVANCE_DAYS; day += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
    dates.push(ymd(date));
  }
  return dates;
}

export function timeChoices(): string[] {
  const times: string[] = [];
  for (let minute = 0; minute < 24 * 60; minute += 30) {
    const hours = Math.floor(minute / 60);
    const mins = minute % 60;
    times.push(`${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`);
  }
  return times;
}

export function startFrom(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  if (month == null || day == null || hour == null || minute == null) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const start = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (Number.isNaN(start.getTime())) return null;
  if (ymd(start) !== date) return null;
  return start;
}

export function bookingSelectionIssue(input: {
  start: Date | null;
  durationMins: number;
  minDurationMins: number;
  maxDurationMins: number;
  vehicleType: VehicleCode | null;
  allowedVehicles: VehicleCode[];
  plate: string;
  now?: Date;
}): string | null {
  const now = input.now ?? new Date();
  if (!input.start) return "Choose a valid date and start time.";
  if (!(ALLOWED_DURATIONS_MINS as readonly number[]).includes(input.durationMins)) {
    return "That duration isn't available. Choose one of the listed durations.";
  }
  if (input.durationMins < input.minDurationMins) return "This space requires a longer minimum booking.";
  if (input.durationMins > input.maxDurationMins) return "This space doesn't allow bookings that long.";
  const end = new Date(input.start.getTime() + input.durationMins * 60_000);
  if (end.getTime() <= input.start.getTime()) return "The end time must be after the start time.";
  if (input.start.getTime() < now.getTime() - PAST_GRACE_MS) return "The start time is in the past.";
  if (input.start.getTime() > now.getTime() + MAX_ADVANCE_DAYS * 86_400_000) {
    return `Bookings can be made up to ${MAX_ADVANCE_DAYS} days in advance.`;
  }
  if (!input.vehicleType || !input.allowedVehicles.includes(input.vehicleType)) {
    return "This listing doesn't accept that vehicle.";
  }
  const plate = input.plate.trim();
  if (plate.length < 4) return "Enter the vehicle number.";
  if (plate.length > 15) return "The vehicle number must be 15 characters or fewer.";
  return null;
}

export function quoteMatchesSelection(quote: AvailabilityQuote | null, start: Date | null, durationMins: number): boolean {
  if (!quote || !start) return false;
  return quote.start === start.toISOString() && quote.durationMins === durationMins;
}

/** Server amounts win. A client estimate is never displayed. */
export function displayedBreakdown(quote: PriceBreakdown, clientEstimate: number | null): PriceBreakdown {
  void clientEstimate;
  return quote;
}

export function holdExpired(status: string, expiresAt: string | null, now = new Date()): boolean {
  if (status === "EXPIRED") return true;
  if (status !== "PENDING" || !expiresAt) return false;
  const expiry = new Date(expiresAt);
  return !Number.isNaN(expiry.getTime()) && expiry.getTime() <= now.getTime();
}

export function canCancelBooking(status: string, start: string, now = new Date()): boolean {
  if (status === "PENDING") return true;
  if (status !== "CONFIRMED") return false;
  const begins = new Date(start);
  return !Number.isNaN(begins.getTime()) && begins.getTime() > now.getTime();
}

export function refundResultMessage(refunded: boolean, refundStatus: string | null): string {
  if (refunded && refundStatus === "PROCESSED") return "The server reported the refund as processed.";
  if (refunded && refundStatus === "PENDING") return "The server reported the refund as pending.";
  if (refundStatus === "FAILED") return "The server reported the refund as failed.";
  return "The server did not report a refund.";
}

export function accessCodeForDisplay(status: string, accessCode: string): string {
  if (!["CONFIRMED", "ACTIVE", "COMPLETED"].includes(status)) return "";
  return accessCode;
}

export function parseQuote(value: unknown, start: string): AvailabilityQuote | null {
  if (!isRecord(value) || !isRecord(value.quote)) return null;
  const quote = value.quote;
  const parkingFee = paise(quote.parkingFee);
  const driverFee = paise(quote.platformFee);
  const total = paise(quote.total);
  const hostCommission = paise(quote.hostCommission);
  const hostEarning = paise(quote.hostEarning);
  const durationMins = quote.durationMins;
  if (
    parkingFee == null ||
    driverFee == null ||
    total == null ||
    hostCommission == null ||
    hostEarning == null ||
    typeof durationMins !== "number" ||
    typeof value.available !== "boolean"
  ) {
    return null;
  }
  return {
    available: value.available,
    message: typeof value.message === "string" ? value.message : null,
    error: typeof value.error === "string" ? value.error : null,
    start,
    parkingFee,
    driverFee,
    total,
    hostCommission,
    hostEarning,
    durationMins,
  };
}

export function parseVehicles(value: unknown): SavedVehicle[] {
  if (!isRecord(value) || !Array.isArray(value.vehicles)) return [];
  return value.vehicles.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== "string") return [];
    if (item.type !== "CAR" && item.type !== "BIKE") return [];
    if (typeof item.plate !== "string" || item.plate.trim().length < 4) return [];
    return [
      {
        id: item.id,
        type: item.type,
        plate: item.plate.trim(),
        make: text(item.make),
        model: text(item.model),
        ...(item.isDefault === true ? { isDefault: true } : {}),
      },
    ];
  });
}

export function parseCreatedBooking(value: unknown): CreatedBooking | null {
  if (!isRecord(value) || typeof value.bookingId !== "string" || typeof value.bookingCode !== "string") return null;
  const parkingFee = paise(value.parkingFee);
  const driverFee = paise(value.platformFee);
  const total = paise(value.total);
  const hostCommission = paise(value.hostCommission);
  const hostEarning = paise(value.hostEarning);
  if (parkingFee == null || driverFee == null || total == null || hostCommission == null || hostEarning == null) return null;
  return {
    bookingId: value.bookingId,
    bookingCode: value.bookingCode,
    status: text(value.status) || "PENDING",
    paymentStatus: text(value.paymentStatus) || "PAYMENT_PENDING",
    breakdown: { parkingFee, driverFee, total, hostCommission, hostEarning, durationMins: 0 },
  };
}

export function parseBookingPage(value: unknown): BookingPage {
  if (!isRecord(value) || !Array.isArray(value.bookings)) return { bookings: [], page: 1, hasMore: false, total: 0 };
  return {
    bookings: value.bookings.flatMap((item) => {
      const parsed = parseSummary(item);
      return parsed ? [parsed] : [];
    }),
    page: typeof value.page === "number" ? value.page : 1,
    hasMore: value.hasMore === true,
    total: typeof value.total === "number" ? value.total : 0,
  };
}

export function parseBookingDetail(value: unknown): BookingDetail | null {
  if (!isRecord(value) || !isRecord(value.booking)) return null;
  const summary = parseSummary(value.booking);
  if (!summary) return null;
  const reveal = value.revealExactLocation === true;
  const space = isRecord(value.booking.spaceId) ? value.booking.spaceId : null;
  const host = isRecord(value.booking.hostId) ? value.booking.hostId : null;
  const payment = isRecord(value.payment) ? value.payment : null;
  const images = space && Array.isArray(space.images)
    ? space.images.flatMap((image) => {
        if (!isRecord(image) || typeof image.url !== "string" || !image.url) return [];
        return [{ url: image.url, alt: text(image.alt) }];
      })
    : [];
  return {
    ...summary,
    address: reveal && space ? text(space.formattedAddress) || text(space.address) : "",
    instructions: reveal && space ? text(space.accessInstructions) : "",
    accessCode: accessCodeForDisplay(summary.status, text(value.booking.accessCode)),
    hostName: host && typeof host.name === "string" && host.name ? host.name : "Place2Park host",
    images: images.length > 0 ? images : summary.imageUrl ? [{ url: summary.imageUrl, alt: summary.title }] : [],
    paymentStatus: payment && typeof payment.status === "string" ? payment.status : null,
    refundStatus: payment && typeof payment.refundStatus === "string" ? payment.refundStatus : null,
    revealExactLocation: reveal,
  };
}

function parseSummary(value: unknown): BookingSummary | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  if (!STATUSES.has(value.status as BookingStatus)) return null;
  if (typeof value.start !== "string" || typeof value.end !== "string") return null;
  const parkingFee = paise(value.baseAmount);
  const driverFee = paise(value.serviceFee);
  const total = paise(value.totalAmount);
  const hostCommission = paise(value.platformFee);
  const hostEarning = paise(value.hostEarning);
  if (parkingFee == null || driverFee == null || total == null || hostCommission == null || hostEarning == null) return null;
  const space = isRecord(value.spaceId) ? value.spaceId : null;
  const image = space && Array.isArray(space.images) ? space.images.find((item) => isRecord(item) && typeof item.url === "string") : null;
  return {
    id: value.id,
    code: text(value.code) || text(value.bookingCode),
    status: value.status as BookingStatus,
    start: value.start,
    end: value.end,
    durationMins: typeof value.durationMins === "number" ? value.durationMins : 0,
    vehicleType: text(value.vehicleType),
    vehiclePlate: text(value.vehiclePlate),
    expiresAt: typeof value.expiresAt === "string" ? value.expiresAt : null,
    parkingFee,
    driverFee,
    total,
    hostCommission,
    hostEarning,
    spaceId: space && typeof space.id === "string" ? space.id : text(value.spaceId),
    title: space ? text(space.title) : "Parking",
    area: space ? [text(space.area), text(space.city)].filter(Boolean).join(", ") : "",
    imageUrl: image && isRecord(image) && typeof image.url === "string" ? image.url : null,
  };
}

function ymd(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function paise(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
