import type { ScoreBand } from "@/domain/metrics/bands";

export { scoreBand, type ScoreBand } from "@/domain/metrics/bands";

/** Tailwind classes that colour the Progress indicator by band (theme tokens only). */
export const BAND_BAR: Record<ScoreBand, string> = {
  good: "*:data-[slot=progress-indicator]:bg-success",
  fair: "*:data-[slot=progress-indicator]:bg-warning",
  poor: "*:data-[slot=progress-indicator]:bg-danger",
  none: "*:data-[slot=progress-indicator]:bg-muted-foreground",
};
