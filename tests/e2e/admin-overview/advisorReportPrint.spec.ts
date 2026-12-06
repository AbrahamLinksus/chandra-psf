/* eslint-disable max-lines-per-function -- one scenario end to end */
import { expect, test, type PlaywrightWorkerArgs } from "@playwright/test";
import { createUser, rpcCall } from "../../support/e2e";
import { sharedAdminApi } from "../admin-users/sharedAdmin";
import { makeCard, newBranch, type Staff } from "../support-links/helpers";

type Playwright = PlaywrightWorkerArgs["playwright"];
const SHOT = ".results/T-49";
const TEMP = "Temp-Pass-4471";
const OWN = "My-Own-Pass-2026!";
const CUSTOMER = "Ramesh Kumar"; // the seeded name in makeCard
const PHONE_DIGITS = "9840012345"; // the seeded phone in makeCard
const HAPPY = {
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
const LOW = {
  ...HAPPY,
  Q4: 2,
  Q4a: { options: ["Not Attentive"] },
  Q10: "Yes",
  Q10a: "Morning (9 AM–12 PM)",
};

async function answer(staff: Staff, answers: Record<string, unknown>): Promise<void> {
  const card = await makeCard(staff);
  const out = await rpcCall<{ url: string }>(staff.api, "visits", "createVisitLink", [
    { jobCardId: card.id },
  ]);
  const code = new URL(out.url).pathname.replace("/f/", "");
  await rpcCall(staff.api, "feedback", "submitResponse", [code, answers]);
}

async function bossFor(playwright: Playwright, base: string, branchId: string) {
  const admin = await sharedAdminApi(playwright, base);
  const email = `prt${Date.now().toString(36)}@ch.in`;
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

test.describe("T-49 advisor report print", () => {
  test("print media hides chrome, shows the report, leaks no customer data", async ({
    page,
    playwright,
    baseURL,
  }) => {
    const base = String(baseURL);
    const { branchId, staff } = await newBranch(playwright, base, {
      label: "Print",
      name: "Priya",
    });
    await answer(staff, HAPPY);
    await answer(staff, HAPPY);
    await answer(staff, LOW);
    await page.context().addCookies(await bossFor(playwright, base, branchId));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/admin/reports/advisors/${staff.advisorId}`);
    await expect(page.getByRole("heading", { name: "Suresh" })).toBeVisible();
    await expect(page.getByTestId("flagged-row")).toHaveCount(1);

    // Screen view: chrome visible, print block hidden.
    await page.emulateMedia({ media: "screen" });
    const shell = page.locator("[data-admin-shell]");
    await expect(shell.locator("aside")).toBeVisible();
    await expect(page.getByTestId("print-report-page")).toBeHidden();
    await expect(page.getByTestId("flagged-row")).toBeVisible();
    await expect(page.getByRole("button", { name: "Last 3 months" })).toBeVisible();
    const screenText = await page.locator("body").innerText();

    // Print media.
    await page.emulateMedia({ media: "print" });
    await expect(page.getByTestId("print-report-page")).toBeVisible();
    await expect(shell.locator("aside")).toBeHidden();
    for (const nav of await shell.locator("nav").all()) await expect(nav).toBeHidden();
    await expect(page.getByRole("button", { name: "Last 3 months" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
    await expect(page.getByTestId("flagged-row")).toBeHidden();
    await expect(page.locator("[data-sonner-toaster]")).toBeHidden();
    for (const b of await page.locator("main button:visible").all()) {
      throw new Error(`visible button in print: ${await b.innerText()}`);
    }

    const print = page.getByTestId("print-report-page");
    await expect(print.getByRole("heading", { level: 1 })).toContainText("Advisor report · Suresh");
    await expect(print).toContainText("compared with");
    await expect(print).toContainText(/Printed .* IST by Meena/);
    await expect(page.getByTestId("print-numbers")).toContainText("Score /100");
    await expect(page.getByTestId("print-numbers")).toContainText(/[▲▼]/);
    await expect(page.getByTestId("print-categories").locator("tbody tr")).toHaveCount(5);
    await expect(page.getByTestId("print-category-questions").first()).toBeVisible();
    await expect(page.getByTestId("print-flagged")).toBeVisible();
    await expect(page.getByTestId("print-flagged")).toContainText("JC-24-");
    await expect(page).toHaveTitle(/^Advisor report – Suresh – /);

    const printed = await print.innerText();
    expect(printed).not.toContain(CUSTOMER);
    expect(printed).not.toContain("Ramesh");
    expect(printed.replace(/\D/g, "")).not.toContain(PHONE_DIGITS);
    const all = await page.locator("body").evaluate((b) => b.innerHTML);
    expect(all).not.toContain(PHONE_DIGITS);

    await page.screenshot({ path: `${SHOT}/print-1.png`, fullPage: true });
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true });
    expect(pdf.length).toBeGreaterThan(5000);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const { writeFileSync } = await import("node:fs");
    writeFileSync(`${SHOT}/sample.pdf`, pdf);
    const sizes = /\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/.exec(pdf.toString("latin1"));
    if (sizes) {
      expect(Number(sizes[1])).toBeCloseTo(595, -1);
      expect(Number(sizes[2])).toBeCloseTo(842, -1);
    }

    // Back to screen: unchanged.
    await page.emulateMedia({ media: "screen" });
    await expect(page.getByTestId("print-report-page")).toBeHidden();
    // A trailing live counter changes between reads; compare without it.
    const again = await page.locator("body").innerText();
    const strip = (t: string) => t.replace(/\n\d+\s*$/, "");
    expect(strip(again)).toBe(strip(screenText));
  });
});
