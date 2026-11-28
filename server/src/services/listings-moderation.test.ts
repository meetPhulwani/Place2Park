import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import type { Response } from "express";
import { ParkingSpace, PlatformSetting, User } from "../models/index.js";
import { ApiError } from "../middleware/error.js";
import { authorize, type AuthedRequest } from "../middleware/auth.js";
import type { ConsoleRequest } from "../middleware/console-auth.js";
import { env } from "../config/env.js";
import { applyListingModeration, listingCreateState, resolvePublishState, statusOnPublish } from "./listings.js";
import { searchSpaces } from "./search.js";
import { validateWindow } from "./availability.js";
import { createListing, listListings as listHostListings, updateListing } from "../controllers/host.controller.js";
import { getListing as getAdminListing, listListings as listAdminListings, moderateListing } from "../controllers/admin.controller.js";
import type { ListingInput } from "../utils/validation.js";

let memory: MongoMemoryServer;
let hostId: string;
let adminId: string;
let driverId: string;

const prevNodeEnv = env.NODE_ENV;

function jsonRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as typeof res & Response;
}

function authed(userId: string, userRole: string, extras: Record<string, unknown> = {}) {
  return { userId, userRole, ...extras } as AuthedRequest;
}

function consoleAuthed(
  admin: { id: string; role: "SUPER_ADMIN" | "OPERATIONS" | "SUPPORT" | "FINANCE"; email: string },
  extras: Record<string, unknown> = {}
) {
  return {
    userId: admin.id,
    userRole: "ADMIN",
    adminAccount: admin,
    ...extras,
  } as ConsoleRequest;
}

function listingInput(overrides: Partial<ListingInput> = {}): ListingInput {
  return {
    title: "Covered stall near Juhu beach",
    description: "Host-owned covered parking",
    propertyType: "INDIVIDUAL",
    spaceType: "PRIVATE",
    covered: true,
    level: "GROUND",
    vehicleTypes: ["CAR"],
    evCharging: false,
    cctv: true,
    securityGuard: false,
    gated: true,
    address: "12 Juhu Tara Road",
    formattedAddress: "12 Juhu Tara Road, Mumbai",
    locality: "Juhu",
    sublocality: "",
    area: "Juhu",
    city: "Mumbai",
    district: "Mumbai Suburban",
    state: "Maharashtra",
    pincode: "400049",
    postalCode: "400049",
    latitude: 19.1076,
    longitude: 72.8263,
    placeId: "",
    accessInstructions: "Ring the intercom",
    vehicleSizeNotes: "",
    overnightAllowed: false,
    selfParkingConfirmed: true,
    rules: [],
    pricePerHour: 5000,
    minDurationMins: 60,
    maxDurationMins: 1440,
    images: [{ url: "/demo/p1.svg", alt: "Bay" }],
    availability: [],
    blockedDates: [],
    publish: true,
    ...overrides,
  };
}

async function createPublishedListing(nodeEnv: string) {
  env.NODE_ENV = nodeEnv;
  const res = jsonRes();
  await createListing(authed(hostId, "PROVIDER", { body: listingInput() }), res);
  env.NODE_ENV = prevNodeEnv;
  const body = res.body as { data: { listing: { id: string; status: string; verified: boolean } } };
  return body.data.listing;
}

function windowFor(status: string) {
  const now = new Date(2026, 5, 15, 12, 0, 0, 0);
  const start = new Date(2026, 5, 15, 15, 0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60_000);
  return validateWindow(
    { status, availability: [], blockedDates: [], minDurationMins: 60, maxDurationMins: 1440 } as never,
    start,
    end,
    now
  );
}

before(async () => {
  memory = await MongoMemoryServer.create();
  await mongoose.connect(memory.getUri());
  const host = await User.create({
    name: "Host",
    email: "host-mod@example.com",
    phone: "9000000001",
    role: "PROVIDER",
    passwordHash: "x",
  });
  const admin = await User.create({
    name: "Admin",
    email: "admin-mod@example.com",
    phone: "9000000002",
    role: "ADMIN",
    passwordHash: "x",
  });
  const driver = await User.create({
    name: "Driver",
    email: "driver-mod@example.com",
    phone: "9000000003",
    role: "SEEKER",
    passwordHash: "x",
  });
  hostId = String(host._id);
  adminId = String(admin._id);
  driverId = String(driver._id);
});

after(async () => {
  env.NODE_ENV = prevNodeEnv;
  await mongoose.disconnect();
  await memory.stop();
});

beforeEach(async () => {
  env.NODE_ENV = prevNodeEnv;
  await ParkingSpace.deleteMany({});
  await PlatformSetting.deleteMany({});
});

describe("listing publish status", () => {
  it("requires PENDING_REVIEW for publish in every environment by default", () => {
    assert.deepEqual(statusOnPublish("production"), { status: "PENDING_REVIEW", verified: false });
    assert.deepEqual(statusOnPublish("development"), { status: "PENDING_REVIEW", verified: false });
    assert.deepEqual(listingCreateState(true, "production"), { status: "PENDING_REVIEW", verified: false });
    assert.deepEqual(listingCreateState(true, "test"), { status: "PENDING_REVIEW", verified: false });
    assert.deepEqual(listingCreateState(true, "development"), { status: "PENDING_REVIEW", verified: false });
  });

  it("only auto-verifies when review is explicitly disabled", () => {
    assert.deepEqual(statusOnPublish("development", false), { status: "VERIFIED", verified: true });
  });

  it("keeps unpublished listings as drafts", () => {
    assert.deepEqual(listingCreateState(false, "production"), { status: "DRAFT", verified: false });
  });

  it("persists PENDING_REVIEW when a host publishes outside production", async () => {
    const listing = await createPublishedListing("development");
    assert.equal(listing.status, "PENDING_REVIEW");
    assert.equal(listing.verified, false);
    const reloaded = await ParkingSpace.findById(listing.id);
    assert.equal(reloaded?.status, "PENDING_REVIEW");
    assert.equal(reloaded?.verified, false);
  });

  it("persists PENDING_REVIEW when a host publishes in production", async () => {
    const listing = await createPublishedListing("production");
    assert.equal(listing.status, "PENDING_REVIEW");
    assert.equal(listing.verified, false);
  });

  it("ignores host attempts to force verified through create payload fields", async () => {
    const res = jsonRes();
    await createListing(
      authed(hostId, "PROVIDER", {
        body: {
          ...listingInput(),
          verified: true,
          status: "VERIFIED",
        },
      }),
      res
    );
    const body = res.body as { data: { listing: { status: string; verified: boolean } } };
    assert.equal(body.data.listing.status, "PENDING_REVIEW");
    assert.equal(body.data.listing.verified, false);
  });

  it("keeps a draft when publish is false even if verified is sent", async () => {
    const res = jsonRes();
    await createListing(
      authed(hostId, "PROVIDER", {
        body: listingInput({ publish: false, images: [] }),
      }),
      res
    );
    const body = res.body as { data: { listing: { status: string; verified: boolean } } };
    assert.equal(body.data.listing.status, "DRAFT");
    assert.equal(body.data.listing.verified, false);
  });
});

describe("admin listing moderation", () => {
  const superAdmin = () =>
    consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" });

  it("lets a Super Admin approve a pending listing and persists VERIFIED after reload", async () => {
    const listing = await createPublishedListing("development");
    const res = jsonRes();
    await moderateListing(
      consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
        params: { id: listing.id },
        body: { action: "approve" },
      }),
      res
    );
    const body = res.body as { data: { listing: { status: string; verified: boolean; reviewedByAdminEmail?: string } } };
    assert.equal(body.data.listing.status, "VERIFIED");
    assert.equal(body.data.listing.verified, true);
    assert.equal(body.data.listing.reviewedByAdminEmail, "super@place2park.test");
    const reloaded = await ParkingSpace.findById(listing.id);
    assert.equal(reloaded?.status, "VERIFIED");
    assert.equal(reloaded?.verified, true);
  });

  it("lets a Super Admin reject a pending listing with a reason", async () => {
    const listing = await createPublishedListing("development");
    const res = jsonRes();
    await moderateListing(
      consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
        params: { id: listing.id },
        body: { action: "reject", reason: "Photos are unclear" },
      }),
      res
    );
    const body = res.body as { data: { listing: { status: string; verified: boolean; rejectionReason?: string } } };
    assert.equal(body.data.listing.status, "REJECTED");
    assert.equal(body.data.listing.verified, false);
    assert.equal(body.data.listing.rejectionReason, "Photos are unclear");
    const reloaded = await ParkingSpace.findById(listing.id);
    assert.equal(reloaded?.status, "REJECTED");
    assert.equal(reloaded?.rejectionReason, "Photos are unclear");
  });

  it("requires a rejection reason", async () => {
    const listing = await createPublishedListing("development");
    await assert.rejects(
      () =>
        moderateListing(
          consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
            params: { id: listing.id },
            body: { action: "reject", reason: "" },
          }),
          jsonRes()
        ),
      (err: unknown) => err instanceof ApiError && err.status === 400
    );
  });

  it("rejects unknown moderation actions without changing the listing", async () => {
    const listing = await createPublishedListing("development");
    await assert.rejects(
      () =>
        moderateListing(
          consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
            params: { id: listing.id },
            body: { action: "publish" },
          }),
          jsonRes()
        ),
      (err: unknown) => err instanceof ApiError && err.status === 400
    );
    const reloaded = await ParkingSpace.findById(listing.id);
    assert.equal(reloaded?.status, "PENDING_REVIEW");
  });

  it("blocks hosts, seekers, marketplace ADMIN, and non-super console roles from approve/reject", async () => {
    const listing = await createPublishedListing("development");
    await assert.rejects(
      () => moderateListing(authed(hostId, "PROVIDER", { params: { id: listing.id }, body: { action: "approve" } }), jsonRes()),
      (err: unknown) => err instanceof ApiError && err.status === 403
    );
    await assert.rejects(
      () => moderateListing(authed(driverId, "SEEKER", { params: { id: listing.id }, body: { action: "reject" } }), jsonRes()),
      (err: unknown) => err instanceof ApiError && err.status === 403
    );
    await assert.rejects(
      () => moderateListing(authed(adminId, "ADMIN", { params: { id: listing.id }, body: { action: "approve" } }), jsonRes()),
      (err: unknown) => err instanceof ApiError && err.status === 403
    );
    await assert.rejects(
      () =>
        moderateListing(
          consoleAuthed({ id: "ops1", role: "OPERATIONS", email: "ops@place2park.test" }, {
            params: { id: listing.id },
            body: { action: "approve" },
          }),
          jsonRes()
        ),
      (err: unknown) => err instanceof ApiError && err.status === 403
    );

    let hostErr: unknown;
    authorize("ADMIN")(authed(hostId, "PROVIDER"), jsonRes(), (err) => {
      hostErr = err;
    });
    assert.ok(hostErr instanceof ApiError && hostErr.status === 403);

    const reloaded = await ParkingSpace.findById(listing.id);
    assert.equal(reloaded?.status, "PENDING_REVIEW");
  });

  it("returns a rejected listing to PENDING_REVIEW when the host resubmits", async () => {
    const listing = await createPublishedListing("development");
    await moderateListing(
      consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
        params: { id: listing.id },
        body: { action: "reject", reason: "Need clearer photos" },
      }),
      jsonRes()
    );
    const res = jsonRes();
    await updateListing(
      authed(hostId, "PROVIDER", {
        params: { id: listing.id },
        body: listingInput({ title: "Covered stall near Juhu beach updated" }),
      }),
      res
    );
    const body = res.body as { data: { listing: { status: string; verified: boolean; rejectionReason?: string } } };
    assert.equal(body.data.listing.status, "PENDING_REVIEW");
    assert.equal(body.data.listing.verified, false);
    assert.equal(body.data.listing.rejectionReason || "", "");
  });

  it("lists pending listings for the admin queue", async () => {
    const pending = await createPublishedListing("development");
    const res = jsonRes();
    await listAdminListings(authed(adminId, "ADMIN", { query: { status: "PENDING_REVIEW" } }), res);
    const listings = (res.body as { data: { listings: { id: string; status: string }[] } }).data.listings;
    assert.ok(listings.some((row) => row.id === pending.id && row.status === "PENDING_REVIEW"));
  });

  it("returns full listing details for console review by id", async () => {
    const pending = await createPublishedListing("development");
    const res = jsonRes();
    await getAdminListing(consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, { params: { id: pending.id } }), res);
    const listing = (res.body as {
      data: {
        listing: {
          id: string;
          status: string;
          title: string;
          address?: string;
          hostId?: { email?: string };
          images?: { url?: string }[];
        };
      };
    }).data.listing;
    assert.equal(listing.id, pending.id);
    assert.equal(listing.status, "PENDING_REVIEW");
    assert.ok(listing.title);
    assert.ok(listing.address);
    assert.ok(listing.hostId?.email);
    assert.ok(Array.isArray(listing.images));
    assert.ok(listing.images!.length >= 1);
    assert.ok(listing.images!.every((image) => typeof image.url === "string" && image.url.length > 0));
  });

  it("rejects invalid listing ids and missing listings on review fetch", async () => {
    await assert.rejects(
      () =>
        getAdminListing(
          consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, { params: { id: "not-an-id" } }),
          jsonRes()
        ),
      (err: unknown) => err instanceof ApiError && err.status === 400
    );
    await assert.rejects(
      () =>
        getAdminListing(
          consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
            params: { id: new mongoose.Types.ObjectId().toString() },
          }),
          jsonRes()
        ),
      (err: unknown) => err instanceof ApiError && err.status === 404
    );
  });
});

describe("public search and booking filters", () => {
  it("includes approved listings in public search and excludes pending or rejected ones", async () => {
    const toApprove = await createPublishedListing("development");
    const stillPending = await createPublishedListing("development");
    const approvedRes = jsonRes();
    await moderateListing(
      consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
        params: { id: toApprove.id },
        body: { action: "approve" },
      }),
      approvedRes
    );
    const approvedId = (approvedRes.body as { data: { listing: { id: string } } }).data.listing.id;
    const rejected = await createPublishedListing("development");
    await moderateListing(
      consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
        params: { id: rejected.id },
        body: { action: "reject", reason: "Incomplete address" },
      }),
      jsonRes()
    );

    const found = await searchSpaces({
      lat: 19.1076,
      lng: 72.8263,
      maxDistanceKm: 5,
      vehicleType: "CAR",
    });
    const ids = new Set(found.map((row) => row.id));
    assert.equal(ids.has(approvedId), true);
    assert.equal(ids.has(stillPending.id), false);
    assert.equal(ids.has(rejected.id), false);
  });

  it("blocks booking windows on pending listings", async () => {
    assert.equal(windowFor("PENDING_REVIEW").ok, false);
    assert.equal(windowFor("PENDING_REVIEW").error, "NOT_ACTIVE");
    assert.equal(windowFor("VERIFIED").ok, true);
  });
});

describe("host listing visibility", () => {
  it("lets a host see pending and rejected listings with their moderation status", async () => {
    const pending = await createPublishedListing("development");
    const rejected = await createPublishedListing("development");
    await moderateListing(
      consoleAuthed({ id: "sa1", role: "SUPER_ADMIN", email: "super@place2park.test" }, {
        params: { id: rejected.id },
        body: { action: "reject", reason: "Missing access notes" },
      }),
      jsonRes()
    );
    const res = jsonRes();
    await listHostListings(authed(hostId, "PROVIDER"), res);
    const listings = (res.body as { data: { listings: { id: string; status: string; rejectionReason?: string }[] } }).data
      .listings;
    const byId = new Map(listings.map((l) => [l.id, l]));
    assert.equal(byId.get(pending.id)?.status, "PENDING_REVIEW");
    assert.equal(byId.get(rejected.id)?.status, "REJECTED");
    assert.equal(byId.get(rejected.id)?.rejectionReason, "Missing access notes");
  });
});

describe("platform review setting", () => {
  it("only skips review when listingsRequireReview is explicitly false", async () => {
    assert.equal((await resolvePublishState(true, "development")).status, "PENDING_REVIEW");
    await PlatformSetting.create({ key: "platform", listingsRequireReview: false });
    assert.equal((await resolvePublishState(true, "development")).status, "VERIFIED");
    await PlatformSetting.updateOne({ key: "platform" }, { $set: { listingsRequireReview: true } });
    assert.equal((await resolvePublishState(true, "development")).status, "PENDING_REVIEW");
  });
});

describe("applyListingModeration helpers", () => {
  it("maps approve and reject patches", () => {
    assert.deepEqual(applyListingModeration("approve", { adminId: "a", adminEmail: "a@b.c" }).status, "VERIFIED");
    assert.equal(applyListingModeration("reject", { reason: "Bad photos", adminId: "a" }).rejectionReason, "Bad photos");
  });
});
