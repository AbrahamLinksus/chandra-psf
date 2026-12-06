import { describe, expect, it } from "vitest";
import { computeAdvisorReport } from "@/domain/metrics/advisorReport";
import { computeAdvisorMatrix } from "@/domain/metrics/advisorMatrix";
import { bucketsFor, resolvePeriod } from "@/domain/metrics/period";
import { computeOverview } from "@/domain/metrics/overview";
import type { ResolvedPeriod } from "@/domain/reportTypes";
import type { AnswerMap } from "@/domain/types";
import { advisor, buildInput, TODAY } from "./reportFixtures";

const GOOD: AnswerMap = { Q4: 5, Q1: 5, Q2: "Yes", Q7: "Yes", Q5: "Yes", Q6: "Yes", Q9: "Yes" };
const LOW: AnswerMap = { ...GOOD, Q1: 1 };

function resolve(p: Parameters<typeof resolvePeriod>[0], today = TODAY): ResolvedPeriod {
  const r = resolvePeriod(p, today);
  if (!r.ok) throw new Error(r.problem);
  return r.period;
}

describe("leap year", () => {
  const today = "2028-03-10";
  it("365d ending 10 Mar 2028 includes 29 Feb as the last day of the Feb bucket", () => {
    const p = resolve({ preset: "365d" }, today);
    expect(p).toMatchObject({ from: "2027-03-12", to: today, days: 365 });
    const feb = bucketsFor(p).find((b) => b.from === "2028-02-01");
    expect(feb).toEqual({ from: "2028-02-01", to: "2028-02-29", granularity: "month" });
  });

  it("a response on 29 Feb 2028 lands in the report", () => {
    const input = buildInput([{ n: 1, serviceDate: "2028-02-29", answers: GOOD }]);
    const report = computeAdvisorReport(input, advisor("a1"), resolve({ preset: "30d" }, today));
    expect(report.volume.responses.value).toBe(1);
    expect(report.trend.buckets.find((b) => b.from === "2028-02-29")?.responses).toBe(1);
  });

  it("29 Feb 2027 is not a real date", () => {
    expect(resolvePeriod({ from: "2027-02-29", to: "2027-03-01" }, today)).toEqual({
      ok: false,
      problem: "bad_date",
    });
  });
});

describe("custom range of exactly 1 day", () => {
  const p = resolve({ from: "2026-12-06", to: "2026-12-06" });
  it("previous is the day before, one bucket", () => {
    expect(p).toMatchObject({ days: 1, previous: { from: "2026-12-05", to: "2026-12-05" } });
    expect(bucketsFor(p)).toEqual([{ from: "2026-12-06", to: "2026-12-06", granularity: "day" }]);
  });

  it("report counts only that day against the day before", () => {
    const input = buildInput([
      { n: 1, serviceDate: "2026-12-06", answers: GOOD },
      { n: 2, serviceDate: "2026-12-05", answers: LOW },
      { n: 3, serviceDate: "2026-12-04", answers: LOW },
    ]);
    const r = computeAdvisorReport(input, advisor("a1"), p);
    expect(r.volume.responses).toEqual({ value: 1, previous: 1, delta: 0 });
    expect(r.problems.lowRatings).toMatchObject({ value: 0, previous: 1 });
    expect(r.trend.buckets).toHaveLength(1);
  });
});

describe("IST day boundaries", () => {
  it("bucketing follows the IST service date, not the UTC submit time", () => {
    // submitted 5 Dec 20:00 UTC = 6 Dec 01:30 IST, but serviced on 5 Dec
    const input = buildInput([
      { n: 1, serviceDate: "2026-12-05", answers: GOOD, submittedAt: "2026-12-05T20:00:00.000Z" },
      { n: 2, serviceDate: "2026-12-06", answers: GOOD, submittedAt: "2026-12-05T18:31:00.000Z" },
    ]);
    const r = computeAdvisorReport(input, advisor("a1"), resolve({ preset: "7d" }));
    const by = (d: string) => r.trend.buckets.find((b) => b.from === d)?.responses;
    expect(by("2026-12-05")).toBe(1);
    expect(by("2026-12-06")).toBe(1);
  });

  it("matrix: 30 Nov and 1 Dec fall in different columns", () => {
    const input = buildInput([
      { n: 1, serviceDate: "2026-11-30", answers: GOOD },
      { n: 2, serviceDate: "2026-12-01", answers: GOOD },
    ]);
    const m = computeAdvisorMatrix(
      input,
      [advisor("a1", { name: "S" })],
      { months: 6, metric: "responses" },
      TODAY,
    );
    expect(m.rows[0]?.cells.map((c) => c.value)).toEqual([null, null, null, null, 1, 1]);
  });

  it("a service date after today (UTC ahead of IST edge) is excluded from the last month", () => {
    const input = buildInput([{ n: 1, serviceDate: "2026-12-07", answers: GOOD }]);
    const m = computeAdvisorMatrix(
      input,
      [advisor("a1", { name: "S" })],
      { months: 6, metric: "responses" },
      TODAY,
    );
    expect(m.rows[0]?.cells[5]?.value).toBeNull();
  });
});

describe("matrix inactive advisors", () => {
  const input = buildInput([
    { n: 1, advisorId: "old", serviceDate: "2026-11-10" },
    { n: 2, advisorId: "older", serviceDate: "2025-01-10" },
  ]);
  const advisors = [
    advisor("old", { name: "Old", active: false }),
    advisor("older", { name: "Older", active: false }),
    advisor("none", { name: "None", active: false }),
    advisor("live", { name: "Live" }),
  ];
  const m = computeAdvisorMatrix(input, advisors, { months: 6, metric: "score" }, TODAY);

  it("keeps inactive advisors with links in the shown months, drops others", () => {
    expect(m.rows.map((r) => r.name)).toEqual(["Live", "Old"]);
  });

  it("an active advisor with no data stays with empty cells", () => {
    const live = m.rows.find((r) => r.name === "Live");
    expect(live?.cells.every((c) => c.value === null && c.responses === 0)).toBe(true);
  });
});

describe("flagged list", () => {
  it("erased customer is null; alert status resolved vs open vs none", () => {
    const seeds = [1, 2, 3].map((n) => ({ n, serviceDate: "2026-11-20", answers: LOW }));
    const input = buildInput(seeds, [
      { responseId: "r1", status: "resolved" },
      { responseId: "r2", status: "open" },
    ]);
    const first = input.responses[0];
    if (first) first.jobCard = { ...first.jobCard, customerName: "" };
    const r = computeAdvisorReport(input, advisor("a1"), resolve({ preset: "30d" }));
    const byId = new Map(r.flagged.map((f) => [f.responseId, f]));
    expect(byId.get("r1")).toMatchObject({ customerName: null, alertStatus: "resolved" });
    expect(byId.get("r2")).toMatchObject({ customerName: "Customer", alertStatus: "open" });
    expect(byId.get("r3")?.alertStatus).toBeNull();
    expect(r.problems.alertsRaised.value).toBe(2);
    expect(r.problems.alertsResolved.value).toBe(1);
  });

  it("caps the list but keeps the total", () => {
    const seeds = Array.from({ length: 600 }, (_, n) => ({
      n,
      serviceDate: "2026-11-20",
      answers: LOW,
    }));
    const r = computeAdvisorReport(buildInput(seeds), advisor("a1"), resolve({ preset: "30d" }));
    expect(r.flaggedTotal).toBe(600);
    expect(r.flagged.length).toBe(500);
  });
});

describe("equality guard vs Overview", () => {
  it("score, behaviour, on-time, satisfaction, responses and rate match on mixed data", () => {
    const answers: AnswerMap[] = [GOOD, LOW, { ...GOOD, Q4: 3, Q5: "No" }, { ...GOOD, Q1: 3 }];
    const seeds = [
      ...answers.map((a, i) => ({ n: i, serviceDate: "2026-11-15", answers: a })),
      { n: 10, serviceDate: "2026-11-16" },
      { n: 11, serviceDate: "2026-11-16", cancelled: true },
      { n: 12, advisorId: "a2", serviceDate: "2026-11-16", answers: GOOD },
    ];
    const input = buildInput(seeds);
    const p = resolve({ preset: "30d" });
    const report = computeAdvisorReport(input, advisor("a1"), p);
    const f = { from: p.from, to: p.to, advisorId: "a1" };
    const o = computeOverview(input, f);
    const row = o.advisors.find((a) => a.advisorId === "a1") ?? o.advisors[0];
    expect(row).toBeDefined();
    expect(report.core.score.value).toBe(row?.score);
    expect(report.core.avgBehaviour.value).toBe(row?.avgBehaviour);
    expect(report.core.onTimePercent.value).toBe(row?.onTimePercent);
    expect(report.core.avgSatisfaction.value).toBe(row?.avgSatisfaction);
    expect(report.volume.responses.value).toBe(row?.responses);
    expect(report.volume.responseRate.value).toBe(o.kpis.responseRate.value);
    expect(report.core.score.value).not.toBeNull();
  });
});
