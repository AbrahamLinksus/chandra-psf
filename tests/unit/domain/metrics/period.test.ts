/* eslint-disable max-lines-per-function -- describe blocks group several tests */
import { describe, expect, it } from "vitest";
import { bucketsFor, resolvePeriod } from "@/domain/metrics/period";
import { addDays } from "@/domain/time";
import { TODAY } from "./reportFixtures";

function ok(input: Parameters<typeof resolvePeriod>[0]) {
  const r = resolvePeriod(input, TODAY);
  if (!r.ok) throw new Error(r.problem);
  return r.period;
}

describe("resolvePeriod (today 6 Dec 2026)", () => {
  it("30d -> 7 Nov - 6 Dec, previous 8 Oct - 6 Nov", () => {
    expect(ok({ preset: "30d" })).toMatchObject({
      from: "2026-11-07",
      to: "2026-12-06",
      days: 30,
      previous: { from: "2026-10-08", to: "2026-11-06" },
    });
  });

  it("90d -> 8 Sep - 6 Dec, previous 10 Jun - 7 Sep", () => {
    expect(ok({ preset: "90d" })).toMatchObject({
      from: "2026-09-08",
      to: "2026-12-06",
      previous: { from: "2026-06-10", to: "2026-09-07" },
    });
  });

  it("365d -> 7 Dec 2025 - 6 Dec 2026", () => {
    expect(ok({ preset: "365d" })).toMatchObject({
      from: "2025-12-07",
      to: "2026-12-06",
      days: 365,
    });
  });

  it("custom 1-31 Oct -> previous 31 Aug - 30 Sep", () => {
    const p = ok({ from: "2026-10-01", to: "2026-10-31" });
    expect(p.previous).toEqual({ from: "2026-08-31", to: "2026-09-30" });
    expect(p.preset).toBeNull();
  });

  it("problems: future, order, too_long, bad_date", () => {
    const p = (from: string, to: string) => resolvePeriod({ from, to }, TODAY);
    expect(p("2026-12-01", "2026-12-10")).toEqual({ ok: false, problem: "future" });
    expect(p("2026-12-05", "2026-12-01")).toEqual({ ok: false, problem: "order" });
    expect(p("2023-12-05", "2026-12-06")).toEqual({ ok: false, problem: "too_long" });
    expect(p("2026-02-30", "2026-03-01")).toEqual({ ok: false, problem: "bad_date" });
  });

  it("1,096 days is allowed, 1,097 is too long", () => {
    expect(resolvePeriod({ from: addDays(TODAY, -1095), to: TODAY }, TODAY).ok).toBe(true);
    expect(resolvePeriod({ from: addDays(TODAY, -1096), to: TODAY }, TODAY)).toEqual({
      ok: false,
      problem: "too_long",
    });
  });
});

describe("bucketsFor", () => {
  it("30 days -> 30 day buckets", () => {
    const b = bucketsFor({ from: "2026-11-07", to: "2026-12-06" });
    expect(b).toHaveLength(30);
    expect(b.every((x) => x.granularity === "day" && x.from === x.to)).toBe(true);
  });

  it("8 Sep - 6 Dec -> 13 Monday weeks, the first clipped to 8-13 Sep", () => {
    const b = bucketsFor({ from: "2026-09-08", to: "2026-12-06" });
    expect(b).toHaveLength(13);
    expect(b[0]).toEqual({ from: "2026-09-08", to: "2026-09-13", granularity: "week" });
    expect(b[1]).toMatchObject({ from: "2026-09-14", to: "2026-09-20" });
    expect(b[12]).toMatchObject({ from: "2026-11-30", to: "2026-12-06" });
  });

  it("365 days -> 13 months, Dec 2025 and Dec 2026 partial", () => {
    const b = bucketsFor({ from: "2025-12-07", to: "2026-12-06" });
    expect(b).toHaveLength(13);
    expect(b[0]).toEqual({ from: "2025-12-07", to: "2025-12-31", granularity: "month" });
    expect(b[12]).toEqual({ from: "2026-12-01", to: "2026-12-06", granularity: "month" });
    expect(b[1]).toMatchObject({ from: "2026-01-01", to: "2026-01-31" });
  });

  it.each([
    [31, "day"],
    [32, "week"],
    [92, "week"],
    [93, "month"],
  ])("%i days -> %s", (days, granularity) => {
    const b = bucketsFor({ from: addDays(TODAY, -(days - 1)), to: TODAY });
    expect(b[0]?.granularity).toBe(granularity);
  });
});
