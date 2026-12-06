import type { AdvisorInfo, AdvisorReport, ReportInput, ResolvedPeriod } from "../reportTypes";
import type { AlertStatus, AnalyticsInput, Filters, Metric } from "../types";
import { weightedScore } from "./advisorScore";
import { buildCategories } from "./categories";
import { matches } from "./filters";
import { alertCounts, flaggedResponses, lowRatingCount } from "./problems";
import { answersOf, callbacks, eligibleVisits, responseRate } from "./rates";
import { avgRating, delta, yesPercent } from "./stats";
import { bucketsFor } from "./period";
import { FLAGGED_LIMIT } from "../constants";

type ResponseRow = AnalyticsInput["responses"][number];

/** Every number of one set of responses and visits (one advisor, one date range); null = "-". */
export interface AdvisorMetrics {
  score: number | null;
  avgBehaviour: number | null;
  onTimePercent: number | null;
  avgSatisfaction: number | null;
  linksSent: number;
  responses: number;
  responseRate: number | null;
  lowRatings: number | null;
  callbacks: number | null;
  alertsRaised: number | null;
  alertsResolved: number | null;
  categories: (number | null)[];
}

type NumericKey = Exclude<keyof AdvisorMetrics, "categories">;

export function statusesOf(input: ReportInput): Map<string, AlertStatus> {
  return new Map(input.alerts.map((a) => [a.responseId, a.status]));
}

export function rowsIn(input: ReportInput, f: Filters): ResponseRow[] {
  return input.responses.filter((r) => matches(r.jobCard, f));
}

/** The single definition behind the report, its trend, the Matrix cells and "Whole period" (LLD s28.2). */
export function metricsOf(
  input: ReportInput,
  f: Filters,
  statuses: Map<string, AlertStatus>,
): AdvisorMetrics {
  const rows = rowsIn(input, f);
  const answers = answersOf(rows);
  const alerts = alertCounts(rows, statuses);
  return {
    score: weightedScore(answers),
    avgBehaviour: avgRating(answers, "Q4"),
    onTimePercent: yesPercent(answers, "Q5"),
    avgSatisfaction: avgRating(answers, "Q1"),
    linksSent: eligibleVisits(input.visits, f).length,
    responses: rows.length,
    responseRate: responseRate(input, f),
    lowRatings: lowRatingCount(rows),
    callbacks: callbacks(rows),
    alertsRaised: alerts.raised,
    alertsResolved: alerts.resolved,
    categories: buildCategories(answers).map((c) => c.score),
  };
}

function metric(value: number | null, previous: number | null): Metric {
  return { value, previous, delta: delta(value, previous) };
}

function trendOf(input: ReportInput, f: Filters, period: ResolvedPeriod): AdvisorReport["trend"] {
  const buckets = bucketsFor(period);
  const rows = rowsIn(input, f);
  return {
    granularity: buckets[0]?.granularity ?? "day",
    buckets: buckets.map((b) => {
      const inBucket = rows.filter(
        (r) => r.jobCard.serviceDate >= b.from && r.jobCard.serviceDate <= b.to,
      );
      return {
        from: b.from,
        to: b.to,
        score: weightedScore(answersOf(inBucket)),
        responses: inBucket.length,
      };
    }),
  };
}

/**
 * One advisor's report for a resolved period against the previous same-length period (SPEC F-11).
 * `input` must hold at least the advisor's rows for both periods; no response minimum applies.
 */
export function computeAdvisorReport(
  input: ReportInput,
  advisor: AdvisorInfo,
  period: ResolvedPeriod,
): AdvisorReport {
  const statuses = statusesOf(input);
  const f: Filters = { from: period.from, to: period.to, advisorId: advisor.id };
  const p: Filters = { ...period.previous, advisorId: advisor.id };
  const cur = metricsOf(input, f, statuses);
  const prev = metricsOf(input, p, statuses);
  const rows = rowsIn(input, f);
  const flagged = flaggedResponses(rows, statuses);
  const m = (k: NumericKey): Metric => metric(cur[k], prev[k]);
  return {
    advisor,
    period,
    core: {
      score: m("score"),
      avgBehaviour: m("avgBehaviour"),
      onTimePercent: m("onTimePercent"),
      avgSatisfaction: m("avgSatisfaction"),
    },
    volume: {
      linksSent: m("linksSent"),
      responses: m("responses"),
      responseRate: m("responseRate"),
    },
    problems: {
      lowRatings: m("lowRatings"),
      callbacks: m("callbacks"),
      alertsRaised: m("alertsRaised"),
      alertsResolved: m("alertsResolved"),
    },
    trend: trendOf(input, f, period),
    categoryScores: buildCategories(answersOf(rows)),
    flagged: flagged.slice(0, FLAGGED_LIMIT),
    flaggedTotal: flagged.length,
  };
}
