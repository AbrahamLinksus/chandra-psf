import "server-only";
import { and, asc, count, eq, gte, isNull, lte, type SQL } from "drizzle-orm";
import type { AnalyticsFilters, AnalyticsRepo } from "@/data/access/repos/analytics";
import { err, ok } from "@/data/access/result";
import { computeAdvisorMatrix, matrixMonths } from "@/domain/metrics/advisorMatrix";
import { computeAdvisorReport } from "@/domain/metrics/advisorReport";
import { previousPeriod } from "@/domain/metrics/filters";
import { computeOverview } from "@/domain/metrics/overview";
import { PERIOD_MESSAGES, resolvePeriod } from "@/domain/metrics/period";
import { isMainAdmin } from "@/domain/roles";
import { istDateOf } from "@/domain/time";
import type { AnalyticsInput } from "@/domain/types";
import { guard, type RequestCtx, type Scope } from "../ctx";
import { advisors, alerts, branches, jobCards, responses, visits } from "../db/schema";
import { branchFilter, inScope, requireAdmin, scopeOf } from "../scope";
import {
  advisorLabels,
  cardOf,
  loadAdvisor,
  loadMatrixAdvisors,
  loadMatrixInput,
  loadReportInput,
  visitOf,
} from "./analyticsRows";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_ADVISOR = "Not found";
type Answers = AnalyticsInput["responses"][number]["response"]["answers"];

export class ServerAnalyticsRepo implements AnalyticsRepo {
  constructor(protected readonly ctx: RequestCtx) {}

  getAnalytics: AnalyticsRepo["getAnalytics"] = (f: AnalyticsFilters) =>
    guard(this.ctx, "analytics.getAnalytics", "read", async () => {
      const auth = requireAdmin(this.ctx);
      if (!auth.ok) return auth;
      const scope = scopeOf(auth.value.user);
      // Current and previous period, so the arrows can compare (S-11: by service date).
      const range = and(
        gte(jobCards.serviceDate, previousPeriod(f).from),
        lte(jobCards.serviceDate, f.to),
        branchFilter(jobCards.branchId, scope, f.branchId),
      );
      const [input, who] = await Promise.all([
        this.load(range, scope, f.branchId),
        advisorLabels(this.ctx.db, scope, f.branchId),
      ]);
      return ok(computeOverview(input, f, who.names, who.branches));
    });

  getAdvisorReport: AnalyticsRepo["getAdvisorReport"] = (advisorId, period) =>
    guard(this.ctx, "analytics.getAdvisorReport", "read", async () => {
      const auth = requireAdmin(this.ctx);
      if (!auth.ok) return auth;
      const scope = scopeOf(auth.value.user);
      if (!UUID.test(advisorId)) return err("NOT_FOUND", NO_ADVISOR);
      const resolved = resolvePeriod(period, istDateOf(this.ctx.clock.now()));
      if (!resolved.ok) {
        const m = PERIOD_MESSAGES[resolved.problem];
        return err("VALIDATION", m.message, m.fields);
      }
      const advisor = await loadAdvisor(this.ctx.db, advisorId);
      // Unknown and other-branch advisors get the same reply (S-34).
      if (!advisor || !inScope(scope, advisor.branchId)) return err("NOT_FOUND", NO_ADVISOR);
      const { period: p } = resolved;
      const range = and(
        eq(jobCards.branchId, advisor.branchId),
        eq(jobCards.advisorId, advisor.id),
        gte(jobCards.serviceDate, p.previous.from),
        lte(jobCards.serviceDate, p.to),
        branchFilter(jobCards.branchId, scope),
      );
      return ok(computeAdvisorReport(await loadReportInput(this.ctx.db, range), advisor, p));
    });

  getAdvisorMatrix: AnalyticsRepo["getAdvisorMatrix"] = (q) =>
    guard(this.ctx, "analytics.getAdvisorMatrix", "read", async () => {
      const auth = requireAdmin(this.ctx);
      if (!auth.ok) return auth;
      const scope = scopeOf(auth.value.user);
      const today = istDateOf(this.ctx.clock.now());
      const first = matrixMonths(q.months, today)[0];
      const where = and(
        branchFilter(jobCards.branchId, scope, q.branchId),
        gte(jobCards.serviceDate, first?.from ?? today),
        lte(jobCards.serviceDate, today),
      );
      const [input, people] = await Promise.all([
        loadMatrixInput(this.ctx.db, where),
        loadMatrixAdvisors(this.ctx.db, scope, q.branchId),
      ]);
      // A branch admin's branchId never narrows or widens: the scope already holds their branch.
      const query = scope.kind === "all" ? q : { months: q.months, metric: q.metric };
      return ok(computeAdvisorMatrix(input, people, query, today));
    });

  getFilterOptions: AnalyticsRepo["getFilterOptions"] = (f) =>
    guard(this.ctx, "analytics.getFilterOptions", "read", async () => {
      const auth = requireAdmin(this.ctx);
      if (!auth.ok) return auth;
      const { user } = auth.value;
      const scope = scopeOf(user);
      const advisorRows = await this.ctx.db
        .select()
        .from(advisors)
        .where(and(branchFilter(advisors.branchId, scope, f?.branchId), eq(advisors.active, true)))
        .orderBy(asc(advisors.name));
      const cards = await this.ctx.db
        .selectDistinct({ model: jobCards.model, vehicleType: jobCards.vehicleType })
        .from(jobCards)
        .where(branchFilter(jobCards.branchId, scope, f?.branchId));
      const base = {
        models: [...new Set(cards.map((c) => c.model))].sort((a, b) => a.localeCompare(b)),
        vehicleTypes: [...new Set(cards.map((c) => c.vehicleType))],
        advisors: advisorRows.map((a) => ({
          id: a.id,
          name: a.name,
          branchId: a.branchId,
          active: a.active,
        })),
      };
      if (!isMainAdmin(user.role)) return ok(base);
      const list = await this.ctx.db.select().from(branches).orderBy(asc(branches.name));
      const all = list.map((b) => ({
        id: b.id,
        name: b.name,
        city: b.city,
        active: b.active,
        createdAt: b.createdAt.toISOString(),
      }));
      return ok({ ...base, branches: all });
    });

  /** Alerts of deleted responses are not open alerts (S-09). */
  private async countOpen(scope: Scope, wanted?: string): Promise<number> {
    const [open] = await this.ctx.db
      .select({ n: count() })
      .from(alerts)
      .innerJoin(responses, eq(responses.id, alerts.responseId))
      .where(
        and(
          isNull(responses.deletedAt),
          eq(alerts.status, "open"),
          branchFilter(alerts.branchId, scope, wanted),
        ),
      );
    return open?.n ?? 0;
  }

  private async load(
    range: SQL | undefined,
    scope: Scope,
    wanted?: string,
  ): Promise<AnalyticsInput> {
    const { db } = this.ctx;
    const visitRows = await db
      .select({ visit: visits, card: jobCards })
      .from(visits)
      .innerJoin(jobCards, eq(jobCards.id, visits.jobCardId))
      .where(range);
    const responseRows = await db
      .select({ response: responses, visit: visits, card: jobCards })
      .from(responses)
      .innerJoin(visits, eq(visits.id, responses.visitId))
      .innerJoin(jobCards, eq(jobCards.id, visits.jobCardId))
      .where(and(range, isNull(responses.deletedAt)));
    const openAlerts = await this.countOpen(scope, wanted);
    return {
      visits: visitRows.map((r) => ({ visit: visitOf(r.visit), jobCard: cardOf(r.card) })),
      responses: responseRows.map((r) => ({
        response: {
          id: r.response.id,
          visitId: r.response.visitId,
          questionsVersion: r.response.questionsVersion,
          submittedAt: r.response.submittedAt.toISOString(),
          answers: r.response.answers as Answers,
          deletedAt: null,
        },
        visit: visitOf(r.visit),
        jobCard: cardOf(r.card),
      })),
      openAlerts,
      now: this.ctx.clock.now(),
    };
  }
}
