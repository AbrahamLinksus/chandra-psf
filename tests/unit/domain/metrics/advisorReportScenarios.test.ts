/* eslint-disable max-lines-per-function -- one describe per SPEC scenario */
import { describe, expect, it } from "vitest";
import { computeAdvisorMatrix } from "@/domain/metrics/advisorMatrix";
import { computeAdvisorReport } from "@/domain/metrics/advisorReport";
import { matrixBand } from "@/domain/metrics/bands";
import { defaultFilters } from "@/domain/metrics/filters";
import { computeOverview } from "@/domain/metrics/overview";
import { resolvePeriod } from "@/domain/metrics/period";
import type {
  AdvisorInfo,
  AdvisorMatrix,
  AdvisorReport,
  PeriodInput,
  ReportAlert,
} from "@/domain/reportTypes";
import {
  flaggedRows,
  numberRows,
  printedLine,
  printTitle,
  rangeLabel,
  toPrintable,
} from "@/features/admin-advisor-reports/print/printRows";
import { scenarioRows, type ScenarioRow, type Who } from "./advisorScenarioData";
import { advisor, buildInput, NOW, type Seed, TODAY } from "./reportFixtures";

const PEOPLE: Record<Who, AdvisorInfo> = {
  suresh: advisor("suresh", { name: "Suresh" }),
  karthik: advisor("karthik", { name: "Karthik" }),
  vijay: advisor("vijay", { name: "Vijay", active: false }),
  arun: advisor("arun", { name: "Arun" }),
  anand: advisor("anand", {
    name: "Anand",
    branchId: "b2",
    branchName: "Tambaram",
  }),
};
const ALL = Object.values(PEOPLE);

function inputOf(rows: ScenarioRow[]) {
  const seeds: Seed[] = rows.map((r, n) => ({
    n,
    advisorId: r.who,
    serviceDate: r.date,
    jobCardNo: r.jobCardNo ?? r.key,
    ...(r.answers ? { answers: r.answers } : {}),
    ...(r.submittedAt ? { submittedAt: r.submittedAt } : {}),
  }));
  const alerts: ReportAlert[] = rows.flatMap((r, n) =>
    r.alert ? [{ responseId: `r${String(n)}`, status: r.alert }] : [],
  );
  return buildInput(seeds, alerts);
}

function report(who: Who, p: PeriodInput, rows = scenarioRows()): AdvisorReport {
  const r = resolvePeriod(p, TODAY);
  if (!r.ok) throw new Error(`period ${r.problem}`);
  return computeAdvisorReport(inputOf(rows), PEOPLE[who], r.period);
}

function matrix(
  q: Parameters<typeof computeAdvisorMatrix>[2],
  rows = scenarioRows(),
): AdvisorMatrix {
  return computeAdvisorMatrix(inputOf(rows), ALL, q, TODAY);
}

describe("S-31 previous-period comparison", () => {
  const r = report("suresh", { preset: "30d" });

  it("headline numbers with the exact values and changes from the SPEC", () => {
    expect(r.period).toMatchObject({ from: "2026-11-07", to: "2026-12-06" });
    expect(r.period.previous).toEqual({ from: "2026-10-08", to: "2026-11-06" });
    expect(r.core.score).toEqual({ value: 82, previous: 74, delta: 8 });
    expect(r.core.avgBehaviour).toEqual({ value: 4.3, previous: 4, delta: 0.3 });
    expect(r.core.onTimePercent).toEqual({ value: 80, previous: 75, delta: 5 });
    expect(r.core.avgSatisfaction).toEqual({ value: 4.1, previous: 4.2, delta: -0.1 });
    expect(r.volume.linksSent).toEqual({ value: 20, previous: 20, delta: 0 });
    expect(r.volume.responses).toEqual({ value: 15, previous: 12, delta: 3 });
    expect(r.volume.responseRate).toEqual({ value: 75, previous: 60, delta: 15 });
    expect(r.problems.lowRatings).toMatchObject({ value: 2, previous: 3, delta: -1 });
    expect(r.problems.callbacks).toMatchObject({ value: 2, previous: 1, delta: 1 });
    expect(r.problems.alertsRaised).toMatchObject({ value: 2, previous: 2, delta: 0 });
    expect(r.problems.alertsResolved.value).toBe(1);
  });

  it("flagged list: three rows newest first with Resolved / No alert / Open", () => {
    expect(r.flaggedTotal).toBe(3);
    expect(r.flagged.map((f) => [f.jobCardNo, f.alertStatus])).toEqual([
      ["JC-24-1042", "resolved"],
      ["JC-24-1063", null],
      ["JC-24-1071", "open"],
    ]);
    expect(r.flagged.map((f) => f.serviceDate)).toEqual(["2026-11-25", "2026-11-24", "2026-11-23"]);
  });
});

describe("S-32 a period with no responses", () => {
  const r = report("karthik", { preset: "7d" });

  it("links 4 up 4, responses 0, rate 0 % with no previous, everything else null", () => {
    expect(r.period).toMatchObject({ from: "2026-11-30", to: "2026-12-06" });
    expect(r.period.previous).toEqual({ from: "2026-11-23", to: "2026-11-29" });
    expect(r.volume.linksSent).toEqual({ value: 4, previous: 0, delta: 4 });
    expect(r.volume.responses.value).toBe(0);
    expect(r.volume.responseRate).toEqual({ value: 0, previous: null, delta: null });
    const rest = [...Object.values(r.core), ...Object.values(r.problems)];
    for (const m of rest) expect(m).toEqual({ value: null, previous: null, delta: null });
    expect(r.categoryScores).toHaveLength(5);
    expect(r.categoryScores.every((c) => c.score === null)).toBe(true);
    expect(r.flagged).toEqual([]);
    expect(r.trend.buckets.every((b) => b.responses === 0 && b.score === null)).toBe(true);
  });

  it("never yields NaN or Infinity anywhere in the report", () => {
    const nums = JSON.stringify(r, (_k, v: unknown) =>
      typeof v === "number" && !Number.isFinite(v) ? "BAD" : v,
    );
    expect(nums).not.toContain("BAD");
  });

  it("an empty period far from any data has no rate at all", () => {
    const e = report("suresh", { from: "2026-01-01", to: "2026-01-31" });
    expect(e.volume.linksSent.value).toBe(0);
    expect(e.volume.responseRate.value).toBeNull();
    expect(e.core.score.value).toBeNull();
  });
});

describe("S-33 one response, no minimum", () => {
  it("report Score 78, behaviour 4.0, on time 0 %; Matrix cell 78 / 1 green; Overview score null", () => {
    const r = report("arun", { preset: "30d" });
    expect(r.core.score.value).toBe(78);
    expect(r.core.avgBehaviour.value).toBe(4);
    expect(r.core.onTimePercent.value).toBe(0);
    expect(r.volume.responses.value).toBe(1);
    const m = matrix({ months: 6, metric: "score" });
    const cell = m.rows.find((x) => x.name === "Arun")?.cells[4];
    expect(cell).toEqual({ value: 78, responses: 1 });
    expect(matrixBand("score", cell?.value ?? null)).toBe("good");
    const ov = computeOverview(inputOf(scenarioRows()), { from: r.period.from, to: r.period.to });
    expect(ov.advisors.find((a) => a.advisorId === "arun")?.score).toBeNull();
  });
});

describe("S-34 scope (domain side)", () => {
  it("a branch filter keeps only that branch's advisors and names no other advisor", () => {
    const m = matrix({ months: 12, metric: "responses", branchId: "b2" });
    expect(m.rows.map((x) => `${x.name} ${x.branchName}`)).toEqual(["Anand Tambaram"]);
    expect(JSON.stringify(m)).not.toMatch(/Suresh|Karthik|Vijay|Arun|Velachery/);
    const all = matrix({ months: 12, metric: "responses" });
    expect(all.rows.map((x) => `${x.name} ${x.branchName}`)).toContain("Suresh Velachery");
    expect(all.rows.map((x) => `${x.name} ${x.branchName}`)).toContain("Anand Tambaram");
  });
});

describe("S-35 deactivated advisor", () => {
  it("Last 3 months: Inactive, links 9, responses 7, Score 64; Last 7 days all null", () => {
    const r = report("vijay", { from: "2026-09-08", to: "2026-12-06" });
    expect(r.advisor.active).toBe(false);
    expect(r.volume.linksSent.value).toBe(9);
    expect(r.volume.responses.value).toBe(7);
    expect(r.core.score.value).toBe(64);
    const week = report("vijay", { preset: "7d" });
    expect(week.core.score.value).toBeNull();
    expect(week.volume.responses.value).toBe(0);
  });

  it("Matrix 12 months: Sep - Nov filled, Dec empty; 6 months still shows him", () => {
    const m = matrix({ months: 12, metric: "score" });
    const row = m.rows.find((x) => x.name === "Vijay");
    expect(row?.active).toBe(false);
    const byMonth = new Map(m.months.map((mm, i) => [mm.month, row?.cells[i]?.value ?? null]));
    expect(byMonth.get("2026-09")).not.toBeNull();
    expect(byMonth.get("2026-10")).not.toBeNull();
    expect(byMonth.get("2026-11")).not.toBeNull();
    expect(byMonth.get("2026-12")).toBeNull();
    const six = matrix({ months: 6, metric: "score" });
    expect(six.rows.some((x) => x.name === "Vijay")).toBe(true);
  });

  it("the row is hidden once no shown month has a link of his", () => {
    const m = computeAdvisorMatrix(
      inputOf(scenarioRows()),
      ALL,
      { months: 6, metric: "score" },
      "2027-06-10",
    );
    expect(m.rows.some((x) => x.name === "Vijay")).toBe(false);
  });
});

describe("S-36 Matrix colours and a month boundary", () => {
  const m = matrix({ months: 6, metric: "score" });
  const cells = (name: string) => m.rows.find((x) => x.name === name)?.cells;
  const idx = (month: string) => m.months.findIndex((x) => x.month === month);

  it("Suresh Oct 74 / 12 amber, Nov 82 / 14 green", () => {
    expect(m.months.map((x) => x.month)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    const oct = cells("Suresh")?.[idx("2026-10")];
    const nov = cells("Suresh")?.[idx("2026-11")];
    expect(oct).toEqual({ value: 74, responses: 12 });
    expect(nov).toEqual({ value: 82, responses: 14 });
    expect(matrixBand("score", oct?.value ?? null)).toBe("fair");
    expect(matrixBand("score", nov?.value ?? null)).toBe("good");
  });

  it("Karthik Oct 50 / 4 amber, Nov 49 / 5 red, Dec empty and uncoloured", () => {
    const row = cells("Karthik");
    expect(row?.[idx("2026-10")]).toEqual({ value: 50, responses: 4 });
    expect(row?.[idx("2026-11")]).toEqual({ value: 49, responses: 5 });
    expect(row?.[idx("2026-12")]).toEqual({ value: null, responses: 0 });
    expect(matrixBand("score", 50)).toBe("fair");
    expect(matrixBand("score", 49)).toBe("poor");
    expect(matrixBand("score", null)).toBe("none");
  });

  it("JC-24-1099 (serviced 28 Nov, answered 2 Dec) counts in November", () => {
    const rows = scenarioRows();
    const one = rows.find((r) => r.jobCardNo === "JC-24-1099");
    expect(one).toMatchObject({ date: "2026-11-28", submittedAt: "2026-12-02T05:00:00.000Z" });
    const dec = cells("Suresh")?.[idx("2026-12")];
    expect(dec?.responses).toBe(1); // only the 3 Dec service
  });

  it("metric Responses gives plain counts and no colour", () => {
    const counts = matrix({ months: 6, metric: "responses" });
    const nov = counts.rows.find((x) => x.name === "Suresh")?.cells[4];
    expect(nov?.value).toBe(14);
    expect(matrixBand("responses", nov?.value ?? null)).toBe("none");
  });

  it("a cell equals the report for the same calendar month (1 - 30 Nov)", () => {
    const nov = report("suresh", { from: "2026-11-01", to: "2026-11-30" });
    expect([nov.core.score.value, nov.volume.responses.value]).toEqual([82, 14]);
  });
});

describe("S-37 deleted and erased responses", () => {
  it("one fewer response gives 14 and 70 %; restored it is 15 and 75 %", () => {
    const rows = scenarioRows();
    // a deleted response leaves its link (the visit) behind
    const dropped = rows.map((r) => (r.key === "SC4" ? { ...r, answers: null } : r));
    const del = report("suresh", { preset: "30d" }, dropped);
    expect([del.volume.responses.value, del.volume.responseRate.value]).toEqual([14, 70]);
    const back = report("suresh", { preset: "30d" }, rows);
    expect([back.volume.responses.value, back.volume.responseRate.value]).toEqual([15, 75]);
  });

  it("a deleted flagged response leaves the list", () => {
    const rows = scenarioRows().filter((r) => r.jobCardNo !== "JC-24-1063");
    const r = report("suresh", { preset: "30d" }, rows);
    expect(r.flagged.map((f) => f.jobCardNo)).toEqual(["JC-24-1042", "JC-24-1071"]);
  });
});

describe("S-38 print data", () => {
  const r = report("suresh", { preset: "30d" });
  const printable = toPrintable(r);

  it("header lines and file name", () => {
    expect(rangeLabel(r.period)).toBe("7 Nov – 6 Dec 2026");
    expect(rangeLabel(r.period.previous)).toBe("8 Oct – 6 Nov 2026");
    expect(printedLine(new Date("2026-12-06T08:35:00Z"), "Meena")).toBe(
      "Printed 6 Dec 2026, 14:05 IST by Meena",
    );
    expect(printTitle("Suresh", r.period)).toBe("Advisor report – Suresh – 7 Nov–6 Dec 2026");
  });

  it("numbers rows carry signed changes; category table has five rows", () => {
    const rows = numberRows(printable);
    expect(rows.find((x) => x.label === "Score /100")).toMatchObject({
      value: "82",
      previous: "74",
      change: "+8 ▲",
    });
    expect(rows.find((x) => x.label.startsWith("Avg overall"))).toMatchObject({
      value: "4.1",
      previous: "4.2",
      change: "−0.1 ▼",
    });
    expect(r.categoryScores).toHaveLength(5);
  });

  it("flagged rows show job card numbers and no names or phones", () => {
    expect(flaggedRows(printable.flagged).map((x) => x.jobCard)).toEqual([
      "JC-24-1042",
      "JC-24-1063",
      "JC-24-1071",
    ]);
    expect(JSON.stringify(printable)).not.toMatch(/customerName|"phone"/);
  });
});

describe("Regression: report equals the Overview and the 30-day default (D-57)", () => {
  it("Score, behaviour, on time, satisfaction, responses and rate match the Overview", () => {
    const r = report("suresh", { preset: "30d" });
    const input = inputOf(scenarioRows());
    const ov = computeOverview(input, {
      from: r.period.from,
      to: r.period.to,
      advisorId: "suresh",
    });
    const row = ov.advisors.find((a) => a.advisorId === "suresh");
    expect(r.core.score.value).toBe(row?.score);
    expect(r.core.avgBehaviour.value).toBe(row?.avgBehaviour);
    expect(r.core.onTimePercent.value).toBe(row?.onTimePercent);
    expect(r.core.avgSatisfaction.value).toBe(row?.avgSatisfaction);
    expect(r.volume.responses.value).toBe(row?.responses);
    expect(r.volume.responseRate.value).toBe(ov.kpis.responseRate.value);
  });

  it("the Overview's default range is exactly the report's Last 30 days", () => {
    const f = defaultFilters(NOW);
    const p = resolvePeriod({ preset: "30d" }, TODAY);
    expect(f).toEqual({ from: "2026-11-07", to: "2026-12-06" });
    expect(p.ok && { from: p.period.from, to: p.period.to }).toEqual(f);
  });
});
