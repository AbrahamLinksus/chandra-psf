import { describe, expect, it } from "vitest";
import { defaultFilters } from "@/domain/metrics/filters";
import { resolvePeriod } from "@/domain/metrics/period";
import { daysBetween } from "@/domain/time";

describe("Overview default range equals the report's Last 30 days (D-57)", () => {
  it("6 Dec 2026: 7 Nov - 6 Dec, 30 days, same as the 30d preset", () => {
    const now = new Date("2026-12-06T08:30:00.000Z");
    const f = defaultFilters(now);
    expect(f).toEqual({ from: "2026-11-07", to: "2026-12-06" });
    expect(daysBetween(f.from, f.to) + 1).toBe(30);
    const r = resolvePeriod({ preset: "30d" }, "2026-12-06");
    expect(r).toMatchObject({ ok: true, period: { from: f.from, to: f.to } });
  });

  it("uses the IST date, so late evening UTC rolls to the next day", () => {
    const f = defaultFilters(new Date("2026-12-06T20:00:00.000Z"));
    expect(f).toEqual({ from: "2026-11-08", to: "2026-12-07" });
  });

  it("matches the preset on every day of a leap-year boundary", () => {
    for (const today of ["2028-02-29", "2028-03-01", "2027-01-01"]) {
      const f = defaultFilters(new Date(`${today}T06:00:00.000Z`));
      expect(resolvePeriod({ preset: "30d" }, today)).toMatchObject({
        period: { from: f.from, to: f.to },
      });
    }
  });
});
