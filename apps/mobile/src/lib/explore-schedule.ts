import { ALLOWED_DURATIONS_MINS, MAX_ADVANCE_DAYS, PAST_GRACE_MS, startFrom } from "./booking";

export type ExploreSchedule = {
  date: string;
  startTime: string;
  endTime: string;
};

export function defaultExploreSchedule(): ExploreSchedule {
  return { date: "", startTime: "", endTime: "" };
}

export function formatExploreDateLabel(ymd: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return "Parking date";
  const [year, month, day] = ymd.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  if (Number.isNaN(date.getTime())) return "Parking date";
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export function formatExploreTimeLabel(time: string, empty = "Start time"): string {
  if (!/^\d{2}:\d{2}$/.test(time)) return empty;
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hour ?? 0, minute ?? 0, 0, 0);
  return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

/** Snap a minute span to the nearest server-allowed booking duration. */
export function snapSearchDurationMins(minutes: number): number | null {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  let best: number | null = null;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const allowed of ALLOWED_DURATIONS_MINS) {
    const diff = Math.abs(allowed - minutes);
    if (diff < bestDiff || (diff === bestDiff && best != null && allowed < best)) {
      best = allowed;
      bestDiff = diff;
    }
  }
  return best;
}

function addDaysYmd(ymd: string, days: number): string | null {
  const start = startFrom(ymd, "00:00");
  if (!start) return null;
  const next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + days);
  const month = String(next.getMonth() + 1).padStart(2, "0");
  const day = String(next.getDate()).padStart(2, "0");
  return `${next.getFullYear()}-${month}-${day}`;
}

/**
 * Builds search start + durationMins for the parking search API.
 * Incomplete selections return null without an error (preferences only).
 * Invalid ranges return a message. Overnight end times roll to the next day.
 */
export function exploreScheduleSearchWindow(
  schedule: ExploreSchedule,
  now = new Date()
): { start: string; durationMins: number } | { error: string } | null {
  const date = schedule.date.trim();
  const startTime = schedule.startTime.trim();
  const endTime = schedule.endTime.trim();
  if (!date && !startTime && !endTime) return null;
  if (!date || !startTime || !endTime) {
    return { error: "Choose a parking date, start time, and end time." };
  }

  const start = startFrom(date, startTime);
  if (!start) return { error: "Choose a valid parking date and start time." };
  if (start.getTime() < now.getTime() - PAST_GRACE_MS) {
    return { error: "The start time is in the past." };
  }
  if (start.getTime() > now.getTime() + MAX_ADVANCE_DAYS * 86_400_000) {
    return { error: `Parking can be planned up to ${MAX_ADVANCE_DAYS} days ahead.` };
  }

  if (endTime === startTime) {
    return { error: "The end time must be after the start time." };
  }
  const overnight = endTime < startTime;
  const endDate = overnight ? addDaysYmd(date, 1) : date;
  if (!endDate) return { error: "Choose a valid end time." };
  const end = startFrom(endDate, endTime);
  if (!end) return { error: "Choose a valid end time." };
  if (end.getTime() <= start.getTime()) {
    return { error: "The end time must be after the start time." };
  }

  const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  const durationMins = snapSearchDurationMins(minutes);
  if (durationMins == null) return { error: "Choose a longer parking window." };

  return { start: start.toISOString(), durationMins };
}

export function activeFilterCount(filters: {
  vehicleType?: "CAR" | "BIKE";
  covered: boolean;
  ev: boolean;
  minRating?: number;
  maxDistanceKm: number;
  defaultMaxDistanceKm: number;
}): number {
  let count = 0;
  if (filters.vehicleType) count += 1;
  if (filters.covered) count += 1;
  if (filters.ev) count += 1;
  if (filters.minRating === 4) count += 1;
  if (filters.maxDistanceKm === 5) count += 1;
  return count;
}
