import { describe, expect, it } from "vitest";
import { matrixBand, scoreBand } from "@/domain/metrics/bands";

describe("matrixBand", () => {
  it("Score 75 / 74 / 50 / 49 -> good / fair / fair / poor", () => {
    expect([75, 74, 50, 49].map((v) => matrixBand("score", v))).toEqual([
      "good",
      "fair",
      "fair",
      "poor",
    ]);
  });

  it("averages are converted to /100: 4.0 good, 3.9 fair", () => {
    expect(matrixBand("avgBehaviour", 4)).toBe("good");
    expect(matrixBand("avgSatisfaction", 3.9)).toBe("fair");
  });

  it("percentages and categories use the score bands", () => {
    expect(matrixBand("onTimePercent", 80)).toBe("good");
    expect(matrixBand("category3", 49)).toBe("poor");
  });

  it("counts and empty cells have no colour", () => {
    expect(matrixBand("responses", 90)).toBe("none");
    expect(matrixBand("lowRatings", 1)).toBe("none");
    expect(matrixBand("score", null)).toBe("none");
    expect(scoreBand(null)).toBe("none");
  });
});
