// @vitest-environment node
/* eslint-disable max-lines, max-lines-per-function -- one describe per SPEC scenario */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { AdvisorReport, PeriodInput } from "@/domain/reportTypes";
import { defaultFilters } from "@/domain/metrics/filters";
import { matrixBand } from "@/domain/metrics/bands";
import { QUESTIONNAIRE_V2 } from "@/domain/questionnaire";
import { advisors, alerts, jobCards, questionnaires, responses, visits } from "@/server/db/schema";
import type { SessionUser } from "@/server/ctx";
import {
  flaggedRows,
  numberRows,
  toPrintable,
} from "@/features/admin-advisor-reports/print/printRows";
import { makeServerCtx, must, seedBranch, seedUser } from "../../../support/serverCtx";
import { scenarioRows, type Who } from "../../domain/metrics/advisorScenarioData";

vi.mock("server-only", () => ({}));
const { ServerAnalyticsRepo } = await import("@/server/repos/analytics");

type Env = Awaited<ReturnType<typeof makeServerCtx>>;
const P30 = { preset: "30d" } as const;
const NOW = new Date("2026-12-06T06:00:00.000Z");

let env: Env;
let vel = "";
let tam = "";
const advisorId = {} as Record<Who, string>;
const ids = new Map<string, { responseId: string | null; cardId: string }>();
const users = { meena: "", ravi: "", priya: "", owner: "" };

const repo = () => new ServerAnalyticsRepo(env.ctx);

function signIn(user: Pick<SessionUser, "id" | "role"> & Partial<SessionUser>): void {
  env.ctx.session = {
    sessionId: "s",
    createdAt: env.clock.now(),
    lastActiveAt: env.clock.now(),
    user: { name: "Meena", email: "m@chandra.in", branchId: null, mustSetPassword: false, ...user },
  };
}
const asMeena = () => {
  signIn({ id: users.meena, role: "branch_admin", branchId: vel });
};
const asRavi = () => {
  signIn({ id: users.ravi, role: "branch_admin", branchId: tam });
};
const asPriya = () => {
  signIn({ id: users.priya, role: "support", branchId: vel });
};
const asOwner = () => {
  signIn({ id: users.owner, role: "main_admin" });
};

async function report(who: Who, p: PeriodInput): Promise<AdvisorReport> {
  const r = await repo().getAdvisorReport(advisorId[who], p);
  if (!r.ok) throw new Error(`report failed: ${r.error.code}`);
  return r.value;
}

async function matrix(
  q: Parameters<InstanceType<typeof ServerAnalyticsRepo>["getAdvisorMatrix"]>[0],
) {
  const r = await repo().getAdvisorMatrix(q);
  if (!r.ok) throw new Error(`matrix failed: ${r.error.code}`);
  return r.value;
}

async function overviewOf(f: { from: string; to: string; advisorId?: string }) {
  const r = await repo().getAnalytics(f);
  if (!r.ok) throw new Error(`overview failed: ${r.error.code}`);
  return r.value;
}

/** Loads the whole scenario of docs/SPEC.md s5.1 into one PGlite database (two branches). */
beforeAll(async () => {
  env = await makeServerCtx();
  env.clock.at = NOW;
  await env.db
    .insert(questionnaires)
    .values({ version: QUESTIONNAIRE_V2.version, definition: QUESTIONNAIRE_V2 });
  vel = await seedBranch(env.db, "Velachery");
  tam = await seedBranch(env.db, "Tambaram");
  users.meena = await seedUser(env.db, { role: "branch_admin", branchId: vel, name: "Meena" });
  users.ravi = await seedUser(env.db, { role: "branch_admin", branchId: tam, name: "Ravi" });
  users.priya = await seedUser(env.db, { role: "support", branchId: vel, name: "Priya" });
  users.owner = await seedUser(env.db, { role: "main_admin", name: "Owner" });
  const people: [Who, string, boolean][] = [
    ["suresh", vel, true],
    ["karthik", vel, true],
    ["vijay", vel, false],
    ["arun", vel, true],
    ["anand", tam, true],
  ];
  for (const [who, branchId, active] of people) {
    const [a] = await env.db
      .insert(advisors)
      .values({ branchId, name: who.charAt(0).toUpperCase() + who.slice(1), active })
      .returning();
    advisorId[who] = must(a).id;
  }
  for (const row of scenarioRows()) {
    const branchId = row.who === "anand" ? tam : vel;
    const no = row.jobCardNo ?? row.key;
    const [card] = await env.db
      .insert(jobCards)
      .values({
        branchId,
        jobCardNo: no,
        jobCardKey: no,
        customerName: "Ramesh Kumar",
        phone: "+919840012345",
        regNo: `TN-${row.key}`,
        regNoKey: row.key,
        model: "Activa",
        vehicleType: "scooter",
        advisorId: advisorId[row.who],
        serviceType: "Paid service",
        serviceDate: row.date,
        createdBy: users.meena,
      })
      .returning();
    const [v] = await env.db
      .insert(visits)
      .values({
        jobCardId: must(card).id,
        branchId,
        createdBy: users.meena,
        expiresAt: new Date("2027-01-01"),
        completedAt: row.answers ? NOW : null,
      })
      .returning();
    let responseId: string | null = null;
    if (row.answers) {
      const [r] = await env.db
        .insert(responses)
        .values({
          visitId: must(v).id,
          questionsVersion: 2,
          answers: row.answers,
          submissionId: crypto.randomUUID(),
          ...(row.submittedAt ? { submittedAt: new Date(row.submittedAt) } : {}),
        })
        .returning();
      responseId = must(r).id;
      if (row.alert) {
        await env.db.insert(alerts).values({
          responseId,
          branchId,
          reasons: [{ kind: "low_rating", code: "Q1" }],
          notes: [],
          status: row.alert,
        });
      }
    }
    ids.set(row.key, { responseId, cardId: must(card).id });
  }
}, 60_000);
afterAll(async () => {
  await env.client.close();
});

describe("S-31 previous-period comparison", () => {
  it("Meena sees every headline number, change and alert count from the SPEC", async () => {
    asMeena();
    const r = await report("suresh", P30);
    expect(r.advisor).toMatchObject({ name: "Suresh", branchName: "Velachery", active: true });
    expect(r.period).toMatchObject({ from: "2026-11-07", to: "2026-12-06" });
    expect(r.period.previous).toEqual({ from: "2026-10-08", to: "2026-11-06" });
    expect(r.core.score).toEqual({ value: 82, previous: 74, delta: 8 });
    expect(r.core.avgBehaviour).toEqual({ value: 4.3, previous: 4, delta: 0.3 });
    expect(r.core.onTimePercent).toEqual({ value: 80, previous: 75, delta: 5 });
    expect(r.core.avgSatisfaction).toEqual({ value: 4.1, previous: 4.2, delta: -0.1 });
    expect(r.volume.linksSent).toEqual({ value: 20, previous: 20, delta: 0 });
    expect(r.volume.responses).toEqual({ value: 15, previous: 12, delta: 3 });
    expect(r.volume.responseRate).toEqual({ value: 75, previous: 60, delta: 15 });
    expect(r.problems.lowRatings).toMatchObject({ value: 2, previous: 3, delta: -1 });
    expect(r.problems.callbacks).toMatchObject({ value: 2, previous: 1, delta: 1 });
    expect(r.problems.alertsRaised).toMatchObject({ value: 2, previous: 2, delta: 0 });
    expect(r.problems.alertsResolved.value).toBe(1);
  });

  it("the list shows the three flagged rows newest first with Resolved / No alert / Open", async () => {
    asMeena();
    const r = await report("suresh", P30);
    expect(r.flaggedTotal).toBe(3);
    expect(r.flagged.map((f) => [f.jobCardNo, f.alertStatus])).toEqual([
      ["JC-24-1042", "resolved"],
      ["JC-24-1063", null],
      ["JC-24-1071", "open"],
    ]);
    expect(r.flagged[0]).toMatchObject({ callback: true, callbackSlot: "Evening (3 PM–6 PM)" });
    expect(r.flagged[0]?.lowRatings).toEqual([{ code: "Q1", rating: 1 }]);
  });
});

describe("S-32 a period with no responses", () => {
  it("Karthik, Last 7 days: links 4 up 4, responses 0, rate 0 %, everything else null", async () => {
    asMeena();
    const r = await report("karthik", { preset: "7d" });
    expect(r.period).toMatchObject({ from: "2026-11-30", to: "2026-12-06" });
    expect(r.period.previous).toEqual({ from: "2026-11-23", to: "2026-11-29" });
    expect(r.volume.linksSent).toEqual({ value: 4, previous: 0, delta: 4 });
    expect(r.volume.responses.value).toBe(0);
    expect(r.volume.responseRate).toEqual({ value: 0, previous: null, delta: null });
    for (const m of [...Object.values(r.core), ...Object.values(r.problems)]) {
      expect(m).toEqual({ value: null, previous: null, delta: null });
    }
    expect(r.categoryScores.every((c) => c.score === null)).toBe(true);
    expect(r.flagged).toEqual([]);
    expect(r.trend.buckets.every((b) => b.responses === 0 && b.score === null)).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
  });

  it("an empty period for an advisor with data elsewhere has no rate and no score", async () => {
    asMeena();
    const r = await report("suresh", { from: "2026-01-01", to: "2026-01-31" });
    expect([r.volume.linksSent.value, r.volume.responses.value]).toEqual([0, 0]);
    expect(r.volume.responseRate.value).toBeNull();
    expect(r.core.score.value).toBeNull();
  });
});

describe("S-33 one response, no minimum", () => {
  it("Arun: report 78 / 4.0 / 0 %, Matrix cell 78 and 1 (green), Overview score still null", async () => {
    asMeena();
    const r = await report("arun", P30);
    expect(r.core.score.value).toBe(78);
    expect(r.core.avgBehaviour.value).toBe(4);
    expect(r.core.onTimePercent.value).toBe(0);
    expect(r.volume.responses.value).toBe(1);
    const m = await matrix({ months: 6, metric: "score" });
    const cell = m.rows.find((x) => x.name === "Arun")?.cells[
      m.months.findIndex((x) => x.month === "2026-11")
    ];
    expect(cell).toEqual({ value: 78, responses: 1 });
    expect(matrixBand("score", cell?.value ?? null)).toBe("good");
    const ov = await overviewOf({ from: r.period.from, to: r.period.to });
    expect(ov.advisors.find((a) => a.name === "Arun")?.score).toBeNull();
    expect(ov.advisors.find((a) => a.name === "Suresh")?.score).toBe(82);
  });
});

describe("S-34 scope", () => {
  it("Ravi (Tambaram) gets NOT_FOUND for Suresh, the same reply as an unknown id", async () => {
    asRavi();
    const other = await repo().getAdvisorReport(advisorId.suresh, P30);
    const unknown = await repo().getAdvisorReport(crypto.randomUUID(), P30);
    expect(other).toEqual({ ok: false, error: { code: "NOT_FOUND", message: "Not found" } });
    expect(unknown).toEqual(other);
  });

  it("no Velachery name or job card appears in any reply Ravi can get", async () => {
    asRavi();
    const replies = [
      await repo().getAdvisorReport(advisorId.anand, P30),
      await repo().getAdvisorMatrix({ months: 12, metric: "score" }),
      await repo().getAdvisorMatrix({ months: 12, metric: "score", branchId: vel }),
      await repo().getAnalytics({ from: "2026-11-07", to: "2026-12-06" }),
      await repo().getFilterOptions(),
    ];
    const text = JSON.stringify(replies);
    expect(text).toContain("Anand");
    expect(text).not.toMatch(/Suresh|Karthik|Vijay|Arun|Velachery|JC-24-10/);
    const m = await matrix({ months: 12, metric: "score", branchId: vel });
    expect(m.rows.map((x) => x.name)).toEqual(["Anand"]);
  });

  it("Priya (Velachery support) is FORBIDDEN from the report and the Matrix", async () => {
    asPriya();
    expect(await repo().getAdvisorReport(advisorId.suresh, P30)).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    expect(await repo().getAdvisorMatrix({ months: 12, metric: "score" })).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
  });

  it("the owner sees Suresh / Velachery and Anand / Tambaram, then only Tambaram when chosen", async () => {
    asOwner();
    const all = await matrix({ months: 12, metric: "responses" });
    const labels = all.rows.map((x) => `${x.name} ${x.branchName}`);
    expect(labels).toContain("Suresh Velachery");
    expect(labels).toContain("Anand Tambaram");
    const one = await matrix({ months: 12, metric: "responses", branchId: tam });
    expect(one.rows.map((x) => `${x.name} ${x.branchName}`)).toEqual(["Anand Tambaram"]);
    const r = await repo().getAdvisorReport(advisorId.suresh, P30);
    expect(r.ok && r.value.advisor.branchName).toBe("Velachery");
  });
});

describe("S-35 deactivated advisor", () => {
  it("Last 3 months: Inactive, links 9, responses 7, Score 64; Last 7 days empty", async () => {
    asOwner();
    const r = await report("vijay", { from: "2026-09-08", to: "2026-12-06" });
    expect(r.advisor.active).toBe(false);
    expect(r.volume.linksSent.value).toBe(9);
    expect(r.volume.responses.value).toBe(7);
    expect(r.core.score.value).toBe(64);
    const week = await report("vijay", { preset: "7d" });
    expect(week.core.score.value).toBeNull();
    expect(week.volume.responses.value).toBe(0);
    expect(week.volume.linksSent.value).toBe(0);
  });

  it("Matrix 12 months: Sep - Nov filled, Dec empty; the 6-month Matrix still shows him", async () => {
    asMeena();
    const m = await matrix({ months: 12, metric: "score" });
    const row = m.rows.find((x) => x.name === "Vijay");
    expect(row?.active).toBe(false);
    const at = (month: string) => row?.cells[m.months.findIndex((x) => x.month === month)]?.value;
    expect(at("2026-09")).not.toBeNull();
    expect(at("2026-10")).not.toBeNull();
    expect(at("2026-11")).not.toBeNull();
    expect(at("2026-12")).toBeNull();
    const six = await matrix({ months: 6, metric: "score" });
    expect(six.rows.some((x) => x.name === "Vijay")).toBe(true);
  });

  it("his row is hidden once no shown month has a link of his", async () => {
    asMeena();
    env.clock.at = new Date("2027-06-10T06:00:00.000Z");
    try {
      const six = await matrix({ months: 6, metric: "responses" });
      expect(six.rows.some((x) => x.name === "Vijay")).toBe(false);
      const twelve = await matrix({ months: 12, metric: "responses" });
      expect(twelve.rows.some((x) => x.name === "Vijay")).toBe(true);
    } finally {
      env.clock.at = NOW;
    }
  });
});

describe("S-36 Matrix colours and a month boundary", () => {
  it("Suresh Oct 74 / 12 amber and Nov 82 / 14 green; Karthik 50 / 4, 49 / 5, Dec empty", async () => {
    asMeena();
    const m = await matrix({ months: 6, metric: "score" });
    expect(m.months.map((x) => x.month)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    const cell = (name: string, month: string) =>
      m.rows.find((x) => x.name === name)?.cells[m.months.findIndex((x) => x.month === month)];
    expect(cell("Suresh", "2026-10")).toEqual({ value: 74, responses: 12 });
    expect(cell("Suresh", "2026-11")).toEqual({ value: 82, responses: 14 });
    expect(cell("Karthik", "2026-10")).toEqual({ value: 50, responses: 4 });
    expect(cell("Karthik", "2026-11")).toEqual({ value: 49, responses: 5 });
    expect(cell("Karthik", "2026-12")).toEqual({ value: null, responses: 0 });
    const band = (name: string, month: string) =>
      matrixBand("score", cell(name, month)?.value ?? null);
    expect([band("Suresh", "2026-10"), band("Suresh", "2026-11")]).toEqual(["fair", "good"]);
    expect([band("Karthik", "2026-10"), band("Karthik", "2026-11")]).toEqual(["fair", "poor"]);
    expect(band("Karthik", "2026-12")).toBe("none");
  });

  it("JC-24-1099 (serviced 28 Nov, answered 2 Dec) counts in November", async () => {
    asMeena();
    const m = await matrix({ months: 6, metric: "responses" });
    const row = m.rows.find((x) => x.name === "Suresh");
    expect(row?.cells[m.months.findIndex((x) => x.month === "2026-11")]?.value).toBe(14);
    expect(row?.cells[m.months.findIndex((x) => x.month === "2026-12")]?.value).toBe(1);
    expect(matrixBand("responses", 14)).toBe("none");
  });

  it("tapping Suresh's Nov cell: the report for Custom 1 - 30 Nov equals the cell", async () => {
    asMeena();
    const r = await report("suresh", { from: "2026-11-01", to: "2026-11-30" });
    expect([r.core.score.value, r.volume.responses.value]).toEqual([82, 14]);
  });
});

describe("S-37 deleted and erased responses", () => {
  it("deleting one response gives 14 and 70 %, restoring gives 15 and 75 %", async () => {
    asMeena();
    const gone = must(ids.get("SC4")?.responseId);
    const rate = (r: AdvisorReport) => [r.volume.responses.value, r.volume.responseRate.value];
    expect(rate(await report("suresh", P30))).toEqual([15, 75]);
    await env.db.update(responses).set({ deletedAt: NOW }).where(eq(responses.id, gone));
    try {
      expect(rate(await report("suresh", P30))).toEqual([14, 70]);
      expect((await report("suresh", P30)).volume.linksSent.value).toBe(20);
    } finally {
      await env.db.update(responses).set({ deletedAt: null }).where(eq(responses.id, gone));
    }
    expect(rate(await report("suresh", P30))).toEqual([15, 75]);
  });

  it("a deleted flagged response leaves the list and comes back on restore", async () => {
    asMeena();
    const gone = must(ids.get("SC1")?.responseId);
    await env.db.update(responses).set({ deletedAt: NOW }).where(eq(responses.id, gone));
    try {
      const r = await report("suresh", P30);
      expect(r.flagged.map((f) => f.jobCardNo)).toEqual(["JC-24-1042", "JC-24-1071"]);
    } finally {
      await env.db.update(responses).set({ deletedAt: null }).where(eq(responses.id, gone));
    }
    expect((await report("suresh", P30)).flaggedTotal).toBe(3);
  });

  it("an erased customer still counts and shows as an erased customer", async () => {
    asMeena();
    const card = must(ids.get("SC1")).cardId;
    await env.db
      .update(jobCards)
      .set({ customerName: null, phone: null, regNo: null, erasedAt: NOW })
      .where(eq(jobCards.id, card));
    try {
      const r = await report("suresh", P30);
      expect(r.volume.responses.value).toBe(15);
      expect(r.flagged.map((f) => f.customerName)).toEqual(["Ramesh Kumar", null, "Ramesh Kumar"]);
    } finally {
      await env.db
        .update(jobCards)
        .set({
          customerName: "Ramesh Kumar",
          phone: "+919840012345",
          regNo: "TN-SC1",
          erasedAt: null,
        })
        .where(eq(jobCards.id, card));
    }
  });
});

describe("S-38 print data", () => {
  it("the printable report has the numbers and job card numbers but no names or phones", async () => {
    asMeena();
    const r = await report("suresh", P30);
    const printable = toPrintable(r);
    const rows = numberRows(printable);
    expect(rows.find((x) => x.label === "Score /100")).toMatchObject({
      value: "82",
      previous: "74",
      change: "+8 ▲",
    });
    expect(rows.find((x) => x.label.startsWith("Avg overall"))).toMatchObject({
      value: "4.1",
      previous: "4.2",
      change: "−0.1 ▼",
    });
    expect(r.categoryScores).toHaveLength(5);
    expect(flaggedRows(printable.flagged).map((x) => x.jobCard)).toEqual([
      "JC-24-1042",
      "JC-24-1063",
      "JC-24-1071",
    ]);
    const text = JSON.stringify(printable);
    expect(text).not.toMatch(/Ramesh|919840012345|customerName/);
  });
});

describe("Regression against the Overview and the 30-day default (D-57)", () => {
  it("Suresh's report numbers equal the Overview's for the same dates", async () => {
    asMeena();
    const r = await report("suresh", P30);
    const ov = await overviewOf({
      from: r.period.from,
      to: r.period.to,
      advisorId: advisorId.suresh,
    });
    const row = ov.advisors.find((a) => a.advisorId === advisorId.suresh);
    expect(row).toBeDefined();
    expect(r.core.score.value).toBe(row?.score);
    expect(r.core.avgBehaviour.value).toBe(row?.avgBehaviour);
    expect(r.core.onTimePercent.value).toBe(row?.onTimePercent);
    expect(r.core.avgSatisfaction.value).toBe(row?.avgSatisfaction);
    expect(r.volume.responses.value).toBe(row?.responses);
    expect(r.volume.responseRate.value).toBe(ov.kpis.responseRate.value);
  });

  it("the Matrix's Nov cell equals the report for 1 - 30 Nov", async () => {
    asMeena();
    const m = await matrix({ months: 6, metric: "score" });
    const nov = m.rows.find((x) => x.name === "Suresh")?.cells[
      m.months.findIndex((x) => x.month === "2026-11")
    ];
    const r = await report("suresh", { from: "2026-11-01", to: "2026-11-30" });
    expect(nov).toEqual({ value: r.core.score.value, responses: r.volume.responses.value });
  });

  it("the Overview's default range is the report's Last 30 days", async () => {
    asMeena();
    const f = defaultFilters(env.clock.now());
    expect(f).toEqual({ from: "2026-11-07", to: "2026-12-06" });
    const r = await report("suresh", P30);
    expect({ from: r.period.from, to: r.period.to }).toEqual(f);
    const ov = await overviewOf({ ...f, advisorId: advisorId.suresh });
    expect(ov.advisors.find((a) => a.name === "Suresh")?.score).toBe(r.core.score.value);
  });
});
