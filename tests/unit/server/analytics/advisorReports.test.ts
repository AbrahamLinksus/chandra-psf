// @vitest-environment node
/* eslint-disable max-lines, max-lines-per-function -- describe blocks group several tests */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { advisors, alerts, jobCards, questionnaires, responses, visits } from "@/server/db/schema";
import { QUESTIONNAIRE_V2 } from "@/domain/questionnaire";
import type { SessionUser } from "@/server/ctx";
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
const GOOD = { Q1: 4, Q4: 4, Q5: "Yes", Q9: "Yes", Q10: "No" };

function signIn(user: Pick<SessionUser, "id" | "role"> & Partial<SessionUser>): void {
  env.ctx.session = {
    sessionId: "s",
    createdAt: env.clock.now(),
    lastActiveAt: env.clock.now(),
    user: { name: "Meena", email: "m@chandra.in", branchId: null, mustSetPassword: false, ...user },
  };
}

interface Branch {
  id: string;
  advisorId: string;
  userId: string;
  name: string;
}

async function newBranch(name: string, advisorName = `Adv ${name}`): Promise<Branch> {
  const id = await seedBranch(env.db, name);
  const userId = await seedUser(env.db, { role: "support", branchId: id });
  const [adv] = await env.db
    .insert(advisors)
    .values({ branchId: id, name: advisorName })
    .returning();
  return { id, advisorId: must(adv).id, userId, name };
}

interface Seed {
  total: number;
  done: number;
  date: string;
  tag: string;
  answers?: object;
  advisorId?: string;
}

/** `total` links dated `date`; the first `done` are completed with a response. */
async function seed(b: Branch, o: Seed) {
  const out: { visitId: string; responseId: string | null; cardId: string }[] = [];
  for (let i = 0; i < o.total; i++) {
    const key = `${o.tag}${String(i)}`;
    const [card] = await env.db
      .insert(jobCards)
      .values({
        branchId: b.id,
        jobCardNo: key,
        jobCardKey: key,
        customerName: "Ramesh Kumar",
        phone: "+919840012345",
        regNo: `TN-${key}`,
        regNoKey: key,
        model: "Activa",
        vehicleType: "scooter",
        advisorId: o.advisorId ?? b.advisorId,
        serviceType: "Paid service",
        serviceDate: o.date,
        createdBy: b.userId,
      })
      .returning();
    const completed = i < o.done;
    const [v] = await env.db
      .insert(visits)
      .values({
        jobCardId: must(card).id,
        branchId: b.id,
        createdBy: b.userId,
        expiresAt: new Date("2027-01-01"),
        completedAt: completed ? env.clock.now() : null,
      })
      .returning();
    let responseId: string | null = null;
    if (completed) {
      const [r] = await env.db
        .insert(responses)
        .values({
          visitId: must(v).id,
          questionsVersion: 2,
          answers: o.answers ?? GOOD,
          submissionId: crypto.randomUUID(),
        })
        .returning();
      responseId = must(r).id;
    }
    out.push({ visitId: must(v).id, responseId, cardId: must(card).id });
  }
  return out;
}

const asMain = async () => {
  signIn({ id: await seedUser(env.db, { role: "main_admin" }), role: "main_admin" });
};
const asBranchAdmin = async (b: Branch) => {
  signIn({
    id: await seedUser(env.db, { role: "branch_admin", branchId: b.id }),
    role: "branch_admin",
    branchId: b.id,
  });
};

describe("advisor report (T-46)", () => {
  it("S-34 / a branch admin gets NOT_FOUND for another branch's advisor, the same reply as an unknown id", async () => {
    const vel = await newBranch("Velachery");
    const tam = await newBranch("Tambaram");
    await asBranchAdmin(tam);
    const other = await repo().getAdvisorReport(vel.advisorId, P30);
    const unknown = await repo().getAdvisorReport(crypto.randomUUID(), P30);
    const junk = await repo().getAdvisorReport("not-a-uuid", P30);
    expect(other).toEqual({ ok: false, error: { code: "NOT_FOUND", message: "Not found" } });
    expect(unknown).toEqual(other);
    expect(junk).toEqual(other);
    const own = await repo().getAdvisorReport(tam.advisorId, P30);
    expect(own.ok).toBe(true);
  });

  it("support is FORBIDDEN from both methods", async () => {
    const vel = await newBranch("Velachery");
    signIn({ id: vel.userId, role: "support", branchId: vel.id });
    expect(await repo().getAdvisorReport(vel.advisorId, P30)).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(await repo().getAdvisorMatrix({ months: 12, metric: "score" })).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
  });

  it("the main admin reads any branch's advisor", async () => {
    const vel = await newBranch("Velachery");
    await asMain();
    const r = await repo().getAdvisorReport(vel.advisorId, P30);
    expect(r.ok && r.value.advisor.branchName).toBe("Velachery");
  });

  it("a period over 3 years is VALIDATION with the plain-language message", async () => {
    const vel = await newBranch("Velachery");
    await asBranchAdmin(vel);
    const r = await repo().getAdvisorReport(vel.advisorId, {
      from: "2023-12-01",
      to: "2026-12-06",
    });
    expect(r).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Choose a period of at most 3 years",
        fields: ["from"],
      },
    });
    const future = await repo().getAdvisorReport(vel.advisorId, {
      from: "2026-12-01",
      to: "2026-12-10",
    });
    expect(future).toMatchObject({ error: { code: "VALIDATION", fields: ["to"] } });
  });

  it("zod rejects months other than 6 / 12 / 24, unknown metrics and extra keys", () => {
    const ok = (a: unknown) => analyticsRpc.getAdvisorMatrix.input.safeParse([a]).success;
    expect(ok({ months: 12, metric: "score" })).toBe(true);
    expect(ok({ months: 6, metric: "category3", branchId: "b" })).toBe(true);
    expect(ok({ months: 7, metric: "score" })).toBe(false);
    expect(ok({ months: 12, metric: "revenue" })).toBe(false);
    expect(ok({ months: 12, metric: "score", extra: 1 })).toBe(false);
    const rep = (p: unknown) =>
      analyticsRpc.getAdvisorReport.input.safeParse([crypto.randomUUID(), p]).success;
    expect(rep({ preset: "30d" })).toBe(true);
    expect(rep({ preset: "10d" })).toBe(false);
    expect(rep({ from: "2026-10-01", to: "2026-10-31" })).toBe(true);
    expect(rep({ from: "1 Oct", to: "2026-10-31" })).toBe(false);
  });

  it("S-37 / deleting a response lowers responses and rate, restoring brings them back; erased customers still count", async () => {
    const vel = await newBranch("Velachery", "Suresh");
    await asBranchAdmin(vel);
    const rows = await seed(vel, {
      total: 20,
      done: 15,
      date: "2026-11-20",
      tag: "S",
      answers: { Q1: 1, Q4: 4, Q10: "Yes", Q10a: "Morning" },
    });
    const first = await repo().getAdvisorReport(vel.advisorId, P30);
    if (!first.ok) throw new Error("expected ok");
    expect(first.value.volume.responses.value).toBe(15);
    expect(first.value.volume.responseRate.value).toBe(75);
    expect(first.value.volume.linksSent.value).toBe(20);
    expect(first.value.flaggedTotal).toBe(15);

    const gone = must(rows[0]?.responseId);
    await env.db
      .update(responses)
      .set({ deletedAt: env.clock.now() })
      .where(eq(responses.id, gone));
    const del = await repo().getAdvisorReport(vel.advisorId, P30);
    expect(
      del.ok && [del.value.volume.responses.value, del.value.volume.responseRate.value],
    ).toEqual([14, 70]);
    await env.db.update(responses).set({ deletedAt: null }).where(eq(responses.id, gone));
    const back = await repo().getAdvisorReport(vel.advisorId, P30);
    expect(
      back.ok && [back.value.volume.responses.value, back.value.volume.responseRate.value],
    ).toEqual([15, 75]);

    await env.db
      .update(jobCards)
      .set({ customerName: null, phone: null, regNo: null, erasedAt: env.clock.now() })
      .where(eq(jobCards.id, must(rows[1]).cardId));
    const erased = await repo().getAdvisorReport(vel.advisorId, P30);
    if (!erased.ok) throw new Error("expected ok");
    expect(erased.value.volume.responses.value).toBe(15);
    const names = erased.value.flagged.map((f) => f.customerName);
    expect(names.filter((n) => n === null)).toHaveLength(1);
    expect(names.filter((n) => n === "Ramesh Kumar")).toHaveLength(14);
    const text = JSON.stringify(erased.value);
    expect(text).not.toContain("919840012345");
    expect(text).not.toContain("TN-S");
  });

  it("alerts are counted per status and shown on the flagged rows", async () => {
    const vel = await newBranch("Velachery");
    await asBranchAdmin(vel);
    const rows = await seed(vel, {
      total: 3,
      done: 3,
      date: "2026-11-20",
      tag: "A",
      answers: { Q1: 1 },
    });
    for (const [i, row] of rows.entries()) {
      if (i === 2) continue;
      await env.db.insert(alerts).values({
        responseId: must(row.responseId),
        branchId: vel.id,
        reasons: [{ kind: "low_rating", code: "Q1" }],
        notes: [],
        status: i === 0 ? "resolved" : "open",
      });
    }
    const r = await repo().getAdvisorReport(vel.advisorId, P30);
    if (!r.ok) throw new Error("expected ok");
    expect([r.value.problems.alertsRaised.value, r.value.problems.alertsResolved.value]).toEqual([
      2, 1,
    ]);
    expect(r.value.problems.lowRatings.value).toBe(3);
    expect(r.value.flagged.map((f) => f.alertStatus).sort()).toEqual([null, "open", "resolved"]);
  });

  it("S-35 / a deactivated advisor is reportable and shows in the Matrix only while a shown month has his links", async () => {
    const vel = await newBranch("Velachery", "Suresh");
    const [vijay] = await env.db
      .insert(advisors)
      .values({ branchId: vel.id, name: "Vijay", active: false })
      .returning();
    const vid = must(vijay).id;
    // Q4 = 4 (75) and Q1 = 3 (50) on six responses, Q1 = 2 (25) on one: Score 64 (S-35)
    const v64 = { Q4: 4, Q1: 3 };
    const nov = await seed(vel, {
      total: 5,
      done: 4,
      date: "2026-11-18",
      tag: "VJ",
      advisorId: vid,
      answers: v64,
    });
    await seed(vel, {
      total: 4,
      done: 3,
      date: "2026-10-05",
      tag: "VK",
      advisorId: vid,
      answers: v64,
    });
    await env.db
      .update(responses)
      .set({ answers: { Q4: 4, Q1: 2 } })
      .where(eq(responses.id, must(nov[0]?.responseId)));
    await asBranchAdmin(vel);
    const r = await repo().getAdvisorReport(vid, { from: "2026-09-08", to: "2026-12-06" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.value.advisor.active).toBe(false);
    expect([r.value.volume.linksSent.value, r.value.volume.responses.value]).toEqual([9, 7]);
    expect(r.value.core.score.value).toBe(64);
    expect(r.value.volume.responseRate.value).toBe(78);
    const sc = await repo().getAdvisorMatrix({ months: 12, metric: "score" });
    expect(sc.ok && sc.value.rows.find((x) => x.name === "Vijay")?.whole.value).toBe(64);

    for (const months of [12, 6] as const) {
      const m = await repo().getAdvisorMatrix({ months, metric: "responses" });
      expect(m.ok && m.value.rows.map((x) => x.name)).toEqual(["Suresh", "Vijay"]);
    }
    // 2 months: Nov and Dec shown is not an option; move the clock so no shown month holds his links
    env.clock.at = new Date("2027-06-10T06:00:00.000Z");
    const late = await repo().getAdvisorMatrix({ months: 6, metric: "responses" });
    expect(late.ok && late.value.rows.map((x) => x.name)).toEqual(["Suresh"]);
    const wide = await repo().getAdvisorMatrix({ months: 12, metric: "responses" });
    expect(wide.ok && wide.value.rows.map((x) => x.name)).toEqual(["Suresh", "Vijay"]);
  });

  it("S-34 / matrix scope: a branch admin's branchId never widens; the main admin sees both branches", async () => {
    const vel = await newBranch("Velachery", "Suresh");
    const tam = await newBranch("Tambaram", "Priya");
    await seed(vel, { total: 4, done: 4, date: "2026-11-18", tag: "V" });
    await seed(tam, { total: 2, done: 2, date: "2026-11-18", tag: "T" });

    await asBranchAdmin(tam);
    const mine = await repo().getAdvisorMatrix({
      months: 12,
      metric: "responses",
      branchId: vel.id,
    });
    expect(mine.ok && mine.value.rows.map((x) => x.name)).toEqual(["Priya"]);

    await asMain();
    const all = await repo().getAdvisorMatrix({ months: 12, metric: "responses" });
    if (!all.ok) throw new Error("expected ok");
    expect(all.value.rows.map((x) => [x.name, x.branchName, x.whole.value])).toEqual([
      ["Priya", "Tambaram", 2],
      ["Suresh", "Velachery", 4],
    ]);
    expect(all.value.months).toHaveLength(12);
    const nov = all.value.months.findIndex((m) => m.month === "2026-11");
    expect(all.value.rows[1]?.cells[nov]).toEqual({ value: 4, responses: 4 });
    const one = await repo().getAdvisorMatrix({ months: 12, metric: "score", branchId: tam.id });
    expect(one.ok && one.value.rows.map((x) => x.name)).toEqual(["Priya"]);
    const none = await repo().getAdvisorMatrix({
      months: 6,
      metric: "score",
      branchId: crypto.randomUUID(),
    });
    expect(none.ok && none.value.rows).toEqual([]);
  });

  it("the Matrix strips follow-up text and never carries names or phones", async () => {
    const vel = await newBranch("Velachery");
    await seed(vel, {
      total: 3,
      done: 3,
      date: "2026-11-18",
      tag: "M",
      answers: { Q1: 5, Q1a: "secret text" },
    });
    await asMain();
    const m = await repo().getAdvisorMatrix({ months: 6, metric: "avgSatisfaction" });
    const text = JSON.stringify(m);
    expect(text).not.toContain("secret text");
    expect(text).not.toContain("Ramesh");
    expect(m.ok && m.value.rows[0]?.whole.value).toBe(5);
  });
});
