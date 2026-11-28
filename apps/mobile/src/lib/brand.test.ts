import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { MARK_FRAME, NAV_WORD_SIZE, lockupMetrics, wordLetterSpacing } from "./brand";

describe("Place2Park lockup", () => {
  it("keeps the website mark crop and navbar word size", () => {
    assert.deepEqual(MARK_FRAME, { x: 310, y: 303, w: 404, h: 412 });
    assert.equal(NAV_WORD_SIZE, 18);
    assert.deepEqual(lockupMetrics(32), { font: 22, gap: 6 });
    assert.equal(wordLetterSpacing(18), 18 * -0.03);
  });

  it("uses a text-only BrandHeader on the main screens", () => {
    for (const relative of ["index.tsx", "saved.tsx", "bookings.tsx", "profile.tsx"]) {
      const source = readFileSync(new URL(`../../app/(app)/(tabs)/${relative}`, import.meta.url), "utf8");
      assert.match(source, /BrandHeader/);
    }
    const settings = readFileSync(new URL("../../app/(app)/settings/index.tsx", import.meta.url), "utf8");
    assert.match(settings, /BrandHeader/);
    const header = readFileSync(new URL("../components/brand-header.tsx", import.meta.url), "utf8");
    assert.match(header, /Logo variant="word"/);
    assert.match(header, /accessibilityRole="button"/);
    assert.doesNotMatch(header, /Logo variant="nav"/);
  });

  it("keeps the cinematic entry with the official mark only", () => {
    const intro = readFileSync(new URL("../components/brand-intro.tsx", import.meta.url), "utf8");
    assert.match(intro, /Logo variant="mark"/);
    assert.doesNotMatch(intro, /Logo variant="lockup"|Logo variant="nav"|Logo variant="word"/);
    const splash = readFileSync(new URL("../components/splash.tsx", import.meta.url), "utf8");
    assert.match(splash, /Logo variant="mark"/);
  });

  it("uses Elite Blue primary buttons for Continue and other main actions", () => {
    const theme = readFileSync(new URL("../constants/theme.ts", import.meta.url), "utf8");
    assert.match(theme, /blue: "#1554B5"/);
    assert.match(theme, /bluePressed: "#0F3F8A"/);
    assert.match(theme, /disabled: "#E8EBEF"/);
    const button = readFileSync(new URL("../components/button.tsx", import.meta.url), "utf8");
    assert.match(button, /primary: \{ backgroundColor: colors\.blue \}/);
    assert.match(button, /primaryPressed: \{ backgroundColor: colors\.bluePressed \}/);
    assert.match(button, /primaryInactive: \{ backgroundColor: colors\.disabled \}/);
    assert.match(button, /primaryLabel: \{ color: colors\.white \}/);
    assert.match(button, /dangerLabel: \{ color: colors\.danger \}/);
    assert.doesNotMatch(button, /primary: \{ backgroundColor: colors\.black \}/);
  });
});
