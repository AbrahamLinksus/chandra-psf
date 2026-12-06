import type { PeriodInput } from "@/domain/reportTypes";

/** Query string of a period: `?period=30d` or `?from=..&to=..`; empty without a period. */
export function periodQuery(p?: PeriodInput): string {
  if (p === undefined) return "";
  const q = new URLSearchParams();
  if ("preset" in p) q.set("period", p.preset);
  else {
    q.set("from", p.from);
    q.set("to", p.to);
  }
  return `?${q.toString()}`;
}

/** Address of one advisor's report, optionally for a period (default Last 30 days). */
export function advisorReportHref(advisorId: string, p?: PeriodInput): string {
  return `/admin/reports/advisors/${encodeURIComponent(advisorId)}${periodQuery(p)}`;
}
