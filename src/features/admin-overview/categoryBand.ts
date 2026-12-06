export type ScoreBand = "good" | "fair" | "poor" | "none";

/** Green >= 75, amber 50-74, red < 50 (D-53). */
export function scoreBand(score: number | null): ScoreBand {
  if (score === null) return "none";
  if (score >= 75) return "good";
  if (score >= 50) return "fair";
  return "poor";
}

/** Tailwind classes that colour the Progress indicator by band (theme tokens only). */
export const BAND_BAR: Record<ScoreBand, string> = {
  good: "*:data-[slot=progress-indicator]:bg-success",
  fair: "*:data-[slot=progress-indicator]:bg-warning",
  poor: "*:data-[slot=progress-indicator]:bg-danger",
  none: "*:data-[slot=progress-indicator]:bg-muted-foreground",
};
