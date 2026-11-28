import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  hostListingCoverUrl,
  listingRejectionMessage,
  listingStatusLabel,
  parseHostEarnings,
  parseHostListings,
  parseNotifications,
  parsePendingReviews,
  parseSupportCase,
} from "./marketplace.js";

describe("host earnings", () => {
  it("reads server totals and hides nothing that was not returned", () => {
    const earnings = parseHostEarnings({
      gross: 10000,
      platformFees: 1000,
      calculatedCompleted: 9000,
      upcomingEarnings: 2000,
      paidAmount: 0,
      automaticTransfers: false,
      payoutProfile: { accountLast4: "1098", verified: false },
    });
    assert.equal(earnings.net, 9000);
    assert.equal(earnings.platformFees, 1000);
    assert.equal(earnings.accountLast4, "1098");
    assert.equal(earnings.automaticTransfers, false);
  });
});

describe("notifications", () => {
  it("shows the title and body and leaves private booking data out", () => {
    const notes = parseNotifications({
      notifications: [{ id: "n1", title: "Payment received", body: "Your booking is confirmed.", data: { accessCode: "123456", address: "12 Private Lane", vehiclePlate: "MH01AB1234" } }],
    });
    const encoded = JSON.stringify(notes);
    assert.equal(notes[0]?.title, "Payment received");
    assert.equal(encoded.includes("123456"), false);
    assert.equal(encoded.includes("Private Lane"), false);
    assert.equal(encoded.includes("MH01AB1234"), false);
  });
});

describe("support cases", () => {
  it("keeps the public reply and drops fields the screen does not render", () => {
    const detail = parseSupportCase({
      id: "case1",
      kind: "SUPPORT",
      reference: "T-100",
      subject: "Gate code",
      status: "AWAITING_USER",
      accessCode: "654321",
      messages: [{ id: "m1", body: "Which booking code?", visibility: "PUBLIC", createdAt: "2026-11-21T00:00:00.000Z" }],
    });
    const encoded = JSON.stringify(detail);
    assert.equal(detail?.status, "AWAITING_USER");
    assert.equal(detail?.messages[0]?.body, "Which booking code?");
    assert.equal(encoded.includes("654321"), false);
  });
});

describe("pending reviews", () => {
  it("keeps the server skip allowance", () => {
    const pending = parsePendingReviews({
      skipsRemaining: 2,
      blocked: false,
      requests: [{ id: "r1", bookingId: "b1", authorRole: "DRIVER", spaceTitle: "Bandra", prompt: "How was it?" }],
    });
    assert.equal(pending.skipsRemaining, 2);
    assert.equal(pending.requests[0]?.bookingId, "b1");
  });
});

describe("listing status labels", () => {
  it("maps backend statuses for host-facing copy", () => {
    assert.equal(listingStatusLabel("PENDING_REVIEW"), "Pending Verification");
    assert.equal(listingStatusLabel("VERIFIED"), "Published");
    assert.equal(listingStatusLabel("ACTIVE"), "Published");
    assert.equal(listingStatusLabel("DRAFT"), "Draft");
    assert.equal(listingStatusLabel("REJECTED"), "Rejected");
    assert.match(listingRejectionMessage("REJECTED") ?? "", /not approved/);
    assert.equal(listingRejectionMessage("REJECTED", "Blurry photos"), "Blurry photos");
    assert.equal(listingRejectionMessage("PENDING_REVIEW"), null);
  });
});

describe("host listing cover image", () => {
  it("prefers the lowest sortOrder image then the first available url", () => {
    assert.equal(
      hostListingCoverUrl([
        { url: "https://cdn.example/second.jpg", sortOrder: 2 },
        { url: "https://cdn.example/cover.jpg", sortOrder: 0 },
        { url: "https://cdn.example/third.jpg", sortOrder: 1 },
      ]),
      "https://cdn.example/cover.jpg"
    );
    assert.equal(hostListingCoverUrl([{ url: "https://cdn.example/only.jpg" }]), "https://cdn.example/only.jpg");
    assert.equal(hostListingCoverUrl([{ alt: "missing" }, { url: "https://cdn.example/ok.jpg" }]), "https://cdn.example/ok.jpg");
    assert.equal(hostListingCoverUrl([]), null);
  });

  it("parses listing card fields including per-listing cover and amenities", () => {
    const listings = parseHostListings({
      listings: [
        {
          id: "l1",
          title: "Juhu bay",
          status: "PENDING_REVIEW",
          area: "Juhu",
          locality: "JVPD",
          city: "Mumbai",
          pricePerHour: 4500,
          vehicleTypes: "CAR,BIKE",
          covered: true,
          cctv: true,
          images: [
            { url: "https://cdn.example/a.jpg", sortOrder: 1 },
            { url: "https://cdn.example/cover.jpg", sortOrder: 0 },
          ],
        },
        {
          id: "l2",
          title: "Draft stall",
          status: "DRAFT",
          area: "Bandra",
          city: "Mumbai",
          pricePerHour: 3000,
          images: [],
        },
      ],
    });
    assert.equal(listings[0]?.imageUrl, "https://cdn.example/cover.jpg");
    assert.equal(listings[0]?.locality, "JVPD");
    assert.equal(listings[0]?.vehicleTypes, "CAR,BIKE");
    assert.equal(listings[0]?.covered, true);
    assert.equal(listings[0]?.cctv, true);
    assert.equal(listings[1]?.imageUrl, null);
    assert.equal(listings[1]?.locality, "Bandra");
  });
});
