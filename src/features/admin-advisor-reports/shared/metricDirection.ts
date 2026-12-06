export type Direction = "higher" | "lower" | "neutral";

/** Which way is better for each report number (SPEC F-11 step 4); drives the arrow colour. */
export const METRIC_DIRECTION = {
  score: "higher",
  avgBehaviour: "higher",
  onTimePercent: "higher",
  avgSatisfaction: "higher",
  linksSent: "neutral",
  responses: "neutral",
  responseRate: "higher",
  lowRatings: "lower",
  callbacks: "lower",
  alertsRaised: "lower",
  alertsResolved: "neutral",
} as const satisfies Record<string, Direction>;

export type DeltaTone = "good" | "bad" | "neutral";

/** Green when the change is in the better direction, red when worse, grey when neutral or zero. */
export function deltaTone(direction: Direction, delta: number): DeltaTone {
  if (direction === "neutral" || delta === 0) return "neutral";
  return (direction === "higher") === delta > 0 ? "good" : "bad";
}
