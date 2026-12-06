import { createAdvisor, createUser, listBranches, rpcCall, type AppApi } from "../../support/e2e";
import { sharedAdminApi } from "../admin-users/sharedAdmin";
import { newBranch, type Staff } from "../support-links/helpers";

export const SHOT = ".results/T-48";
const TEMP = "Temp-Pass-4471";
const OWN = "My-Own-Pass-2026!";
const DAY = 86_400_000;

export const GOOD = {
  Q1: 5,
  Q2: "Yes",
  Q3: "No",
  Q4: 5,
  Q5: "Yes",
  Q6: "Yes",
  Q7: "Yes",
  Q8: 5,
  Q9: "Yes",
  Q9a: "Quality of Service",
  Q10: "No",
};
export const AMBER = {
  ...GOOD,
  Q1: 3,
  Q2: "Partially",
  Q2a: "One noise left",
  Q4: 3,
  Q5: "No",
  Q5a: "1 Day",
};
export const POOR = {
  ...GOOD,
  Q1: 1,
  Q1a: { options: ["Other"] },
  Q2: "No",
  Q2a: "Still noisy",
  Q4: 1,
  Q4a: { options: ["Other"] },
  Q5: "No",
  Q5a: "1 Day",
  Q6: "No",
  Q6a: { options: ["Other"] },
  Q7: "No",
  Q9: "No",
};

/** Today's date in IST, like the app. */
export const today = () => new Date(Date.now() + 19_800_000).toISOString().slice(0, 10);
export const shift = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
/** The 15th of the month `back` months before today's. */
export function midMonth(back: number): { date: string; month: string; from: string; to: string } {
  const [y, m] = today().split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 - back, 15));
  const month = d.toISOString().slice(0, 7);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return { date: `${month}-15`, month, from: `${month}-01`, to: `${month}-${String(last)}` };
}

export async function respond(
  staff: Staff,
  advisorId: string,
  serviceDate: string,
  answers: Record<string, unknown>,
): Promise<void> {
  const card = await rpcCall<{ id: string }>(staff.api, "jobCards", "createJobCard", [
    {
      requestId: crypto.randomUUID(),
      jobCardNo: `JC-24-${String(1000 + Math.floor(Math.random() * 8999))}`,
      customerName: "Ramesh Kumar",
      phone: "98400 12345",
      regNo: "tn09bx4521",
      model: "Activa",
      serviceType: "Paid service",
      serviceDate,
      advisorId,
    },
  ]);
  const out = await rpcCall<{ url: string }>(staff.api, "visits", "createVisitLink", [
    { jobCardId: card.id },
  ]);
  const code = new URL(out.url).pathname.replace("/f/", "");
  await rpcCall(staff.api, "feedback", "submitResponse", [code, answers]);
}

export interface Seed {
  admin: AppApi;
  staff: Staff;
  branchId: string;
  branchName: string;
  suresh: string;
  karthik: string;
  meera: string;
  vijay: string;
  tag: string;
}

export async function seed(
  playwright: Parameters<typeof newBranch>[0],
  base: string,
): Promise<Seed> {
  const {
    branchId,
    advisorId: suresh,
    staff,
  } = await newBranch(playwright, base, {
    label: "Mx",
    name: "Priya",
  });
  const admin = await sharedAdminApi(playwright, base);
  const tag = Date.now().toString(36);
  const mk = (name: string) => createAdvisor(admin, { branchId, name: `${name}${tag}` });
  const karthik = (await mk("Karthik")).id;
  const meera = (await mk("Meera")).id;
  const vijay = (await mk("Vijay")).id;
  const gone = (await mk("Gone")).id;
  const m1 = midMonth(1);
  const m0 = today();
  // Suresh: green last month, amber this month; Karthik: red last month, nothing this month ("-")
  for (let i = 0; i < 2; i++) await respond(staff, suresh, m1.date, GOOD);
  for (let i = 0; i < 2; i++) await respond(staff, suresh, m0, AMBER);
  for (let i = 0; i < 2; i++) await respond(staff, karthik, m1.date, POOR);
  // Meera: one response exactly 29 days ago (inside Last 30 days) and one 30 days ago (outside)
  await respond(staff, meera, shift(m0, -29), GOOD);
  await respond(staff, meera, shift(m0, -30), GOOD);
  // Vijay: a response last month, then deactivated (kept, "Inactive"); Gone: no link at all (dropped)
  await respond(staff, vijay, m1.date, GOOD);
  await rpcCall(admin, "advisors", "setAdvisorActive", [vijay, false]);
  await rpcCall(admin, "advisors", "setAdvisorActive", [gone, false]);
  const branchName = (await listBranches(admin)).find((b) => b.id === branchId)?.name ?? "";
  return { admin, staff, branchId, branchName, suresh, karthik, meera, vijay, tag };
}

export async function bossFor(
  playwright: Parameters<typeof newBranch>[0],
  base: string,
  admin: AppApi,
  branchId: string,
) {
  const email = `mxb${Date.now().toString(36)}@ch.in`;
  await createUser(admin, {
    name: "Meena",
    email,
    tempPassword: TEMP,
    role: "branch_admin",
    branchId,
  });
  const request = await playwright.request.newContext({ baseURL: base });
  const api = { request, origin: new URL(base).origin };
  await rpcCall(api, "auth", "signIn", [email, TEMP]);
  await rpcCall(api, "auth", "setOwnPassword", [OWN]);
  return (await request.storageState()).cookies;
}
