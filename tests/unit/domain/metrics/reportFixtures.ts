import type { AdvisorInfo, ReportAlert, ReportInput } from "@/domain/reportTypes";
import type { AnalyticsInput, AnswerMap, ISODate, JobCard, Visit } from "@/domain/types";

export const TODAY = "2026-12-06";
export const NOW = new Date("2026-12-06T08:00:00.000Z");

export function advisor(id: string, over: Partial<AdvisorInfo> = {}): AdvisorInfo {
  return { id, name: id, branchId: "b1", branchName: "Velachery", active: true, ...over };
}

export interface Seed {
  n: number;
  advisorId?: string;
  serviceDate: ISODate;
  /** present = a completed visit with a live response */
  answers?: AnswerMap;
  cancelled?: boolean;
  jobCardNo?: string;
  submittedAt?: string;
}

function card(s: Seed): JobCard {
  return {
    jobCardNo: s.jobCardNo ?? `JC-${String(s.n)}`,
    customerName: "Customer",
    phone: null,
    regNo: "TN01AB1234",
    model: "Activa",
    vehicleType: "scooter",
    serviceType: "Paid",
    serviceDate: s.serviceDate,
    advisorId: s.advisorId ?? "a1",
  };
}

function visit(s: Seed): Visit {
  return {
    id: `v${String(s.n)}`,
    jobCardNo: s.jobCardNo ?? `JC-${String(s.n)}`,
    phone: null,
    token: "t",
    createdBy: "u",
    createdAt: "2026-01-01T00:00:00.000Z",
    expiresAt: "2026-01-08T00:00:00.000Z",
    openedAt: null,
    completedAt: s.answers ? "2026-01-02T00:00:00.000Z" : null,
    cancelledAt: s.cancelled === true ? "2026-01-02T00:00:00.000Z" : null,
    replacedBy: null,
  };
}

/** Rows of an `AnalyticsInput` (as the server loads them) plus the alerts' statuses. */
export function buildInput(
  seeds: Seed[],
  alerts: ReportAlert[] = [],
): ReportInput & AnalyticsInput {
  const visits = seeds.map((s) => ({ visit: visit(s), jobCard: card(s) }));
  const responses = seeds.flatMap((s, i) => {
    const v = visits[i];
    if (!s.answers || !v) return [];
    const response = {
      id: `r${String(s.n)}`,
      visitId: v.visit.id,
      questionsVersion: 2,
      submittedAt: s.submittedAt ?? "2026-01-02T00:00:00.000Z",
      answers: s.answers,
      deletedAt: null,
    };
    return [{ response, ...v }];
  });
  return { visits, responses, openAlerts: 0, now: NOW, alerts };
}

type Counts = { q2: number; q7: number; q6: number; q9: number; q5: number };

function pick(list: number[], i: number): number {
  return list[i] ?? 3;
}

/** `n` answer maps with exact Q1 / Q4 values and "Yes" counts per yes/no question; the rest is set by the caller. */
export function answerSet(q1: number[], q4: number[], c: Counts): AnswerMap[] {
  return q1.map((_, i) => ({
    Q1: pick(q1, i),
    Q4: pick(q4, i),
    Q2: i < c.q2 ? "Yes" : "No",
    Q7: i < c.q7 ? "Yes" : "No",
    Q6: i < c.q6 ? "Yes" : "No",
    Q9: i < c.q9 ? "Yes" : "No",
    Q5: i < c.q5 ? "Yes" : "No",
  }));
}
