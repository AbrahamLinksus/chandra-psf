import type { ScoreBand } from "@/domain/metrics/bands";

/** Cell colours per band (the same bands as the Overview category cards); "none" stays plain. */
export const BAND_CELL: Record<ScoreBand, string> = {
  good: "bg-success text-success-foreground",
  fair: "bg-warning text-warning-foreground",
  poor: "bg-danger text-danger-foreground",
  none: "",
};

/** Text next to the colour so colour is never the only signal. */
export const BAND_WORD: Record<ScoreBand, string> = {
  good: "green",
  fair: "amber",
  poor: "red",
  none: "",
};
