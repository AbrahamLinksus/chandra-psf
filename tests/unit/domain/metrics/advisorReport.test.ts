/* eslint-disable max-lines-per-function -- describe blocks group several tests */
import { describe, expect, it } from "vitest";
import { computeAdvisorReport } from "@/domain/metrics/advisorReport";
import { advisorScore, weightedScore } from "@/domain/metrics/advisorScore";
import { resolvePeriod } from "@/domain/metrics/period";
import { computeOverview } from "@/domain/metrics/overview";
import type { ResolvedPeriod } from "@/domain/reportTypes";
import type { AnswerMap } from "@/domain/types";
import { advisor, answerSet, buildInput, type Seed, TODAY } from "./reportFixtures";

function period(preset: "7d" | "30d"): ResolvedPeriod {
  const r = resolvePeriod({ preset }, TODAY);
  if (!r.ok) throw new Error("period");
  return r.period;
}

/** Suresh, S-31. Current 7 Nov-6 Dec: 20 links, 15 responses. Previous 8 Oct-6 Nov: 20 links, 12 responses. */
function s31(): { seeds: Seed[] } {
  const cur = answerSet(
    [1, ...Array<number>(4).fill(5), ...Array<number>(10).fill(4)],
    [5, 2, ...Array<number>(5).fill(5), ...Array<number>(8).fill(4)],
    { q2: 12, q7: 11, q6: 15, q9: 14, q5: 12 },
  );
  const prev = answerSet(
    [2, ...Array<number>(4).fill(5), ...Array<number>(7).fill(4)],
    [4, 2, 5, 5, ...Array<number>(8).fill(4)],
    { q2: 9, q7: 8, q6: 8, q9: 9, q5: 9 },
  );
  const flagged: AnswerMap[] = [
    { Q10: "Yes", Q10a: "Evening (3 PM–6 PM)" },
    {},
    { Q10: "Yes", Q10a: "Morning (9 AM–12 PM)" },
  ];
  const withExtras = cur.map((a, i) => ({ ...a, ...flagged[i] }));
  const prevExtras: AnswerMap[] = prev.map((a, i) => ({
    ...a,
    ...(i === 3 ? { Q10: "Yes" as const } : {}),
    ...(i === 5 ? { Q8: 1 } : {}),
  }));
  const seeds: Seed[] = [];
  const names = ["JC-24-1042", "JC-24-1063", "JC-24-1071"];
  withExtras.forEach((answers, i) =>
    seeds.push({
      n: i,
      serviceDate: "2026-11-20",
      answers,
      ...(names[i] ? { jobCardNo: names[i] } : {}),
    }),
  );
  for (let i = 15; i < 20; i++) seeds.push({ n: i, serviceDate: "2026-11-21" });
  prevExtras.forEach((answers, i) =>
    seeds.push({ n: 100 + i, serviceDate: "2026-10-20", answers }),
  );
  for (let i = 12; i < 20; i++) seeds.push({ n: 100 + i, serviceDate: "2026-10-21" });
  return { seeds };
}

describe("advisor report (S-31)", () => {
  const { seeds } = s31();
  const input = buildInput(seeds, [
    { responseId: "r0", status: "resolved" },
    { responseId: "r2", status: "open" },
    { responseId: "r104", status: "open" },
    { responseId: "r105", status: "resolved" },
  ]);
  const report = computeAdvisorReport(input, advisor("a1"), period("30d"));

  it("core numbers vs the previous period", () => {
    expect(report.core.score).toEqual({ value: 82, previous: 74, delta: 8 });
    expect(report.core.avgBehaviour).toEqual({ value: 4.3, previous: 4, delta: 0.3 });
    expect(report.core.onTimePercent).toEqual({ value: 80, previous: 75, delta: 5 });
    expect(report.core.avgSatisfaction).toEqual({ value: 4.1, previous: 4.2, delta: -0.1 });
  });

  it("volume numbers", () => {
    expect(report.volume.linksSent).toEqual({ value: 20, previous: 20, delta: 0 });
    expect(report.volume.responses).toEqual({ value: 15, previous: 12, delta: 3 });
    expect(report.volume.responseRate).toEqual({ value: 75, previous: 60, delta: 15 });
  });

  it("problems", () => {
    expect(report.problems.lowRatings).toMatchObject({ value: 2, previous: 3, delta: -1 });
    expect(report.problems.callbacks).toMatchObject({ value: 2, previous: 1, delta: 1 });
    expect(report.problems.alertsRaised.value).toBe(2);
    expect(report.problems.alertsResolved.value).toBe(1);
  });

  it("lists the flagged responses with their alert status", () => {
    expect(report.flaggedTotal).toBe(3);
    expect(report.flagged.map((f) => [f.jobCardNo, f.alertStatus])).toEqual([
      ["JC-24-1042", "resolved"],
      ["JC-24-1063", null],
      ["JC-24-1071", "open"],
    ]);
    expect(report.flagged[0]).toMatchObject({
      lowRatings: [{ code: "Q1", rating: 1 }],
      callback: true,
      callbackSlot: "Evening (3 PM–6 PM)",
    });
  });

  it("trend: 30 day buckets whose responses add up", () => {
    expect(report.trend.granularity).toBe("day");
    expect(report.trend.buckets).toHaveLength(30);
    expect(report.trend.buckets.reduce((n, b) => n + b.responses, 0)).toBe(15);
  });

  it("equals the Overview's advisor row and rate for the same advisor and dates", () => {
    const f = { from: report.period.from, to: report.period.to, advisorId: "a1" };
    const overview = computeOverview(input, f);
    const row = overview.advisors[0];
    expect(row).toBeDefined();
    expect(report.core.score.value).toBe(row?.score);
    expect(report.core.avgBehaviour.value).toBe(row?.avgBehaviour);
    expect(report.core.onTimePercent.value).toBe(row?.onTimePercent);
    expect(report.core.avgSatisfaction.value).toBe(row?.avgSatisfaction);
    expect(report.volume.responses.value).toBe(row?.responses);
    expect(report.volume.responseRate.value).toBe(overview.kpis.responseRate.value);
    expect(report.categoryScores).toEqual(overview.categoryScores);
  });
});

describe("advisor report, no responses (S-32)", () => {
  const seeds: Seed[] = [0, 1, 2, 3].map((n) => ({ n, serviceDate: "2026-12-02" }));
  const report = computeAdvisorReport(buildInput(seeds), advisor("a1"), period("7d"));

  it("links 4, responses 0, rate 0 % with previous null", () => {
    expect(report.period.from).toBe("2026-11-30");
    expect(report.volume.linksSent).toEqual({ value: 4, previous: 0, delta: 4 });
    expect(report.volume.responses.value).toBe(0);
    expect(report.volume.responseRate).toEqual({ value: 0, previous: null, delta: null });
  });

  it("every other number is null with no delta", () => {
    const others = [...Object.values(report.core), ...Object.values(report.problems)];
    for (const m of others) expect(m).toEqual({ value: null, previous: null, delta: null });
    expect(report.categoryScores.every((c) => c.score === null)).toBe(true);
    expect(report.flagged).toEqual([]);
  });
});

describe("one response, no minimum (S-33)", () => {
  const one: AnswerMap = { Q4: 4, Q1: 4, Q2: "Yes", Q7: "Yes", Q5: "No", Q6: "Yes", Q9: "Yes" };

  it("weightedScore is 78 (77.5) while advisorScore stays null", () => {
    expect(weightedScore([one])).toBe(78);
    expect(advisorScore([one])).toBeNull();
  });

  it("the report shows 78, 4.0 and 0 % on time from one response", () => {
    const input = buildInput([{ n: 1, serviceDate: "2026-11-20", answers: one }]);
    const report = computeAdvisorReport(input, advisor("a1"), period("30d"));
    expect(report.core.score.value).toBe(78);
    expect(report.core.avgBehaviour.value).toBe(4);
    expect(report.core.onTimePercent.value).toBe(0);
    expect(
      computeOverview(input, { from: report.period.from, to: report.period.to }).advisors[0]?.score,
    ).toBeNull();
  });

  it("weightedScore with no answers is null", () => {
    expect(weightedScore([])).toBeNull();
  });
});
