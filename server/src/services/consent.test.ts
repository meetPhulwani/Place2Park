import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { ConsentEvent } from "../models/ConsentEvent.js";
import { ApiError } from "../middleware/error.js";
import { receiptEligible } from "../utils/receipts.js";
import { acceptConsent, adminConsentLog, assertCanBook, consentView, recordRegistrationConsent, withdrawConsent } from "./consent.js";

const userId = new mongoose.Types.ObjectId().toString();

describe("consent and receipts", () => {
  let memory: MongoMemoryServer;

  before(async () => {
    memory = await MongoMemoryServer.create({ instance: { launchTimeout: 120000 } });
    await mongoose.connect(memory.getUri("parkly-consent"));
  });

  after(async () => {
    await mongoose.disconnect();
    await memory.stop();
  });

  beforeEach(async () => {
    await ConsentEvent.deleteMany({});
  });

  it("requires both current acknowledgements before booking", async () => {
    await assert.rejects(() => assertCanBook(userId), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.code, "CONSENT_REQUIRED");
      return true;
    });
    await acceptConsent(userId, "TERMS", "settings");
    await assert.rejects(() => assertCanBook(userId));
    await acceptConsent(userId, "PRIVACY", "settings");
    await assertCanBook(userId);
  });

  it("keeps an append-only history through withdrawal and re-acceptance", async () => {
    await recordRegistrationConsent(userId, "registration");
    await withdrawConsent(userId, "TERMS");
    await assert.rejects(() => assertCanBook(userId));
    await withdrawConsent(userId, "PRIVACY");
    await acceptConsent(userId, "TERMS", "settings");
    await assert.rejects(() => assertCanBook(userId));
    await acceptConsent(userId, "PRIVACY", "settings");
    const view = await consentView(userId);
    assert.equal(view.canBook, true);
    assert.equal("history" in view, false);
    const log = await adminConsentLog(userId);
    assert.deepEqual(
      log.map((event) => `${event.type}:${event.action}`),
      ["TERMS:ACCEPTED", "PRIVACY:ACCEPTED", "TERMS:WITHDRAWN", "PRIVACY:WITHDRAWN", "TERMS:ACCEPTED", "PRIVACY:ACCEPTED"]
    );
    const before = log.length;
    await acceptConsent(userId, "TERMS", "settings");
    const again = await adminConsentLog(userId);
    assert.equal(again.length, before);
  });

  it("treats an older document version as action required", async () => {
    await ConsentEvent.create({ userId, type: "TERMS", documentVersion: "2020-01-01", action: "ACCEPTED", source: "registration" });
    await ConsentEvent.create({ userId, type: "PRIVACY", documentVersion: "2026-11-14", action: "ACCEPTED", source: "registration" });
    const view = await consentView(userId);
    assert.equal(view.terms.status, "action_required");
    assert.equal(view.privacy.status, "accepted");
    assert.equal(view.canBook, false);
  });

  it("shows a receipt only for a completed paid booking", () => {
    assert.equal(receiptEligible("COMPLETED", "PAID", null), true);
    assert.equal(receiptEligible("PENDING", "PAID", null), false);
    assert.equal(receiptEligible("CONFIRMED", "PAID", null), false);
    assert.equal(receiptEligible("ACTIVE", "PAID", null), false);
    assert.equal(receiptEligible("CANCELLED", "PAID", null), false);
    assert.equal(receiptEligible("EXPIRED", "PAID", null), false);
    assert.equal(receiptEligible("COMPLETED", "REFUNDED", "PROCESSED"), false);
    assert.equal(receiptEligible("COMPLETED", "PAID", "PENDING"), false);
  });
});
