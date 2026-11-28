import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { consoleAssetType, consoleDocumentCsp } from "./console-asset.js";

describe("console asset types", () => {
  it("serves stylesheets as CSS so browsers apply them", () => {
    assert.equal(consoleAssetType("client/dist-console/assets/console-abc.css"), "text/css; charset=utf-8");
    assert.equal(consoleAssetType("console.html"), "text/html; charset=utf-8");
    assert.equal(consoleAssetType("assets/console.js"), "text/javascript; charset=utf-8");
  });

  it("does not label a stylesheet as a generic download", () => {
    assert.notEqual(consoleAssetType("assets/console.css"), "application/octet-stream");
  });
});

describe("console document CSP", () => {
  it("allows Cloudinary and API listing photo hosts for Super Admin review", () => {
    const csp = consoleDocumentCsp(true);
    assert.match(csp, /img-src[^;]*'self'/);
    assert.match(csp, /img-src[^;]*https:\/\/res\.cloudinary\.com/);
    assert.match(csp, /img-src[^;]*https:\/\/\*\.onrender\.com/);
    assert.match(csp, /img-src[^;]*https:\/\/api\.place2park\.me/);
    assert.match(csp, /frame-ancestors 'none'/);
  });
});
