function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

export function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function money(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function list(value: unknown, key: string) {
  const row = record(value);
  return row && Array.isArray(row[key]) ? row[key] : [];
}

export interface HostOverview {
  monthEarning: number;
  monthBookings: number;
  occupancyPct: number;
  activeListings: number;
  pendingListings: number;
  listingCount: number;
  upcoming: { id: string; title: string; start: string }[];
}

export function parseHostOverview(value: unknown): HostOverview {
  const row = record(value);
  const listings = row && Array.isArray(row.listings) ? row.listings : [];
  const upcoming = row && Array.isArray(row.upcoming) ? row.upcoming : [];
  return {
    monthEarning: money(row?.monthEarning),
    monthBookings: money(row?.monthBookings),
    occupancyPct: money(row?.occupancyPct),
    activeListings: money(row?.activeListings),
    pendingListings: money(row?.pendingListings),
    listingCount: listings.length,
    upcoming: upcoming.flatMap((item) => {
      const booking = record(item);
      if (!booking) return [];
      const space = record(booking.spaceId);
      return [{ id: text(booking.id || booking._id), title: text(space?.title) || "Parking", start: text(booking.start) }];
    }),
  };
}

export interface HostListing {
  id: string;
  title: string;
  status: string;
  area: string;
  city: string;
  locality: string;
  pricePerHour: number;
  upcomingBookings: number;
  rejectionReason: string;
  /** Cover / first listing photo URL for My Spaces cards. */
  imageUrl: string | null;
  vehicleTypes: string;
  covered: boolean;
  evCharging: boolean;
  cctv: boolean;
}

/** Prefer cover (lowest sortOrder) then first available image URL. */
export function hostListingCoverUrl(images: unknown): string | null {
  if (!Array.isArray(images) || images.length === 0) return null;
  const rows = images.flatMap((item) => {
    const row = record(item);
    const url = text(row?.url).trim();
    if (!row || !url) return [];
    const sortOrder = typeof row.sortOrder === "number" && Number.isFinite(row.sortOrder) ? row.sortOrder : Number.POSITIVE_INFINITY;
    return [{ url, sortOrder }];
  });
  if (rows.length === 0) return null;
  rows.sort((a, b) => a.sortOrder - b.sortOrder);
  return rows[0]?.url ?? null;
}

/** Host-facing labels for existing SPACE_STATUSES (backend enum). */
export function listingStatusLabel(status: string) {
  if (status === "PENDING_REVIEW") return "Pending Verification";
  if (status === "VERIFIED" || status === "ACTIVE") return "Published";
  if (status === "DRAFT") return "Draft";
  if (status === "REJECTED") return "Rejected";
  if (status === "PAUSED") return "Paused";
  if (status === "HIDDEN") return "Hidden";
  return status || "Unknown";
}

/** Prefer the Super Admin rejection reason when present. */
export function listingRejectionMessage(status: string, reason?: string | null) {
  if (status !== "REJECTED") return null;
  const detail = typeof reason === "string" ? reason.trim() : "";
  if (detail) return detail;
  return "This listing was not approved. Review the details and resubmit for verification.";
}

export function parseHostListings(value: unknown): HostListing[] {
  return list(value, "listings").flatMap((item) => {
    const row = record(item);
    const id = text(row?.id || row?._id);
    if (!row || !id) return [];
    const locality = text(row.locality) || text(row.area);
    return [{
      id,
      title: text(row.title) || "Listing",
      status: text(row.status),
      area: text(row.area),
      city: text(row.city),
      locality,
      pricePerHour: money(row.pricePerHour),
      upcomingBookings: money(row.upcomingBookings),
      rejectionReason: text(row.rejectionReason),
      imageUrl: hostListingCoverUrl(row.images),
      vehicleTypes: text(row.vehicleTypes) || "CAR",
      covered: row.covered === true,
      evCharging: row.evCharging === true,
      cctv: row.cctv === true,
    }];
  });
}

export interface HostBooking {
  id: string;
  code: string;
  status: string;
  start: string;
  end: string;
  vehicleType: string;
  vehiclePlate: string;
  title: string;
  driverName: string;
}

export function parseHostBookings(value: unknown): HostBooking[] {
  return list(value, "bookings").flatMap((item) => {
    const row = record(item);
    const id = text(row?.id || row?._id);
    if (!row || !id) return [];
    const space = record(row.spaceId);
    const driver = record(row.userId);
    return [{
      id,
      code: text(row.code),
      status: text(row.status),
      start: text(row.start),
      end: text(row.end),
      vehicleType: text(row.vehicleType),
      vehiclePlate: text(row.vehiclePlate),
      title: text(space?.title) || "Parking",
      driverName: text(driver?.name),
    }];
  });
}

export interface HostEarnings {
  gross: number;
  platformFees: number;
  net: number;
  upcoming: number;
  paid: number;
  pendingTransfer: number;
  eligible: number;
  accountLast4: string;
  verified: boolean;
  automaticTransfers: boolean;
}

export function parseHostEarnings(value: unknown): HostEarnings {
  const row = record(value);
  const profile = record(row?.payoutProfile);
  return {
    gross: money(row?.gross),
    platformFees: money(row?.platformFees),
    net: money(row?.calculatedCompleted),
    upcoming: money(row?.upcomingEarnings),
    paid: money(row?.paidAmount),
    pendingTransfer: money(row?.pendingTransferAmount),
    eligible: money(row?.eligibleAmount),
    accountLast4: text(profile?.accountLast4),
    verified: profile?.verified === true,
    automaticTransfers: row?.automaticTransfers === true,
  };
}

export interface PendingReview {
  id: string;
  bookingId: string;
  authorRole: string;
  spaceTitle: string;
  prompt: string;
  skipsRemaining: number;
  blocked: boolean;
}

export interface HostReview {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  authorName: string;
  spaceTitle: string;
}

/** Reviews drivers left on the provider's spaces (`GET /host/reviews`). */
export function parseHostReviews(value: unknown): HostReview[] {
  return list(value, "reviews").flatMap((item) => {
    const row = record(item);
    const id = text(row?.id || row?._id);
    if (!row || !id) return [];
    const user = record(row.userId);
    const space = record(row.spaceId);
    return [
      {
        id,
        rating: money(row.rating),
        comment: text(row.comment),
        createdAt: text(row.createdAt),
        authorName: text(user?.name) || "Driver",
        spaceTitle: text(space?.title) || "Parking",
      },
    ];
  });
}

export function parsePendingReviews(value: unknown): { blocked: boolean; skipsRemaining: number; requests: PendingReview[] } {
  const row = record(value);
  const skipsRemaining = money(row?.skipsRemaining);
  const blocked = row?.blocked === true;
  const requests = row && Array.isArray(row.requests) ? row.requests : [];
  return {
    blocked,
    skipsRemaining,
    requests: requests.flatMap((item) => {
      const request = record(item);
      if (!request || typeof request.id !== "string" || typeof request.bookingId !== "string") return [];
      return [{
        id: request.id,
        bookingId: request.bookingId,
        authorRole: text(request.authorRole),
        spaceTitle: text(request.spaceTitle) || "Parking",
        prompt: text(request.prompt),
        skipsRemaining,
        blocked,
      }];
    }),
  };
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

export function parseNotifications(value: unknown): AppNotification[] {
  return list(value, "notifications").flatMap((item) => {
    const row = record(item);
    const id = text(row?.id || row?._id);
    if (!row || !id) return [];
    return [{ id, title: text(row.title), body: text(row.body), createdAt: text(row.createdAt) }];
  });
}

export interface BlockedSlot {
  id: string;
  start: string;
  end: string;
  reason: string;
}

export function parseBlockedSlots(value: unknown): BlockedSlot[] {
  return list(value, "blocked").flatMap((item) => {
    const row = record(item);
    const id = text(row?.id || row?._id);
    if (!row || !id) return [];
    return [{ id, start: text(row.start), end: text(row.end), reason: text(row.reason) }];
  });
}

export interface SupportMessage {
  id: string;
  body: string;
  createdAt: string;
}

export interface SupportCaseDetail {
  id: string;
  kind: "USER_REPORT" | "SUPPORT";
  reference: string;
  subject: string;
  status: string;
  messages: SupportMessage[];
}

export function parseSupportCase(value: unknown): SupportCaseDetail | null {
  const row = record(value);
  if (!row || typeof row.id !== "string") return null;
  const messages = Array.isArray(row.messages) ? row.messages : [];
  return {
    id: row.id,
    kind: row.kind === "USER_REPORT" ? "USER_REPORT" : "SUPPORT",
    reference: text(row.reference),
    subject: text(row.subject) || text(row.type),
    status: text(row.status),
    messages: messages.flatMap((item) => {
      const message = record(item);
      const body = text(message?.body);
      const id = text(message?.id || message?._id);
      if (!message || !body || !id) return [];
      return [{ id, body, createdAt: text(message.createdAt) }];
    }),
  };
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export function parseFaqs(value: unknown): FaqItem[] {
  return list(value, "faqs").flatMap((item) => {
    const row = record(item);
    const id = text(row?.id || row?._id);
    if (!row || !id || !text(row.question)) return [];
    return [{ id, question: text(row.question), answer: text(row.answer) }];
  });
}

export interface SupportCase {
  id: string;
  kind: "USER_REPORT" | "SUPPORT";
  reference: string;
  subject: string;
  status: string;
  category: string;
}

export function parseSupportCases(value: unknown): SupportCase[] {
  return list(value, "cases").flatMap((item) => {
    const row = record(item);
    if (!row || typeof row.id !== "string") return [];
    const kind = row.kind === "USER_REPORT" ? "USER_REPORT" : "SUPPORT";
    return [{
      id: row.id,
      kind,
      reference: text(row.reference),
      subject: text(row.subject) || text(row.type),
      status: text(row.status),
      category: text(row.category),
    }];
  });
}
