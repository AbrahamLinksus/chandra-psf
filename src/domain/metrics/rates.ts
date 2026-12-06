import type { AnalyticsInput, AnswerMap, Filters } from "../types";
import { matches } from "./filters";

type VisitRow = AnalyticsInput["visits"][number];
type ResponseRow = AnalyticsInput["responses"][number];

/** A visit that counts as a link sent: not cancelled and not replaced (S-14). */
export function isEligible(v: VisitRow): boolean {
  return v.visit.cancelledAt === null && v.visit.replacedBy === null;
}

/** Eligible visits in scope of the filters (the response-rate denominator). */
export function eligibleVisits(visits: VisitRow[], f: Filters): VisitRow[] {
  return visits.filter((v) => matches(v.jobCard, f) && isEligible(v));
}

/** Completed / eligible visits in scope; cancelled and replaced visits are left out (S-14). A
 * visit counts as completed only while it still has a live response (S-09). Null with no visits. */
export function responseRate(
  input: Pick<AnalyticsInput, "visits" | "responses">,
  f: Filters,
): number | null {
  const answered = new Set(input.responses.map((r) => r.visit.id));
  const eligible = eligibleVisits(input.visits, f);
  if (eligible.length === 0) return null;
  const done = eligible.filter((v) => v.visit.completedAt !== null && answered.has(v.visit.id));
  return Math.round((done.length / eligible.length) * 100);
}

/** Responses with Q10 = Yes; null with no responses (shown as "-"). */
export function callbacks(rows: ResponseRow[]): number | null {
  if (rows.length === 0) return null;
  return rows.filter((r) => r.response.answers.Q10 === "Yes").length;
}

export function answersOf(rows: ResponseRow[]): AnswerMap[] {
  return rows.map((r) => r.response.answers);
}
