/* eslint-disable max-lines-per-function -- one builder per advisor of the scenario */
import type { AnswerMap, ISODate } from "@/domain/types";
import { answerSet } from "./reportFixtures";

/**
 * One data set for SPEC s5.1 S-31 to S-38 (today = Sunday 6 Dec 2026), used by the pure-domain
 * and the PGlite scenario tests alike. Velachery: Suresh, Karthik, Vijay (inactive), Arun.
 * Tambaram: Anand.
 */
export type Who = "suresh" | "karthik" | "vijay" | "arun" | "anand";

export interface ScenarioRow {
  who: Who;
  /** unique per row; also the job card number unless `jobCardNo` is set */
  key: string;
  date: ISODate;
  /** null = a link that was never answered */
  answers: AnswerMap | null;
  jobCardNo?: string;
  submittedAt?: string;
  alert?: "open" | "resolved";
}

const FLAGGED_NOS = ["JC-24-1042", "JC-24-1063", "JC-24-1071"];
const FLAGGED_DATES = ["2026-11-25", "2026-11-24", "2026-11-23"];

/**
 * Suresh. Current 7 Nov - 6 Dec: 20 links, 15 responses (14 serviced in Nov, one on 3 Dec: SC11).
 * Previous 8 Oct - 6 Nov: 20 links, 12 responses, all in Oct (S-31 and S-36 agree).
 */
function suresh(): ScenarioRow[] {
  const cur = answerSet(
    [1, ...Array<number>(4).fill(5), ...Array<number>(10).fill(4)],
    [5, 2, ...Array<number>(5).fill(5), ...Array<number>(8).fill(4)],
    { q2: 12, q7: 11, q6: 15, q9: 14, q5: 12 },
  );
  const prev = answerSet(
    [2, ...Array<number>(4).fill(5), ...Array<number>(7).fill(4)],
    [4, 2, 5, 5, ...Array<number>(8).fill(4)],
    { q2: 9, q7: 8, q6: 8, q9: 9, q5: 9 },
  );
  const extra: AnswerMap[] = [
    { Q10: "Yes", Q10a: "Evening (3 PM–6 PM)" },
    {},
    { Q10: "Yes", Q10a: "Morning (9 AM–12 PM)" },
  ];
  const rows: ScenarioRow[] = cur.map((a, i) => {
    const flagged = i < 3;
    const date = flagged
      ? (FLAGGED_DATES[i] ?? "2026-11-20")
      : i === 11
        ? "2026-12-03"
        : "2026-11-20";
    const base: ScenarioRow = {
      who: "suresh",
      key: `SC${String(i)}`,
      date,
      answers: { ...a, ...extra[i] },
    };
    if (flagged) base.jobCardNo = FLAGGED_NOS[i] ?? `SC${String(i)}`;
    if (i === 3) {
      // S-36: serviced 28 Nov, answered 2 Dec: counts in November
      base.date = "2026-11-28";
      base.jobCardNo = "JC-24-1099";
      base.submittedAt = "2026-12-02T05:00:00.000Z";
    }
    if (i === 0) base.alert = "resolved";
    if (i === 2) base.alert = "open";
    return base;
  });
  for (let i = 15; i < 20; i++) {
    rows.push({ who: "suresh", key: `SC${String(i)}`, date: "2026-11-21", answers: null });
  }
  prev.forEach((a, i) => {
    const row: ScenarioRow = {
      who: "suresh",
      key: `SP${String(i)}`,
      date: "2026-10-20",
      answers: { ...a, ...(i === 3 ? { Q10: "Yes" as const } : {}), ...(i === 5 ? { Q8: 1 } : {}) },
    };
    if (i === 3) row.alert = "open";
    if (i === 5) row.alert = "resolved";
    rows.push(row);
  });
  for (let i = 12; i < 20; i++) {
    rows.push({ who: "suresh", key: `SP${String(i)}`, date: "2026-10-21", answers: null });
  }
  return rows;
}

/** Karthik: Oct 50 (4), Nov 49 (5), four unanswered links on 2 Dec (S-32, S-36). */
function karthik(): ScenarioRow[] {
  const oct: AnswerMap = { Q4: 3, Q1: 3 };
  const novQ4 = [3, 3, 3, 3, 2];
  const novQ1 = [3, 3, 3, 3, 4];
  const rows: ScenarioRow[] = [0, 1, 2, 3].map((i) => ({
    who: "karthik",
    key: `KO${String(i)}`,
    date: "2026-10-10",
    answers: oct,
  }));
  novQ4.forEach((q4, i) =>
    rows.push({
      who: "karthik",
      key: `KN${String(i)}`,
      date: "2026-11-10",
      answers: { Q4: q4, Q1: novQ1[i] ?? 3 },
    }),
  );
  for (let i = 0; i < 4; i++) {
    rows.push({ who: "karthik", key: `KD${String(i)}`, date: "2026-12-02", answers: null });
  }
  return rows;
}

/** Vijay (deactivated 20 Nov): 9 links, 7 responses between 8 Sep and 18 Nov, Score 64 (S-35). */
function vijay(): ScenarioRow[] {
  const plan: [string, ISODate, number, number][] = [
    ["VS", "2026-09-10", 2, 2],
    ["VO", "2026-10-05", 3, 2],
    ["VN", "2026-11-18", 4, 3],
  ];
  const rows: ScenarioRow[] = [];
  let n = 0;
  for (const [tag, date, links, done] of plan) {
    for (let i = 0; i < links; i++) {
      // Q4 = 4 and Q1 = 3 on six responses, Q1 = 2 on the seventh
      const q1 = n === 6 ? 2 : 3;
      rows.push({
        who: "vijay",
        key: `${tag}${String(i)}`,
        date,
        answers: i < done ? { Q4: 4, Q1: q1 } : null,
      });
      if (i < done) n++;
    }
  }
  return rows;
}

/** Arun: one response in Last 30 days (S-33); Score 78 from 77.5. */
function arun(): ScenarioRow[] {
  const one: AnswerMap = { Q4: 4, Q1: 4, Q2: "Yes", Q7: "Yes", Q5: "No", Q6: "Yes", Q9: "Yes" };
  return [{ who: "arun", key: "AR0", date: "2026-11-20", answers: one }];
}

function anand(): ScenarioRow[] {
  return [0, 1, 2].map((i) => ({
    who: "anand" as const,
    key: `AN${String(i)}`,
    date: "2026-11-15",
    answers: { Q4: 5, Q1: 5 },
  }));
}

/** Every row of the scenario, Suresh first. */
export function scenarioRows(): ScenarioRow[] {
  return [...suresh(), ...karthik(), ...vijay(), ...arun(), ...anand()];
}

/** Suresh's Oct, Nov and 30-day numbers as written in S-31 / S-36. */
export const SURESH = { oct: { score: 74, responses: 12 }, nov: { score: 82, responses: 14 } };
