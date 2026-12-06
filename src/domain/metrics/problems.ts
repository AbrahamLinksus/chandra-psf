import { LOW_RATING_MAX } from "../constants";
import type { FlaggedResponse, LowRating } from "../reportTypes";
import type { AlertStatus, AnalyticsInput, AnswerMap } from "../types";

type ResponseRow = AnalyticsInput["responses"][number];

export const LOW_RATING_CODES = ["Q1", "Q4", "Q8"] as const;

/** Q1 / Q4 / Q8 answers rated 1 or 2 (alert threshold is 1; reports flag 2 as well). */
export function lowRatingsOf(answers: AnswerMap): LowRating[] {
  return LOW_RATING_CODES.flatMap((code) => {
    const v = answers[code];
    return typeof v === "number" && v >= 1 && v <= LOW_RATING_MAX
      ? [{ code, rating: v as LowRating["rating"] }]
      : [];
  });
}

/** Responses with at least one low rating, counted once each; null with no responses. */
export function lowRatingCount(rows: ResponseRow[]): number | null {
  if (rows.length === 0) return null;
  return rows.filter((r) => lowRatingsOf(r.response.answers).length > 0).length;
}

/** Alerts of these responses (any status) and how many of them are resolved; null with no responses. */
export function alertCounts(
  rows: ResponseRow[],
  statuses: Map<string, AlertStatus>,
): { raised: number | null; resolved: number | null } {
  if (rows.length === 0) return { raised: null, resolved: null };
  const found = rows.flatMap((r) => statuses.get(r.response.id) ?? []);
  return { raised: found.length, resolved: found.filter((s) => s === "resolved").length };
}

function flaggedOf(r: ResponseRow, statuses: Map<string, AlertStatus>): FlaggedResponse | null {
  const answers = r.response.answers;
  const lowRatings = lowRatingsOf(answers);
  const callback = answers.Q10 === "Yes";
  if (lowRatings.length === 0 && !callback) return null;
  const slot = answers.Q10a;
  return {
    responseId: r.response.id,
    serviceDate: r.jobCard.serviceDate,
    jobCardNo: r.jobCard.jobCardNo,
    customerName: r.jobCard.customerName === "" ? null : r.jobCard.customerName,
    lowRatings,
    callback,
    callbackSlot: callback && typeof slot === "string" ? slot : null,
    alertStatus: statuses.get(r.response.id) ?? null,
  };
}

/** Responses with a low rating or a callback request, newest service date first, then newest submitted. */
export function flaggedResponses(
  rows: ResponseRow[],
  statuses: Map<string, AlertStatus>,
): FlaggedResponse[] {
  return [...rows]
    .sort(
      (a, b) =>
        b.jobCard.serviceDate.localeCompare(a.jobCard.serviceDate) ||
        b.response.submittedAt.localeCompare(a.response.submittedAt),
    )
    .flatMap((r) => flaggedOf(r, statuses) ?? []);
}
