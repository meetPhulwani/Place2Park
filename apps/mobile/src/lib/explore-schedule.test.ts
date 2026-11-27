import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  defaultExploreSchedule,
  exploreScheduleSearchWindow,
  formatExploreDateLabel,
  snapSearchDurationMins,
} from "./explore-schedule";

describe("explore schedule", () => {
  it("rejects past starts and end times that are not after the start", () => {
    const now = new Date(2026, 10, 26, 12, 0, 0);
    assert.equal(exploreScheduleSearchWindow(defaultExploreSchedule(), now), null);
    assert.deepEqual(
      exploreScheduleSearchWindow({ date: "2026-11-26", startTime: "10:00", endTime: "12:00" }, now),
      { error: "The start time is in the past." }
    );
    assert.deepEqual(
      exploreScheduleSearchWindow({ date: "2026-11-27", startTime: "14:00", endTime: "14:00" }, now),
      { error: "The end time must be after the start time." }
    );
  });

  it("supports overnight windows and snaps to allowed search durations", () => {
    const now = new Date(2026, 10, 26, 12, 0, 0);
    const overnight = exploreScheduleSearchWindow({ date: "2026-11-27", startTime: "22:00", endTime: "02:00" }, now);
    assert.ok(overnight && "start" in overnight);
    assert.equal(overnight.durationMins, 240);
    assert.equal(snapSearchDurationMins(90), 60);
    assert.equal(snapSearchDurationMins(100), 120);
    assert.match(formatExploreDateLabel("2026-11-27"), /Nov/);
  });
});
