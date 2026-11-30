import { addCalendarDays, calendarDayString, officialCloseClock, parseCalendarDay } from "./calendar";
import type { ReadoutKind } from "./scoring";

export const READOUT_META: Record<
  ReadoutKind,
  { label: string; short: string; role: string; time: string }
> = {
  "monday-gap": { label: "Monday open", short: "Mon open", role: "Friday close to the open", time: "9:30 AM ET" },
  monday: { label: "Monday noon", short: "Mon noon", role: "Open of the 12:00 PM ET 5-minute bar", time: "12:00 PM ET" },
  wednesday: { label: "Wed close", short: "Wed close", role: "Same week, at the close", time: "4:00 PM ET" },
  friday: { label: "Fri close", short: "Fri close", role: "Same week, final close", time: "4:00 PM ET" },
};

/**
 * Clock label for one cohort. A regular close stays 4:00 PM ET.
 * An early close, such as the Friday after Thanksgiving, uses that day's 1:00 PM ET close.
 */
export function readoutClock(kind: ReadoutKind, mondayYmd: string): string {
  const usual = READOUT_META[kind].time;
  if (kind !== "wednesday" && kind !== "friday") return usual;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(mondayYmd)) return usual;
  const monday = parseCalendarDay(mondayYmd);
  const day = addCalendarDays(monday, kind === "wednesday" ? 2 : 4);
  const clock = officialCloseClock(calendarDayString(day));
  if (!clock || (clock.hour === 16 && clock.minute === 0)) return usual;
  const hour12 = clock.hour % 12 || 12;
  const minute = String(clock.minute).padStart(2, "0");
  const period = clock.hour >= 12 ? "PM" : "AM";
  return `${hour12}:${minute} ${period} ET`;
}

/** User-facing name for the 0–100 fill. The STRONG and WEAK lines live in scoring.ts. */
export const GC_FACTOR = "GC Scale";

/** One-line band legend on the home board and week readout pages. Cutoffs stay 70 and 40. */
export const GC_SCALE_BANDS = `${GC_FACTOR}: STRONG 70%+, PROVISIONAL 40–69%, WEAK under 40%; 0% is EXIT LIQUIDITY.`;

export const DATA_MODE = process.env.NEXT_PUBLIC_DATA_MODE === "live" ? "live" : "demo";
