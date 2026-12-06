import { matrixBand, type ScoreBand } from "@/domain/metrics/bands";
import type { MatrixCell, MatrixMetric, MatrixMonths } from "@/domain/reportTypes";
import { formatMetric, type MetricFormat } from "@/components/shared/formatMetric";

export const DEFAULT_METRIC: MatrixMetric = "score";
export const DEFAULT_MONTHS: MatrixMonths = 12;
export const MONTH_CHOICES: MatrixMonths[] = [6, 12, 24];

interface MetricOption {
  value: MatrixMetric;
  label: string;
}

export const METRIC_GROUPS: { label: string; options: MetricOption[] }[] = [
  {
    label: "Core",
    options: [
      { value: "score", label: "Score /100" },
      { value: "avgBehaviour", label: "Avg advisor behaviour" },
      { value: "onTimePercent", label: "% on time" },
      { value: "avgSatisfaction", label: "Avg overall satisfaction" },
    ],
  },
  {
    label: "Volume",
    options: [
      { value: "linksSent", label: "Links sent" },
      { value: "responses", label: "Responses" },
      { value: "responseRate", label: "Response rate" },
    ],
  },
  {
    label: "Problems",
    options: [
      { value: "lowRatings", label: "Low ratings" },
      { value: "callbacks", label: "Callbacks requested" },
      { value: "alertsRaised", label: "Alerts raised" },
      { value: "alertsResolved", label: "Alerts resolved" },
    ],
  },
  {
    label: "Categories",
    options: [
      { value: "category1", label: "Service quality & complaint resolution" },
      { value: "category2", label: "Customer interaction" },
      { value: "category3", label: "Timelines & delivery" },
      { value: "category4", label: "Pricing & value" },
      { value: "category5", label: "Overall satisfaction & loyalty" },
    ],
  },
];

const ALL_METRICS = METRIC_GROUPS.flatMap((g) => g.options.map((o) => o.value));

export function metricOf(raw: string | null): MatrixMetric {
  return ALL_METRICS.find((m) => m === raw) ?? DEFAULT_METRIC;
}

export function monthsOf(raw: string | null): MatrixMonths {
  return MONTH_CHOICES.find((m) => String(m) === raw) ?? DEFAULT_MONTHS;
}

const FORMATS: Partial<Record<MatrixMetric, MetricFormat>> = {
  avgBehaviour: "score",
  avgSatisfaction: "score",
  onTimePercent: "percent",
  responseRate: "percent",
};
const COUNTS: MatrixMetric[] = [
  "linksSent",
  "responses",
  "lowRatings",
  "callbacks",
  "alertsRaised",
  "alertsResolved",
];

/** Counts are shown on their own; every other value is followed by "n responses". */
export const showsResponses = (metric: MatrixMetric): boolean => !COUNTS.includes(metric);

export const valueText = (metric: MatrixMetric, cell: MatrixCell): string =>
  formatMetric(cell.value, FORMATS[metric] ?? "count");

export const bandOf = (metric: MatrixMetric, cell: MatrixCell): ScoreBand =>
  matrixBand(metric, cell.value);

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2026-07" -> "Jul" (or "Jul 26" when the table spans more than a year). */
export function monthLabel(month: string, withYear: boolean): string {
  const [year = "", mm = "1"] = month.split("-");
  const name = MONTH_NAMES[Number(mm) - 1] ?? mm;
  return withYear ? `${name} ${year.slice(2)}` : name;
}

/** "Jul - Dec 2026" or "Jan 2025 - Dec 2026" for the sub-heading. */
export function spanLabel(first: string, last: string): string {
  const [fy = ""] = first.split("-");
  const [ly = ""] = last.split("-");
  const end = `${monthLabel(last, false)} ${ly}`;
  return fy === ly
    ? `${monthLabel(first, false)} – ${end}`
    : `${monthLabel(first, false)} ${fy} – ${end}`;
}
