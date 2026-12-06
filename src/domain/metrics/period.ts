import {
  DAY_BUCKET_MAX_DAYS,
  REPORT_MAX_DAYS,
  REPORT_PRESET_DAYS,
  WEEK_BUCKET_MAX_DAYS,
} from "../constants";
import type {
  Bucket,
  Granularity,
  PeriodInput,
  PeriodProblem,
  PeriodResult,
  Range,
} from "../reportTypes";
import { addDays, daysBetween, isRealDate, mondayOf, monthEnd, nextMonthStart } from "../time";
import type { ISODate } from "../types";
import { previousPeriod } from "./filters";

export const PERIOD_MESSAGES: Record<PeriodProblem, { message: string; fields: string[] }> = {
  order: { message: "Choose an end date on or after the start date", fields: ["to"] },
  future: { message: "The end date can't be in the future", fields: ["to"] },
  too_long: { message: "Choose a period of at most 3 years", fields: ["from"] },
  bad_date: { message: "Enter a valid date", fields: ["from", "to"] },
};

function build(range: Range, preset: keyof typeof REPORT_PRESET_DAYS | null): PeriodResult {
  const { from, to } = range;
  const previous = previousPeriod({ from, to });
  return {
    ok: true,
    period: {
      from,
      to,
      days: daysBetween(from, to) + 1,
      preset,
      previous: { from: previous.from, to: previous.to },
    },
  };
}

function problemOf(from: ISODate, to: ISODate, today: ISODate): PeriodProblem | null {
  if (!isRealDate(from) || !isRealDate(to)) return "bad_date";
  if (from > to) return "order";
  if (to > today) return "future";
  return daysBetween(from, to) + 1 > REPORT_MAX_DAYS ? "too_long" : null;
}

/** A preset (n days ending today) or custom range, checked; `today` is the IST date, passed in. */
export function resolvePeriod(p: PeriodInput, today: ISODate): PeriodResult {
  if ("preset" in p) {
    const days = REPORT_PRESET_DAYS[p.preset];
    return build({ from: addDays(today, -(days - 1)), to: today }, p.preset);
  }
  const problem = problemOf(p.from, p.to, today);
  return problem === null ? build(p, null) : { ok: false, problem };
}

export function granularityFor(days: number): Granularity {
  if (days <= DAY_BUCKET_MAX_DAYS) return "day";
  return days <= WEEK_BUCKET_MAX_DAYS ? "week" : "month";
}

function bucketStart(d: ISODate, g: Granularity): ISODate {
  if (g === "day") return d;
  return g === "week" ? mondayOf(d) : `${d.slice(0, 7)}-01`;
}

function bucketEnd(start: ISODate, g: Granularity): ISODate {
  if (g === "day") return start;
  return g === "week" ? addDays(start, 6) : monthEnd(start);
}

function nextStart(start: ISODate, g: Granularity): ISODate {
  if (g === "day") return addDays(start, 1);
  return g === "week" ? addDays(start, 7) : nextMonthStart(start);
}

/** Day / week (Monday start) / month buckets covering the period, first and last clipped to it. */
export function bucketsFor(period: Range): Bucket[] {
  const granularity = granularityFor(daysBetween(period.from, period.to) + 1);
  const buckets: Bucket[] = [];
  for (
    let start = bucketStart(period.from, granularity);
    start <= period.to;
    start = nextStart(start, granularity)
  ) {
    const from = start < period.from ? period.from : start;
    const end = bucketEnd(start, granularity);
    buckets.push({ from, to: end > period.to ? period.to : end, granularity });
  }
  return buckets;
}
