import { REPORT_PRESET_DAYS } from "@/domain/constants";
import type { PeriodInput, ReportPreset } from "@/domain/reportTypes";
import { dateOf } from "@/hooks/useFiltersFromUrl";

export const DEFAULT_PRESET: ReportPreset = "30d";

export const PRESET_LABELS: Record<ReportPreset, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 3 months",
  "365d": "Last 12 months",
};

const isPreset = (raw: string | null): raw is ReportPreset =>
  raw !== null && Object.prototype.hasOwnProperty.call(REPORT_PRESET_DAYS, raw);

/** `?from=&to=` (both valid dates) is a custom range; else `?period=`; else Last 30 days. */
export function periodFromParams(p: URLSearchParams): PeriodInput {
  const from = dateOf(p.get("from"));
  const to = dateOf(p.get("to"));
  if (from !== null && to !== null) return { from, to };
  const preset = p.get("period");
  return { preset: isPreset(preset) ? preset : DEFAULT_PRESET };
}
