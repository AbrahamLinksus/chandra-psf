// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
/* eslint-disable max-lines-per-function -- fixture builder and describe block */
import { advisors, jobCards, questionnaires, responses, visits } from "@/server/db/schema";
import { QUESTIONNAIRE_V2 } from "@/domain/questionnaire";
import { makeServerCtx, must, seedBranch, seedUser } from "../../../support/serverCtx";

vi.mock("server-only", () => ({}));
const { ServerAnalyticsRepo } = await import("@/server/repos/analytics");
const { analyticsRpc } = await import("@/server/rpc/analytics");

type Env = Awaited<ReturnType<typeof makeServerCtx>>;
let env: Env;
beforeEach(async () => {
  env = await makeServerCtx();
  env.clock.at = new Date("2026-12-06T06:00:00.000Z");
  await env.db
    .insert(questionnaires)
    .values({ version: QUESTIONNAIRE_V2.version, definition: QUESTIONNAIRE_V2 });
});
afterEach(async () => {
  await env.client.close();
});

const repo = () => new ServerAnalyticsRepo(env.ctx);
const P30 = { preset: "30d" } as const;
const PHONE = "9840012345";
const REG = "TN09AB1234";

interface Branch {
  id: string;
  advisorId: string;
  userId: string;
}

async function branchWithData(name: string, advisor: string, active = true): Promise<Branch> {
  const id = await seedBranch(env.db, name);
  const userId = await seedUser(env.db, { role: "support", branchId: id });
  const [adv] = await env.db
    .insert(advisors)
    .values({ branchId: id, name: advisor, active })
    .returning();
  const [card] = await env.db
    .insert(jobCards)
    .values({
      branchId: id,
      jobCardNo: `${name}1`,
      jobCardKey: `${name}1`,
      customerName: "Ramesh Kumar",
      phone: `+91${PHONE}`,
      regNo: REG,
      regNoKey: `${name}${REG}`,
      model: "Activa",
      vehicleType: "scooter",
      advisorId: must(adv).id,
      serviceType: "Paid service",
      serviceDate: "2026-11-20",
      createdBy: userId,
    })
    .returning();
  const [v] = await env.db
    .insert(visits)
    .values({
      jobCardId: must(card).id,
      branchId: id,
      createdBy: userId,
      expiresAt: new Date("2027-01-01"),
      completedAt: env.clock.now(),
    })
    .returning();
  await env.db.insert(responses).values({
    visitId: must(v).id,
    questionsVersion: 2,
    answers: { Q1: 1, Q4: 2, Q10: "Yes", Q10a: "Morning", Q1a: "call me on 9840012345" },
    submissionId: crypto.randomUUID(),
  });
  return { id, advisorId: must(adv).id, userId };
}

async function signInAs(role: "main_admin" | "branch_admin" | "support", branchId: string | null) {
  const id = await seedUser(env.db, { role, branchId });
  env.ctx.session = {
    sessionId: "s",
    createdAt: env.clock.now(),
    lastActiveAt: env.clock.now(),
    user: { id, role, name: "M", email: "m@chandra.in", branchId, mustSetPassword: false },
  };
}

describe("advisor report and matrix security edges (T-46)", () => {
  it("a branch admin's other-branch branchId neither widens nor leaks the Matrix", async () => {
    const vel = await branchWithData("Velachery", "Suresh");
    const tam = await branchWithData("Tambaram", "Priya");
    await signInAs("branch_admin", tam.id);
    for (const metric of ["score", "responses", "linksSent"] as const) {
      const m = await repo().getAdvisorMatrix({ months: 24, metric, branchId: vel.id });
      const text = JSON.stringify(m);
      expect(m.ok && m.value.rows.map((r) => r.name)).toEqual(["Priya"]);
      expect(text).not.toContain("Suresh");
      expect(text).not.toContain("Velachery");
    }
  });

  it("other-branch, deactivated-other-branch and unknown advisors give byte-identical errors", async () => {
    const vel = await branchWithData("Velachery", "Suresh");
    const old = await branchWithData("Adyar", "Gone", false);
    const tam = await branchWithData("Tambaram", "Priya");
    await signInAs("branch_admin", tam.id);
    const unknown = JSON.stringify(await repo().getAdvisorReport(crypto.randomUUID(), P30));
    expect(unknown).toContain("NOT_FOUND");
    for (const id of [vel.advisorId, old.advisorId, "x".repeat(40), ""]) {
      expect(JSON.stringify(await repo().getAdvisorReport(id, P30))).toBe(unknown);
    }
    // an invalid period must not tell an out-of-scope caller the advisor exists
    const bad = { from: "2020-01-01", to: "2026-12-06" };
    const a = JSON.stringify(await repo().getAdvisorReport(vel.advisorId, bad));
    const b = JSON.stringify(await repo().getAdvisorReport(crypto.randomUUID(), bad));
    expect(a).toBe(b);
  });

  it("support is FORBIDDEN, even for their own branch's advisor", async () => {
    const vel = await branchWithData("Velachery", "Suresh");
    await signInAs("support", vel.id);
    const r = await repo().getAdvisorReport(vel.advisorId, P30);
    expect(r).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    const m = await repo().getAdvisorMatrix({ months: 6, metric: "score", branchId: vel.id });
    expect(m).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("zod accepts only months 6 / 12 / 24 and the listed metrics", () => {
    const ok = (a: unknown) => analyticsRpc.getAdvisorMatrix.input.safeParse([a]).success;
    for (const months of [6, 12, 24]) expect(ok({ months, metric: "score" })).toBe(true);
    for (const months of [0, 3, 7, 13, 25, -6, "12", null, 12.5]) {
      expect(ok({ months, metric: "score" })).toBe(false);
    }
    for (const metric of ["revenue", "", "Score", "__proto__", 1, null]) {
      expect(ok({ months: 12, metric })).toBe(false);
    }
    expect(ok({ metric: "score" })).toBe(false);
    expect(ok({ months: 12 })).toBe(false);
    expect(analyticsRpc.getAdvisorMatrix.input.safeParse([]).success).toBe(false);
  });

  it("a period over 3 years is VALIDATION for admins; 1,096 days is accepted and 1,097 is not", async () => {
    const vel = await branchWithData("Velachery", "Suresh");
    await signInAs("main_admin", null);
    const over = await repo().getAdvisorReport(vel.advisorId, {
      from: "2023-12-06",
      to: "2026-12-06",
    });
    expect(over).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", message: "Choose a period of at most 3 years" },
    });
    const edge = await repo().getAdvisorReport(vel.advisorId, {
      from: "2023-12-07",
      to: "2026-12-06",
    });
    expect(edge.ok).toBe(true);
  });

  it("neither reply contains a phone number, registration number or free text", async () => {
    const vel = await branchWithData("Velachery", "Suresh");
    await branchWithData("Tambaram", "Priya");
    await signInAs("main_admin", null);
    const rep = JSON.stringify(await repo().getAdvisorReport(vel.advisorId, P30));
    const mat = JSON.stringify(await repo().getAdvisorMatrix({ months: 24, metric: "score" }));
    expect(rep).toContain("Suresh");
    for (const text of [rep, mat]) {
      for (const bad of [PHONE, REG, "TN09", "+91", "phone", "regNo", "call me"]) {
        expect(text).not.toContain(bad);
      }
    }
  });
});
