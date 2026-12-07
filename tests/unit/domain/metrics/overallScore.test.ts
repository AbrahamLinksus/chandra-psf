import { describe, expect, it } from "vitest";
import { overallScore } from "@/domain/metrics/overallScore";
import type { AnswerMap } from "@/domain/types";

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

describe("overallScore (PSF mark sheet, D-61)", () => {
  it("S-39: A alone is 8.2 of 9 = 91", () => {
    expect(overallScore([A])).toBe(91);
  });
  it("S-39: A and B is 10.4 of 18 = 58", () => {
    expect(overallScore([A, B])).toBe(58);
  });
  it("S-40: Q3 = Yes earns 0, 7.2 of 9 = 80", () => {
    expect(overallScore([{ ...A, Q3: "Yes" }])).toBe(80);
  });
  it("S-41: nothing answered gives null, never 0 or NaN", () => {
    expect(overallScore([])).toBeNull();
    expect(overallScore([{}])).toBeNull();
  });
  it("ignores follow-ups and Q10; unanswered adds nothing to either side", () => {
    expect(overallScore([{ Q1: 5, Q10: "No", Q4a: { options: ["x"] } }])).toBe(100);
    expect(overallScore([{ Q1: 1 }])).toBe(10);
  });
});
