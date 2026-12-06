import "server-only";
import { and, eq, isNull, sql, type SQL } from "drizzle-orm";
import { QUESTIONNAIRE_V2 } from "@/domain/questionnaire";
import type { AdvisorInfo, ReportInput } from "@/domain/reportTypes";
import type { AnalyticsInput, AnswerMap, JobCard, Visit } from "@/domain/types";
import type { RequestCtx, Scope } from "../ctx";
import { advisors, alerts, branches, jobCards, responses, visits } from "../db/schema";
import { branchFilter } from "../scope";

type Db = RequestCtx["db"];
type CardRow = typeof jobCards.$inferSelect;
type VisitRow = typeof visits.$inferSelect;
type Answers = AnalyticsInput["responses"][number]["response"]["answers"];

/** Only what the metrics need: no customer name, phone or registration number leaves the DB. */
export function cardOf(c: CardRow): JobCard {
  return {
    jobCardNo: c.id,
    customerName: "",
    phone: null,
    regNo: "",
    model: c.model,
    vehicleType: c.vehicleType,
    serviceType: c.serviceType,
    serviceDate: c.serviceDate,
    advisorId: c.advisorId,
  };
}

export function visitOf(v: VisitRow): Visit {
  return {
    id: v.id,
    jobCardNo: v.jobCardId,
    phone: null,
    token: "",
    createdBy: v.createdBy,
    createdAt: v.createdAt.toISOString(),
    expiresAt: v.expiresAt.toISOString(),
    openedAt: v.openedAt?.toISOString() ?? null,
    completedAt: v.completedAt?.toISOString() ?? null,
    cancelledAt: v.cancelledAt?.toISOString() ?? null,
    replacedBy: v.replacedBy,
  };
}

/** Advisor id to display name and to branch name, inside the caller's branch scope. */
export async function advisorLabels(
  db: Db,
  scope: Scope,
  wanted?: string,
): Promise<{ names: Record<string, string>; branches: Record<string, string> }> {
  const rows = await db
    .select({ id: advisors.id, name: advisors.name, branch: branches.name })
    .from(advisors)
    .innerJoin(branches, eq(branches.id, advisors.branchId))
    .where(branchFilter(advisors.branchId, scope, wanted));
  return {
    names: Object.fromEntries(rows.map((r) => [r.id, r.name])),
    branches: Object.fromEntries(rows.map((r) => [r.id, r.branch])),
  };
}

/** One advisor with the branch name, active or not; null when the id is unknown. */
export async function loadAdvisor(db: Db, id: string): Promise<AdvisorInfo | null> {
  const [row] = await db
    .select({
      id: advisors.id,
      name: advisors.name,
      active: advisors.active,
      branchId: advisors.branchId,
      branchName: branches.name,
    })
    .from(advisors)
    .innerJoin(branches, eq(branches.id, advisors.branchId))
    .where(eq(advisors.id, id));
  return row ?? null;
}

const reportVisits = (db: Db, range: SQL | undefined) =>
  db
    .select({ visit: visits, card: jobCards })
    .from(visits)
    .innerJoin(jobCards, eq(jobCards.id, visits.jobCardId))
    .where(range);

const reportResponses = (db: Db, range: SQL | undefined) =>
  db
    .select({ response: responses, visit: visits, card: jobCards, alertStatus: alerts.status })
    .from(responses)
    .innerJoin(visits, eq(visits.id, responses.visitId))
    .innerJoin(jobCards, eq(jobCards.id, visits.jobCardId))
    .leftJoin(alerts, eq(alerts.responseId, responses.id))
    .where(and(range, isNull(responses.deletedAt)));

type ReportResponseRow = Awaited<ReturnType<typeof reportResponses>>[number];

function reportResponseOf(r: ReportResponseRow): ReportInput["responses"][number] {
  return {
    response: {
      id: r.response.id,
      visitId: r.response.visitId,
      questionsVersion: r.response.questionsVersion,
      submittedAt: r.response.submittedAt.toISOString(),
      answers: r.response.answers as Answers,
      deletedAt: null,
    },
    visit: visitOf(r.visit),
    // Display fields for the flagged list only; an erased card has no name (domain maps "" to null).
    jobCard: {
      ...cardOf(r.card),
      jobCardNo: r.card.jobCardNo,
      customerName: r.card.erasedAt === null ? (r.card.customerName ?? "") : "",
    },
  };
}

/** Visits and live responses of the range, plus alert statuses and the flagged list's display fields. */
export async function loadReportInput(db: Db, range: SQL | undefined): Promise<ReportInput> {
  const [visitRows, responseRows] = await Promise.all([
    reportVisits(db, range),
    reportResponses(db, range),
  ]);
  return {
    visits: visitRows.map((r) => ({ visit: visitOf(r.visit), jobCard: cardOf(r.card) })),
    responses: responseRows.map(reportResponseOf),
    alerts: responseRows.flatMap((r) =>
      r.alertStatus === null ? [] : [{ responseId: r.response.id, status: r.alertStatus }],
    ),
  };
}

const FOLLOW_UP_CODES = QUESTIONNAIRE_V2.questions.filter((q) => q.parent).map((q) => q.code);
const followUps = sql`ARRAY[${sql.join(
  FOLLOW_UP_CODES.map((c) => sql`${c}`),
  sql`, `,
)}]::text[]`;

function slimVisit(
  id: string,
  v: { completedAt: Date | null; cancelledAt: Date | null; replacedBy: string | null },
): Visit {
  return {
    id,
    jobCardNo: "",
    phone: null,
    token: "",
    createdBy: "",
    createdAt: "",
    expiresAt: "",
    openedAt: null,
    completedAt: v.completedAt?.toISOString() ?? null,
    cancelledAt: v.cancelledAt?.toISOString() ?? null,
    replacedBy: v.replacedBy,
  };
}

function slimCard(advisorId: string, serviceDate: string): JobCard {
  return {
    jobCardNo: "",
    customerName: "",
    phone: null,
    regNo: "",
    model: "",
    vehicleType: "scooter",
    serviceType: "",
    serviceDate,
    advisorId,
  };
}

const matrixVisits = (db: Db, where: SQL | undefined) =>
  db
    .select({
      id: visits.id,
      completedAt: visits.completedAt,
      cancelledAt: visits.cancelledAt,
      replacedBy: visits.replacedBy,
      advisorId: jobCards.advisorId,
      serviceDate: jobCards.serviceDate,
    })
    .from(visits)
    .innerJoin(jobCards, eq(jobCards.id, visits.jobCardId))
    .where(where);

const matrixResponses = (db: Db, where: SQL | undefined) =>
  db
    .select({
      id: responses.id,
      visitId: responses.visitId,
      answers: sql<AnswerMap>`${responses.answers} - ${followUps}`,
      alertStatus: alerts.status,
      advisorId: jobCards.advisorId,
      serviceDate: jobCards.serviceDate,
      completedAt: visits.completedAt,
      cancelledAt: visits.cancelledAt,
      replacedBy: visits.replacedBy,
    })
    .from(responses)
    .innerJoin(visits, eq(visits.id, responses.visitId))
    .innerJoin(jobCards, eq(jobCards.id, visits.jobCardId))
    .leftJoin(alerts, eq(alerts.responseId, responses.id))
    .where(and(where, isNull(responses.deletedAt)));

type MatrixResponseRow = Awaited<ReturnType<typeof matrixResponses>>[number];

function matrixResponseOf(r: MatrixResponseRow): ReportInput["responses"][number] {
  return {
    response: {
      id: r.id,
      visitId: r.visitId,
      questionsVersion: 0,
      submittedAt: "",
      answers: r.answers,
      deletedAt: null,
    },
    visit: slimVisit(r.visitId, r),
    jobCard: slimCard(r.advisorId, r.serviceDate),
  };
}

/** Matrix load: slim rows, no names; follow-up free text is stripped in SQL (LLD s28.3). */
export async function loadMatrixInput(db: Db, where: SQL | undefined): Promise<ReportInput> {
  const [visitRows, responseRows] = await Promise.all([
    matrixVisits(db, where),
    matrixResponses(db, where),
  ]);
  return {
    visits: visitRows.map((r) => ({
      visit: slimVisit(r.id, r),
      jobCard: slimCard(r.advisorId, r.serviceDate),
    })),
    responses: responseRows.map(matrixResponseOf),
    alerts: responseRows.flatMap((r) =>
      r.alertStatus === null ? [] : [{ responseId: r.id, status: r.alertStatus }],
    ),
  };
}

/** Advisors in scope with their branch name; a deactivated branch counts as inactive. */
export async function loadMatrixAdvisors(
  db: Db,
  scope: Scope,
  wanted?: string,
): Promise<AdvisorInfo[]> {
  const rows = await db
    .select({
      id: advisors.id,
      name: advisors.name,
      active: advisors.active,
      branchId: advisors.branchId,
      branchName: branches.name,
      branchActive: branches.active,
    })
    .from(advisors)
    .innerJoin(branches, eq(branches.id, advisors.branchId))
    .where(branchFilter(advisors.branchId, scope, wanted));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    branchId: r.branchId,
    branchName: r.branchName,
    active: r.active && r.branchActive,
  }));
}
