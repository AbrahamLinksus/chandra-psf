/* eslint-disable max-lines-per-function -- describe blocks group several tests */
import { describe, expect, it } from "vitest";
import { computeAdvisorMatrix, matrixMonths } from "@/domain/metrics/advisorMatrix";
import { matrixBand } from "@/domain/metrics/bands";
import type { AnswerMap } from "@/domain/types";
import { advisor, buildInput, type Seed, TODAY } from "./reportFixtures";

const GOOD: AnswerMap = { Q4: 5, Q1: 5, Q2: "Yes", Q7: "Yes", Q5: "Yes", Q6: "Yes", Q9: "Yes" };

describe("matrixMonths", () => {
  it("6 months ending Dec 2026, the last partial (to date)", () => {
    const m = matrixMonths(6, TODAY);
    expect(m.map((x) => x.month)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(m[4]).toMatchObject({ to: "2026-11-30", partial: false });
    expect(m[5]).toMatchObject({ from: "2026-12-01", to: TODAY, partial: true });
  });
});

describe("computeAdvisorMatrix (S-36)", () => {
  const seeds: Seed[] = [
    {
      n: 1,
      serviceDate: "2026-11-28",
      answers: GOOD,
      jobCardNo: "JC-24-1099",
      submittedAt: "2026-12-02T00:00:00.000Z",
    },
    { n: 2, serviceDate: "2026-10-10", answers: GOOD },
    { n: 3, advisorId: "a2", serviceDate: "2026-11-05", answers: GOOD },
    { n: 4, advisorId: "a2", serviceDate: "2026-12-02" },
    { n: 5, advisorId: "a3", serviceDate: "2026-07-02" },
  ];
  const advisors = [
    advisor("a1", { name: "Suresh" }),
    advisor("a2", { name: "Karthik" }),
    advisor("a3", { name: "Vijay", active: false }),
    advisor("a4", { name: "Gone", active: false }),
  ];
  const input = buildInput(seeds);
  const matrix = computeAdvisorMatrix(input, advisors, { months: 6, metric: "score" }, TODAY);

  it("a service date of 28 Nov lands in the Nov 2026 column", () => {
    const suresh = matrix.rows.find((r) => r.name === "Suresh");
    expect(suresh?.cells[4]).toEqual({ value: 100, responses: 1 });
    expect(suresh?.cells[3]).toEqual({ value: 100, responses: 1 });
    expect(suresh?.cells[5]).toEqual({ value: null, responses: 0 });
    expect(matrixBand("score", suresh?.cells[4]?.value ?? null)).toBe("good");
  });

  it("rows by name; inactive advisors only with a link in the shown months", () => {
    expect(matrix.rows.map((r) => r.name)).toEqual(["Karthik", "Suresh", "Vijay"]);
  });

  it("whole period spans the first month to today", () => {
    expect(matrix.rows.find((r) => r.name === "Suresh")?.whole).toEqual({
      value: 100,
      responses: 2,
    });
  });

  it("Links sent shows '—' for a month without links; Responses are plain counts", () => {
    const links = computeAdvisorMatrix(input, advisors, { months: 6, metric: "linksSent" }, TODAY);
    expect(links.rows.find((r) => r.name === "Karthik")?.cells.map((c) => c.value)).toEqual([
      null,
      null,
      null,
      null,
      1,
      1,
    ]);
    const counts = computeAdvisorMatrix(input, advisors, { months: 6, metric: "responses" }, TODAY);
    expect(counts.rows.find((r) => r.name === "Suresh")?.cells[4]?.value).toBe(1);
  });

  it("branch filter keeps only that branch", () => {
    const other = [advisor("a1", { name: "Suresh", branchId: "b2" }), ...advisors.slice(1)];
    const m = computeAdvisorMatrix(
      input,
      other,
      { months: 6, metric: "score", branchId: "b2" },
      TODAY,
    );
    expect(m.rows.map((r) => r.name)).toEqual(["Suresh"]);
  });
});
