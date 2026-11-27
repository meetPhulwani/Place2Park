import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { publicPushData } from "./push.js";

describe("push privacy", () => {
  it("drops access codes, addresses, and payment secrets", () => {
    const data = publicPushData({
      bookingId: "507f1f77bcf86cd799439011",
      accessCode: "135790",
      address: "12 Link Road",
      instructions: "Use the side gate",
      vehiclePlate: "MH01AB1234",
      signature: "abc",
      orderId: "order_123",
      paymentId: "pay_123",
      status: "CONFIRMED",
    });
    assert.deepEqual(data, { bookingId: "507f1f77bcf86cd799439011", status: "CONFIRMED" });
  });
});

describe("push token route", () => {
  it("registers POST /account/push-token behind authenticate", () => {
    const routesPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../routes/index.ts");
    const source = readFileSync(routesPath, "utf8");
    assert.match(source, /r\.post\(\s*"\/account\/push-token"/);
    assert.match(source, /\/account\/push-token"[\s\S]*?authenticate/);
    assert.match(source, /validate\(pushTokenSchema\)/);
    assert.equal((source.match(/\/account\/push-token/g) ?? []).length, 1);
  });
});
