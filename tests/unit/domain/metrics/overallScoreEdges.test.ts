import { describe, expect, it } from "vitest";
import { buildCategories } from "@/domain/metrics/categories";
import { computeOverview } from "@/domain/metrics/overview";
import { overallScore } from "@/domain/metrics/overallScore";
import type { AnswerMap } from "@/domain/types";
import { build, F } from "../../admin-overview/overviewFixtures";

const A: AnswerMap = {
  Q1: 5,
  Q2: "Yes",
  Q3: "No",
  Q4: 4,
  Q5: "Yes",
  Q6: "Yes",
  Q7: "Yes",
  Q8: 3,
  Q9: "Yes",
};
const B: AnswerMap = {
  Q1: 2,
  Q2: "Partially",
  Q3: "Yes",
  Q4: 1,
  Q5: "No",
  Q6: "Yes",
  Q7: "No",
  Q8: 2,
  Q9: "No",
};

describe("overallScore: every mark value", () => {
  it.each([
    [1, 10],
    [2, 30],
    [3, 50],
    [4, 70],
    [5, 100],
  ])("rating %i alone earns %i of 100", (rating, expected) => {
    expect(overallScore([{ Q1: rating }])).toBe(expected);
    expect(overallScore([{ Q4: rating }])).toBe(expected);
    expect(overallScore([{ Q8: rating }])).toBe(expected);
  });

  it.each([
    ["Yes", 100],
    ["Partially", 50],
    ["No", 0],
  ])("Q2 %s earns %i", (v, expected) => {
    expect(overallScore([{ Q2: v }])).toBe(expected);
  });

  it.each(["Q5", "Q6", "Q7", "Q9"] as const)("%s Yes = 1 mark, No = 0", (code) => {
    expect(overallScore([{ [code]: "Yes" }])).toBe(100);
    expect(overallScore([{ [code]: "No" }])).toBe(0);
  });

  it("Q3 is reversed: No = 1 mark, Yes = 0", () => {
    expect(overallScore([{ Q3: "No" }])).toBe(100);
    expect(overallScore([{ Q3: "Yes" }])).toBe(0);
  });

  it("a yes/no question never earns half a mark from Partially", () => {
    expect(overallScore([{ Q5: "Partially" }])).toBeNull();
    expect(overallScore([{ Q3: "Partially" }])).toBeNull();
  });

  it("values outside the sheet are ignored, not scored as 0", () => {
    expect(overallScore([{ Q1: 0 }])).toBeNull();
    expect(overallScore([{ Q1: 6 }])).toBeNull();
    expect(overallScore([{ Q1: "5" }])).toBeNull();
    expect(overallScore([{ Q2: "Maybe" }])).toBeNull();
  });
});

describe("overallScore: what is never counted", () => {
  it("follow-ups and Q10 never change the score", () => {
    const noisy: AnswerMap = {
      ...A,
      Q1a: { options: ["Other"], text: "x" },
      Q2a: "text",
      Q3a: { options: ["Brakes"] },
      Q4a: { options: ["Other"] },
      Q5a: "1 Day",
      Q6a: { options: ["Other"] },
      Q8a: { options: ["Other"] },
      Q9a: "Yes",
      Q10: "Yes",
      Q10a: "Yes",
    };
    expect(overallScore([noisy])).toBe(overallScore([A]));
    expect(overallScore([{ Q10: "Yes", Q9a: "Yes", Q3a: "No" }])).toBeNull();
  });

  it("a partially answered response counts only the answered questions", () => {
    expect(overallScore([{ Q1: 5, Q2: "Partially" }])).toBe(75);
    expect(overallScore([A, { Q1: 1 }])).toBe(Math.round(((82 + 1) / (90 + 10)) * 100));
  });
});

describe("overallScore: rounding", () => {
  it("rounds x.5 up (12.5 -> 13, 87.5 -> 88)", () => {
    expect(overallScore([{ Q1: 2, Q4: 1, Q8: 1, Q5: "No" }])).toBe(13);
    expect(overallScore([{ Q1: 5, Q4: 5, Q5: "Yes", Q8: 3 }])).toBe(88);
  });
  it("never leaves 0..100 or returns NaN", () => {
    expect(overallScore([{ Q1: 1, Q2: "No", Q3: "Yes" }])).toBe(3);
    expect(overallScore([{ Q1: 5 }, { Q1: 5 }])).toBe(100);
  });
});

describe("computeOverview.overall (T-53)", () => {
  it("S-39: 58 over 2 responses, 91 over 1", () => {
    expect(computeOverview(build([{ answers: A }, { answers: B }]), F).overall).toEqual({
      score: 58,
      responses: 2,
    });
    expect(computeOverview(build([{ answers: A }]), F).overall).toEqual({
      score: 91,
      responses: 1,
    });
  });

  it("S-41: nothing in scope gives null with 0 responses", () => {
    expect(computeOverview(build([]), F).overall).toEqual({ score: null, responses: 0 });
    expect(computeOverview(build([{}, {}]), F).overall).toEqual({ score: null, responses: 0 });
  });

  it("a visit with no response and a response outside the filters are not counted", () => {
    const out = build([{ answers: A }, { answers: B, card: { serviceDate: "2020-01-01" } }, {}]);
    expect(computeOverview(out, F).overall).toEqual({ score: 91, responses: 1 });
  });

  it("the five category scores are unchanged on the same data (Pricing 43.8)", () => {
    const data = computeOverview(build([{ answers: A }, { answers: B }]), F);
    expect(data.categoryScores).toEqual(buildCategories([A, B]));
    expect(data.categoryScores).toHaveLength(5);
    expect(data.categoryScores.find((c) => c.step === 4)?.score).toBe(43.8);
  });
});
