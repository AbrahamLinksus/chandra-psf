import type { MatrixMetric } from "../reportTypes";
import { ratingScore } from "./scores";

export type ScoreBand = "good" | "fair" | "poor" | "none";

const GOOD_MIN = 75;
const FAIR_MIN = 50;
const AVERAGE_METRICS: MatrixMetric[] = ["avgBehaviour", "avgSatisfaction"];
const COUNT_METRICS: MatrixMetric[] = [
  "linksSent",
  "responses",
  "lowRatings",
  "callbacks",
  "alertsRaised",
  "alertsResolved",
];

/** Green >= 75, amber 50-74, red < 50 (D-53). */
export function scoreBand(score: number | null): ScoreBand {
  if (score === null) return "none";
  if (score >= GOOD_MIN) return "good";
  if (score >= FAIR_MIN) return "fair";
  return "poor";
}

/** Matrix cell colour: /100 values and percentages as they are, 1-5 averages converted to /100 first, counts uncoloured. */
export function matrixBand(metric: MatrixMetric, value: number | null): ScoreBand {
  if (value === null || COUNT_METRICS.includes(metric)) return "none";
  return scoreBand(AVERAGE_METRICS.includes(metric) ? ratingScore(value) : value);
}
