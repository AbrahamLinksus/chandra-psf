import { QUESTIONNAIRE_V2, type Question } from "../questionnaire";
import type { AnswerMap, AnswerValue } from "../types";

/** PSF mark sheet (D-61), in tenths of a mark so the sums stay exact. One mark = 10. */
const MARK = 10;
const RATING_MARKS: Record<number, number> = { 1: 1, 2: 3, 3: 5, 4: 7, 5: 10 };
const CHOICE_MARKS: Record<"Yes" | "Partially" | "No", number> = { Yes: 10, Partially: 5, No: 0 };

function choiceMarks(q: Question, v: AnswerValue | undefined): number | null {
  if (v !== "Yes" && v !== "No" && v !== "Partially") return null;
  if (v === "Partially" && q.type !== "yes_partial_no") return null;
  // Q3 ("any issue after delivery?") is reversed: No earns the full mark.
  if (q.code === "Q3") return v === "No" ? MARK : 0;
  return CHOICE_MARKS[v];
}

/** Marks (in tenths) for one answer, or null when unanswered / not a scoreable value. */
function marksFor(q: Question, v: AnswerValue | undefined): number | null {
  if (q.type === "rating_5") return typeof v === "number" ? (RATING_MARKS[v] ?? null) : null;
  return q.type === "yes_no" || q.type === "yes_partial_no" ? choiceMarks(q, v) : null;
}

const SCOREABLE = QUESTIONNAIRE_V2.questions.filter((q) => q.parent === undefined && q.step <= 5);

/**
 * Overall score /100 on the PSF mark sheet: total marks / marks possible x 100, whole number.
 * Only main questions Q1-Q9 count; an unanswered question adds to neither side. Null when
 * nothing scoreable is answered.
 */
export function overallScore(answers: AnswerMap[]): number | null {
  let earned = 0;
  let possible = 0;
  for (const a of answers) {
    for (const q of SCOREABLE) {
      const m = marksFor(q, a[q.code]);
      if (m === null) continue;
      earned += m;
      possible += MARK;
    }
  }
  return possible === 0 ? null : Math.round((earned * 100) / possible);
}
