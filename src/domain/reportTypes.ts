import type { AlertStatus, AnalyticsInput, ISODate, Metric, OverviewData } from "./types";

/** Advisor report and Matrix shapes (LLD-phase2 s28.2). Kept out of `types.ts` (size cap). */
export type ReportPreset = "7d" | "30d" | "90d" | "365d";
export type PeriodInput = { preset: ReportPreset } | { from: ISODate; to: ISODate };
export interface Range {
  from: ISODate;
  to: ISODate;
}
export interface ResolvedPeriod extends Range {
  days: number;
  preset: ReportPreset | null;
  previous: Range;
}
export type PeriodProblem = "bad_date" | "order" | "future" | "too_long";
export type PeriodResult =
  { ok: true; period: ResolvedPeriod } | { ok: false; problem: PeriodProblem };

export type Granularity = "day" | "week" | "month";
/** A trend bucket, clipped to the period (the first and last one may be partial). */
export interface Bucket extends Range {
  granularity: Granularity;
}

/** What the report and Matrix are computed from: the Overview's rows plus the alerts' statuses. */
export interface ReportAlert {
  responseId: string;
  status: AlertStatus;
}
export type ReportInput = Pick<AnalyticsInput, "visits" | "responses"> & { alerts: ReportAlert[] };

export interface AdvisorInfo {
  id: string;
  name: string;
  branchId: string;
  branchName: string;
  active: boolean;
}

export interface LowRating {
  code: "Q1" | "Q4" | "Q8";
  rating: 1 | 2;
}
export interface FlaggedResponse {
  responseId: string;
  serviceDate: ISODate;
  jobCardNo: string;
  /** null = erased customer */
  customerName: string | null;
  lowRatings: LowRating[];
  callback: boolean;
  callbackSlot: string | null;
  /** null = no alert */
  alertStatus: AlertStatus | null;
}

export interface TrendBucket extends Range {
  score: number | null;
  responses: number;
}
export interface AdvisorReport {
  advisor: AdvisorInfo;
  period: ResolvedPeriod;
  core: { score: Metric; avgBehaviour: Metric; onTimePercent: Metric; avgSatisfaction: Metric };
  volume: { linksSent: Metric; responses: Metric; responseRate: Metric };
  problems: { lowRatings: Metric; callbacks: Metric; alertsRaised: Metric; alertsResolved: Metric };
  trend: { granularity: Granularity; buckets: TrendBucket[] };
  categoryScores: OverviewData["categoryScores"];
  flagged: FlaggedResponse[];
  flaggedTotal: number;
}

export type CategoryMetric = "category1" | "category2" | "category3" | "category4" | "category5";
export type MatrixMetric =
  | "score"
  | "avgBehaviour"
  | "onTimePercent"
  | "avgSatisfaction"
  | "linksSent"
  | "responses"
  | "responseRate"
  | "lowRatings"
  | "callbacks"
  | "alertsRaised"
  | "alertsResolved"
  | CategoryMetric;
export type MatrixMonths = 6 | 12 | 24;
export interface MatrixQuery {
  months: MatrixMonths;
  metric: MatrixMetric;
  branchId?: string;
}
export interface MatrixCell {
  value: number | null;
  responses: number;
}
export interface MatrixMonth extends Range {
  /** YYYY-MM */
  month: string;
  partial: boolean;
}
export interface MatrixRow {
  advisorId: string;
  name: string;
  branchName: string;
  active: boolean;
  cells: MatrixCell[];
  whole: MatrixCell;
}
export interface AdvisorMatrix {
  metric: MatrixMetric;
  months: MatrixMonth[];
  rows: MatrixRow[];
}
