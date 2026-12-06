import type { AdvisorReport, FlaggedResponse, Range } from "@/domain/reportTypes";
import type { AnswerCount, Metric } from "@/domain/types";
import { formatMetric, type MetricFormat } from "@/components/shared/formatMetric";
import { shortDate } from "../shared/dateLabels";

/** A flagged response without any customer field (no name, no phone). */
export type PrintFlagged = Omit<FlaggedResponse, "customerName">;
/** The report as the print view receives it: flagged rows carry no customer data. */
export type PrintableReport = Omit<AdvisorReport, "flagged"> & { flagged: PrintFlagged[] };

/** Name-free projection of the report for printing. */
export function toPrintable(r: AdvisorReport): PrintableReport {
  const flagged = r.flagged.map((f) => ({
    responseId: f.responseId,
    serviceDate: f.serviceDate,
    jobCardNo: f.jobCardNo,
    lowRatings: f.lowRatings,
    callback: f.callback,
    callbackSlot: f.callbackSlot,
    alertStatus: f.alertStatus,
  }));
  return { ...r, flagged };
}

export interface NumberRow {
  label: string;
  value: string;
  previous: string;
  change: string;
  responses: string;
}

const DASH = "\u2014";
const MINUS = "\u2212";

/** "7 Nov - 6 Dec 2026" (en dash); the year goes on both ends when the range spans two years. */
export function rangeLabel(r: Range): string {
  const sameYear = r.from.slice(0, 4) === r.to.slice(0, 4);
  return `${shortDate(r.from, !sameYear)} \u2013 ${shortDate(r.to, true)}`;
}

/** Suggested PDF name: "Advisor report - Suresh - 7 Nov-6 Dec 2026" (dashes are en dashes). */
export function printTitle(advisorName: string, period: Range): string {
  const sameYear = period.from.slice(0, 4) === period.to.slice(0, 4);
  const range = `${shortDate(period.from, !sameYear)}\u2013${shortDate(period.to, true)}`;
  return `Advisor report \u2013 ${advisorName} \u2013 ${range}`;
}

/** "Printed 6 Dec 2026, 14:05 IST by Meena", time of the moment of printing. */
export function printedLine(at: Date, userName: string): string {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const text = fmt.format(at).replace("Sept", "Sep").replace(" at ", ", ");
  return `Printed ${text} IST by ${userName}`;
}

function signed(delta: number, format: MetricFormat, decimals: boolean): string {
  const abs = Math.abs(delta);
  const shown = format !== "percent" && decimals ? abs.toFixed(1) : String(Math.round(abs));
  if (Number(shown) === 0) return "0";
  const body = format === "percent" ? `${shown} pts` : shown;
  const arrow = delta > 0 ? "\u25B2" : "\u25BC";
  return `${delta > 0 ? "+" : MINUS}${body} ${arrow}`;
}

interface Spec {
  label: string;
  metric: Metric;
  format: MetricFormat;
  decimals?: boolean;
  unit?: string;
  withResponses?: boolean;
}

function row(s: Spec, n: number): NumberRow {
  const text = (v: number | null) =>
    v === null ? DASH : `${formatMetric(v, s.format)}${s.unit ?? ""}`;
  return {
    label: s.label,
    value: text(s.metric.value),
    previous: text(s.metric.previous),
    change: s.metric.delta === null ? "" : signed(s.metric.delta, s.format, s.decimals === true),
    responses: s.withResponses === true && s.metric.value !== null ? String(n) : "",
  };
}

function specsOf(r: PrintableReport): Spec[] {
  const { core, volume, problems } = r;
  return [
    { label: "Score /100", metric: core.score, format: "count", withResponses: true },
    {
      label: "Avg advisor behaviour (1\u20135)",
      metric: core.avgBehaviour,
      format: "score",
      decimals: true,
      withResponses: true,
    },
    { label: "% on time", metric: core.onTimePercent, format: "percent", withResponses: true },
    {
      label: "Avg overall satisfaction (1\u20135)",
      metric: core.avgSatisfaction,
      format: "score",
      decimals: true,
      withResponses: true,
    },
    { label: "Links sent", metric: volume.linksSent, format: "count" },
    { label: "Responses", metric: volume.responses, format: "count" },
    { label: "Response rate", metric: volume.responseRate, format: "percent" },
    { label: "Low ratings (1\u20132)", metric: problems.lowRatings, format: "count" },
    { label: "Callbacks requested", metric: problems.callbacks, format: "count" },
    { label: "Alerts raised", metric: problems.alertsRaised, format: "count" },
  ];
}

/** The Core, Volume and Problems numbers as printable rows (arrows and signs, not colour). */
export function numberRows(r: PrintableReport): NumberRow[] {
  const n = r.volume.responses.value ?? 0;
  const { problems } = r;
  const rows = specsOf(r).map((s) => row(s, n));
  const raised = problems.alertsRaised;
  const resolved = problems.alertsResolved;
  const of = (v: number | null, total: number | null) =>
    v === null || total === null ? DASH : `${String(v)} of ${String(total)}`;
  rows.push({
    label: "Alerts resolved",
    value: of(resolved.value, raised.value),
    previous: of(resolved.previous, raised.previous),
    change: "",
    responses: "",
  });
  return rows;
}

const WORDS = {
  Q1: "Overall satisfaction",
  Q4: "Advisor behaviour",
  Q8: "Service charges",
} as const;

export interface FlaggedRow {
  key: string;
  date: string;
  jobCard: string;
  lowRatings: string;
  callback: string;
  alert: string;
}

const ALERT = { open: "Open", contacted: "Contacted", resolved: "Resolved" } as const;

/** Printable flagged rows: job card, date, rating, callback and alert status only (no customer data). */
export function flaggedRows(flagged: PrintFlagged[]): FlaggedRow[] {
  return flagged.map((f) => ({
    key: f.responseId,
    date: shortDate(f.serviceDate, true),
    jobCard: f.jobCardNo,
    lowRatings:
      f.lowRatings.length === 0
        ? DASH
        : f.lowRatings.map((l) => `${WORDS[l.code]} ${String(l.rating)}`).join(", "),
    callback: f.callback ? (f.callbackSlot ?? "Requested") : DASH,
    alert: f.alertStatus === null ? "No alert" : ALERT[f.alertStatus],
  }));
}

const RATING = /^[1-5]$/;

/** "Rating 5: 10 | Rating 4: 3" for one question's answer counts. */
export function answerLine(answers: AnswerCount[]): string {
  return answers
    .map((a) => `${RATING.test(a.answer) ? `Rating ${a.answer}` : a.answer}: ${String(a.count)}`)
    .join(" | ");
}
