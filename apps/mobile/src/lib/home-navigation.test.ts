import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  EXPLORE_HOME_HREF,
  exploreHomeQueryKey,
  notifyExploreHomeRefresh,
  resetExploreHomeGate,
  shouldTriggerExploreHome,
  subscribeExploreHomeRefresh,
} from "./home-navigation";

describe("explore home navigation", () => {
  it("debounces rapid home taps and targets the Explore tab", () => {
    resetExploreHomeGate();
    assert.equal(EXPLORE_HOME_HREF, "/(app)/(tabs)");
    assert.doesNotMatch(EXPLORE_HOME_HREF, /\/index$/);
    assert.deepEqual(exploreHomeQueryKey(), ["explore"]);
    assert.equal(shouldTriggerExploreHome(1_000), true);
    assert.equal(shouldTriggerExploreHome(1_200), false);
    assert.equal(shouldTriggerExploreHome(1_900), true);

    const appIndex = readFileSync(new URL("../../app/(app)/index.tsx", import.meta.url), "utf8");
    assert.match(appIndex, /href=\{\s*"\/\(app\)\/\(tabs\)"/);
    const saved = readFileSync(new URL("../../app/(app)/(tabs)/saved.tsx", import.meta.url), "utf8");
    assert.match(saved, /"\/\(app\)\/\(tabs\)"/);
  });

  it("notifies Explore so a home tap refreshes while the tab stays mounted", () => {
    let calls = 0;
    const stop = subscribeExploreHomeRefresh(() => {
      calls += 1;
    });
    assert.equal(notifyExploreHomeRefresh(), true);
    assert.equal(notifyExploreHomeRefresh(), true);
    assert.equal(calls, 2);
    stop();
    assert.equal(notifyExploreHomeRefresh(), false);
    assert.equal(calls, 2);
  });

  it("wires BrandHeader as a home button that refreshes Explore queries", () => {
    const source = readFileSync(new URL("../components/brand-header.tsx", import.meta.url), "utf8");
    assert.match(source, /accessibilityRole="button"/);
    assert.match(source, /router\.navigate\(EXPLORE_HOME_HREF/);
    assert.doesNotMatch(source, /router\.push\(/);
    assert.match(source, /notifyExploreHomeRefresh\(/);
    assert.match(source, /refreshExploreQueries\(queryClient\)/);
    assert.match(source, /Logo variant="word"/);
    assert.doesNotMatch(source, /Logo variant="nav"|BrandMark/);

    const explore = readFileSync(new URL("../../app/(app)/(tabs)/index.tsx", import.meta.url), "utf8");
    assert.match(explore, /subscribeExploreHomeRefresh/);
    assert.match(explore, /refetchQueries\(\{ queryKey: \["explore"\], type: "all" \}\)/);
  });
});
