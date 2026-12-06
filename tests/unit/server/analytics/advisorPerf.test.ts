// @vitest-environment node
/* eslint-disable max-lines-per-function -- one-off measurement script */
// Speed measurement for T-46 (LLD s28.4). Skipped unless PERF=1: `PERF=1 pnpm exec vitest run <this file>`.
import { describe, expect, it, vi } from "vitest";
import { advisors, jobCards, questionnaires, responses, visits } from "@/server/db/schema";
import { QUESTIONNAIRE_V2 } from "@/domain/questionnaire";
import { makeServerCtx, must, seedBranch, seedUser } from "../../../support/serverCtx";

vi.mock("server-only", () => ({}));
const { ServerAnalyticsRepo } = await import("@/server/repos/analytics");
const { loadMatrixInput } = await import("@/server/repos/analyticsRows");

const PER_ADVISOR_MONTH = Number(process.env.PERF_PER_MONTH ?? 150);
const ADVISORS_PER_BRANCH = 5;
const RUNS = 12;
const chunks = <T>(a: T[], n = 2000): T[][] =>
  Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, (i + 1) * n));

function p95(ms: number[]): number {
  const s = [...ms].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)] ?? 0;
}

describe.skipIf(!process.env.PERF)("advisor report speed", () => {
  it("24 months x 2 branches", { timeout: 600_000 }, async () => {
    const env = await makeServerCtx();
    env.clock.at = new Date("2026-12-06T06:00:00.000Z");
    await env.db
      .insert(questionnaires)
      .values({ version: QUESTIONNAIRE_V2.version, definition: QUESTIONNAIRE_V2 });
    const adminId = await seedUser(env.db, { role: "main_admin" });
    const advisorIds: { id: string; branchId: string }[] = [];
    for (const name of ["Alpha", "Beta"]) {
      const branchId = await seedBranch(env.db, name);
      for (let i = 0; i < ADVISORS_PER_BRANCH; i++) {
        const [a] = await env.db
          .insert(advisors)
          .values({ branchId, name: `${name}${String(i)}` })
          .returning();
        advisorIds.push({ id: must(a).id, branchId });
      }
    }
    const userId = await seedUser(env.db, {
      role: "support",
      branchId: advisorIds[0]?.branchId ?? null,
    });
    let n = 0;
    for (const a of advisorIds) {
      for (let m = 0; m < 24; m++) {
        const d = new Date(Date.UTC(2024, 11 + m, 1));
        const rows = Array.from({ length: PER_ADVISOR_MONTH }, (_, i) => {
          const key = `K${String(n++)}`;
          const day = String(1 + (i % 27)).padStart(2, "0");
          const date = `${d.toISOString().slice(0, 7)}-${day}`;
          return {
            branchId: a.branchId,
            jobCardNo: key,
            jobCardKey: key,
            customerName: "Cust",
            phone: "+919840012345",
            regNo: key,
            regNoKey: key,
            model: "Activa",
            vehicleType: "scooter" as const,
            advisorId: a.id,
            serviceType: "Paid service",
            serviceDate: date <= "2026-12-06" ? date : "2026-12-01",
            createdBy: userId,
          };
        });
        for (const c of chunks(rows)) {
          const cards = await env.db
            .insert(jobCards)
            .values(c)
            .returning({ id: jobCards.id, k: jobCards.jobCardKey });
          const vs = await env.db
            .insert(visits)
            .values(
              cards.map((x, i) => ({
                jobCardId: x.id,
                branchId: a.branchId,
                createdBy: userId,
                expiresAt: new Date("2027-06-01"),
                completedAt: i % 10 < 7 ? new Date("2026-12-01") : null,
              })),
            )
            .returning({ id: visits.id, c: visits.completedAt });
          await env.db.insert(responses).values(
            vs
              .filter((v) => v.c !== null)
              .map((v) => ({
                visitId: v.id,
                questionsVersion: 2,
                answers: {
                  Q1: 4,
                  Q2: "No",
                  Q4: 5,
                  Q5: "Yes",
                  Q6: "Yes",
                  Q7: "Yes",
                  Q9: "Yes",
                  Q10: "No",
                  Q3: "ok text",
                },
                submissionId: crypto.randomUUID(),
              })),
          );
        }
      }
    }
    env.ctx.session = {
      sessionId: "s",
      createdAt: env.clock.now(),
      lastActiveAt: env.clock.now(),
      user: {
        id: adminId,
        name: "M",
        email: "m@c.in",
        role: "main_admin",
        branchId: null,
        mustSetPassword: false,
      },
    };
    const repo = new ServerAnalyticsRepo(env.ctx);
    const time = async (f: () => Promise<{ ok: boolean }>) => {
      const out: number[] = [];
      for (let i = 0; i < RUNS; i++) {
        const t = performance.now();
        const r = await f();
        out.push(performance.now() - t);
        expect(r.ok).toBe(true);
      }
      return out.slice(1);
    };
    const sqlOnly = await time(async () => {
      await loadMatrixInput(env.db, undefined);
      return { ok: true };
    });
    const matrix = await time(() => repo.getAdvisorMatrix({ months: 24, metric: "score" }));
    const report = await time(() =>
      repo.getAdvisorReport(must(advisorIds[0]).id, { preset: "365d" }),
    );
    const report3y = await time(() =>
      repo.getAdvisorReport(must(advisorIds[0]).id, { from: "2023-12-07", to: "2026-12-06" }),
    );
    const line = (l: string, v: number[]) =>
      `${l}: p95 ${p95(v).toFixed(0)} ms, median ${[...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]?.toFixed(0) ?? "?"} ms`;
    console.log(
      `PERF visits=${String(n)}\n${line("matrix24-load-only", sqlOnly)}
${line("matrix24", matrix)}\n${line("report365", report)}\n${line("report3y", report3y)}`,
    );
    await env.client.close();
  });
});
