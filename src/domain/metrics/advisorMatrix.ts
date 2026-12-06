import type {
  AdvisorInfo,
  AdvisorMatrix,
  CategoryMetric,
  MatrixCell,
  MatrixMetric,
  MatrixMonth,
  MatrixMonths,
  MatrixQuery,
  MatrixRow,
  ReportInput,
} from "../reportTypes";
import { monthEnd } from "../time";
import type { AlertStatus, ISODate } from "../types";
import { metricsOf, statusesOf, type AdvisorMetrics } from "./advisorReport";

/** The n calendar months ending with today's month, oldest first; the last is partial (to date). */
export function matrixMonths(n: MatrixMonths, today: ISODate): MatrixMonth[] {
  const firstOfThis = `${today.slice(0, 7)}-01`;
  const starts: ISODate[] = [firstOfThis];
  while (starts.length < n) {
    const d = new Date(`${starts[0] ?? firstOfThis}T00:00:00.000Z`);
    d.setUTCMonth(d.getUTCMonth() - 1);
    starts.unshift(d.toISOString().slice(0, 10));
  }
  return starts.map((from) => {
    const partial = from === firstOfThis;
    return { from, to: partial ? today : monthEnd(from), month: from.slice(0, 7), partial };
  });
}

/** The value a Matrix cell shows for a metric; Links sent and Responses show "-" at 0. */
export function metricOf(metric: MatrixMetric, m: AdvisorMetrics): number | null {
  if (metric.startsWith("category")) return m.categories[Number(metric.slice(8)) - 1] ?? null;
  if (metric === "linksSent" || metric === "responses") return m[metric] === 0 ? null : m[metric];
  return m[metric as Exclude<MatrixMetric, CategoryMetric>];
}

function cellOf(
  input: ReportInput,
  advisorId: string,
  range: { from: ISODate; to: ISODate },
  metric: MatrixMetric,
  statuses: Map<string, AlertStatus>,
): { cell: MatrixCell; links: number } {
  const m = metricsOf(input, { ...range, advisorId }, statuses);
  return { cell: { value: metricOf(metric, m), responses: m.responses }, links: m.linksSent };
}

function rowOf(
  input: ReportInput,
  advisor: AdvisorInfo,
  months: MatrixMonth[],
  metric: MatrixMetric,
  statuses: Map<string, AlertStatus>,
): MatrixRow | null {
  const mine: ReportInput = {
    visits: input.visits.filter((v) => v.jobCard.advisorId === advisor.id),
    responses: input.responses.filter((r) => r.jobCard.advisorId === advisor.id),
    alerts: input.alerts,
  };
  const cells = months.map((mo) => cellOf(mine, advisor.id, mo, metric, statuses));
  const first = months[0];
  const last = months[months.length - 1];
  if (first === undefined || last === undefined) return null;
  const whole = cellOf(mine, advisor.id, { from: first.from, to: last.to }, metric, statuses);
  if (!advisor.active && whole.links === 0) return null;
  return {
    advisorId: advisor.id,
    name: advisor.name,
    branchName: advisor.branchName,
    active: advisor.active,
    cells: cells.map((c) => c.cell),
    whole: whole.cell,
  };
}

/**
 * Advisors x calendar months for one metric (SPEC F-11 step 8). Rows by name; an inactive advisor
 * with no link in the shown months is left out. `advisors` must already be in the caller's scope.
 */
export function computeAdvisorMatrix(
  input: ReportInput,
  advisors: AdvisorInfo[],
  query: MatrixQuery,
  today: ISODate,
): AdvisorMatrix {
  const months = matrixMonths(query.months, today);
  const statuses = statusesOf(input);
  const rows = advisors
    .filter((a) => query.branchId === undefined || a.branchId === query.branchId)
    .flatMap((a) => rowOf(input, a, months, query.metric, statuses) ?? [])
    .sort((a, b) => a.name.localeCompare(b.name));
  return { metric: query.metric, months, rows };
}
