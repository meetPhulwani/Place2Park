import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseConsent } from "./consent";

describe("consent preferences", () => {
  it("reads the server status and ignores a missing record", () => {
    const view = parseConsent({
      canBook: false,
      terms: { status: "withdrawn", updatedAt: "2026-11-14T00:00:00.000Z" },
      privacy: { status: "action_required", updatedAt: null },
    });
    assert.equal(view?.terms.status, "withdrawn");
    assert.equal(view?.canBook, false);
    assert.equal(view && "history" in view, false);
    assert.equal(parseConsent({ terms: { status: "accepted" } }), null);
  });
});
