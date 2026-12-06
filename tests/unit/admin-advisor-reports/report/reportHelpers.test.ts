import { describe, expect, it } from "vitest";
import { bucketLabel } from "@/features/admin-advisor-reports/report/trendLabels";
import { deltaTone } from "@/features/admin-advisor-reports/shared/metricDirection";
import { periodFromParams } from "@/features/admin-advisor-reports/shared/periodUrl";
import { advisorReportHref } from "@/lib/advisorReportHref";

describe("advisorReportHref", () => {
  it("no period, preset and custom", () => {
    expect(advisorReportHref("a1")).toBe("/admin/reports/advisors/a1");
    expect(advisorReportHref("a1", { preset: "7d" })).toBe("/admin/reports/advisors/a1?period=7d");
    expect(advisorReportHref("a1", { from: "2026-11-01", to: "2026-11-30" })).toBe(
      "/admin/reports/advisors/a1?from=2026-11-01&to=2026-11-30",
    );
  });
});

describe("periodFromParams", () => {
  const of = (q: string) => periodFromParams(new URLSearchParams(q));
  it("defaults to 30d and ignores junk", () => {
    expect(of("")).toEqual({ preset: "30d" });
    expect(of("period=bogus")).toEqual({ preset: "30d" });
    expect(of("period=365d")).toEqual({ preset: "365d" });
  });
  it("a valid from and to win over period", () => {
    expect(of("period=7d&from=2026-10-01&to=2026-10-31")).toEqual({
      from: "2026-10-01",
      to: "2026-10-31",
    });
    expect(of("from=2026-13-01&to=2026-10-31")).toEqual({ preset: "30d" });
  });
});

describe("deltaTone", () => {
  it("colours by direction", () => {
    expect(deltaTone("higher", 8)).toBe("good");
    expect(deltaTone("higher", -0.1)).toBe("bad");
    expect(deltaTone("lower", 1)).toBe("bad");
    expect(deltaTone("lower", -1)).toBe("good");
    expect(deltaTone("neutral", 3)).toBe("neutral");
    expect(deltaTone("higher", 0)).toBe("neutral");
  });
});

describe("bucketLabel", () => {
  it("day, clipped week, week across months and month", () => {
    expect(bucketLabel({ from: "2026-11-07", to: "2026-11-07" }, "day")).toBe("7 Nov");
    expect(bucketLabel({ from: "2026-09-08", to: "2026-09-13" }, "week")).toBe("8–13 Sep");
    expect(bucketLabel({ from: "2026-11-30", to: "2026-12-06" }, "week")).toBe("30 Nov – 6 Dec");
    expect(bucketLabel({ from: "2026-12-01", to: "2026-12-06" }, "month")).toBe("Dec 2026");
  });
});
