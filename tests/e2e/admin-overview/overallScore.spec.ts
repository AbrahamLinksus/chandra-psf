/* eslint-disable max-lines-per-function -- each test plays one scenario end to end */
import { expect, test, type Page, type PlaywrightWorkerArgs } from "@playwright/test";
import {
  createUser,
  E2E_ADMIN_NEW_PASSWORD,
  listBranches,
  rpcCall,
  type AppApi,
} from "../../support/e2e";
import { sharedAdminApi, sharedAdminInBrowser } from "../admin-users/sharedAdmin";
import { makeCard, newBranch, type Staff } from "../support-links/helpers";

type Playwright = PlaywrightWorkerArgs["playwright"];
const SHOT = ".results/T-53";
const TEMP = "Temp-Pass-4471";
const OWN = "My-Own-Pass-2026!";
const RANGE = { from: "2000-01-01", to: "2100-01-01" };
const NOTE = "Scored with the PSF mark sheet";

// S-39 response A (8.2 of 9) and B (2.2 of 9), with the follow-ups the form requires.
const A = {
  Q1: 5,
  Q2: "Yes",
  Q3: "No",
  Q4: 4,
  Q5: "Yes",
  Q6: "Yes",
  Q7: "Yes",
  Q8: 3,
  Q9: "Yes",
  Q9a: "Quality of Service",
  Q10: "No",
};
const B = {
  Q1: 2,
  Q1a: { options: ["Other"], text: "meh" },
  Q2: "Partially",
  Q2a: "Brake noise",
  Q3: "Yes",
  Q3a: { options: ["Brakes"] },
  Q4: 1,
  Q4a: { options: ["Other"] },
  Q5: "No",
  Q5a: "1 Day",
  Q6: "Yes",
  Q7: "No",
  Q8: 2,
  Q8a: { options: ["Other"] },
  Q9: "No",
  Q9a: "Staff Behaviour",
  Q10: "No",
};

const width = (page: Page): string => String(page.viewportSize()?.width);

async function submit(staff: Staff, answers: Record<string, unknown>): Promise<void> {
  const card = await makeCard(staff);
  const out = await rpcCall<{ url: string }>(staff.api, "visits", "createVisitLink", [
    { jobCardId: card.id },
  ]);
  const code = new URL(out.url).pathname.replace("/f/", "");
  await rpcCall(staff.api, "feedback", "submitResponse", [code, answers]);
}

async function onlyResponseId(admin: AppApi, branchId: string): Promise<string> {
  const rows = await rpcCall<{ id: string }[]>(admin, "responses", "listResponses", [
    { ...RANGE, branchId },
  ]);
  return rows[0]?.id ?? "";
}

async function branchAdminCookies(playwright: Playwright, base: string, branchId: string) {
  const admin = await sharedAdminApi(playwright, base);
  const email = `bos${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}@ch.in`;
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

const card = (page: Page) => page.getByTestId("overall-card");
const score = (page: Page) => page.getByTestId("overall-score");

async function shootCategories(page: Page, name: string): Promise<void> {
  const section = page.locator("section", {
    has: page.getByRole("heading", { name: "Category scores" }),
  });
  await section.screenshot({ path: `${SHOT}/${name}-${width(page)}.png` });
}

test.describe("T-53 Overall score card", () => {
  test("S-39 / S-40 / S-41 the card shows 58 /100, follows deletes and filters, is not clickable", async ({
    page,
    playwright,
    baseURL,
  }) => {
    const base = String(baseURL);
    const { branchId, advisorId, staff } = await newBranch(playwright, base, {
      label: "Overall",
      name: "Priya",
    });
    await submit(staff, B);
    const admin = await sharedAdminApi(playwright, base);
    const bId = await onlyResponseId(admin, branchId);
    await submit(staff, A);
    await page.context().addCookies(await branchAdminCookies(playwright, base, branchId));

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(score(page)).toHaveText("58 / 100");
    await expect(card(page)).toContainText("based on 2 responses");
    await expect(card(page)).toContainText(NOTE);
    // six tiles in the grid: five categories plus Overall; the categories keep their numbers
    await expect(page.getByTestId("category-row")).toHaveCount(5);
    await expect(page.getByTestId("category-score").nth(3)).toContainText("44 / 100");
    await shootCategories(page, "overview");
    await page.screenshot({ path: `${SHOT}/full-${width(page)}.png`, fullPage: true });

    // not clickable: no button, no side panel
    await expect(card(page).getByRole("button")).toHaveCount(0);
    await card(page).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByTestId("category-row").first().getByRole("button").click();
    await expect(page.getByRole("dialog").getByText("Overall score")).toHaveCount(0);
    await page.keyboard.press("Escape");

    // the date filter follows the card: nothing in January 2020, nothing shown, no 0 /100 or NaN
    await page.goto("/admin?from=2020-01-01&to=2020-01-31");
    await expect(page.getByText("No responses for these filters")).toBeVisible();
    await expect(page.getByText(/NaN|Infinity|0 \/ 100/)).toHaveCount(0);

    // S-39: with only A the card reads 91 / 100 · based on 1 response (B deleted)
    await rpcCall(admin, "responses", "deleteResponse", [
      bId,
      { password: E2E_ADMIN_NEW_PASSWORD },
    ]);
    await page.goto("/admin");
    await expect(score(page)).toHaveText("91 / 100");
    await expect(card(page)).toContainText("based on 1 response ");
    await expect(card(page)).not.toContainText("1 responses");

    // the advisor report page has no Overall card
    await page.goto(`/admin/reports/advisors/${advisorId}`);
    await expect(page.getByRole("heading", { name: "Suresh" })).toBeVisible();
    await expect(page.getByTestId("category-row")).toHaveCount(5);
    await expect(page.getByTestId("overall-card")).toHaveCount(0);
    await expect(page.getByText(NOTE)).toHaveCount(0);
  });

  test("the main admin's branch filter changes the card (A only 91, B only 24)", async ({
    page,
    playwright,
    baseURL,
  }) => {
    const base = String(baseURL);
    const x = await newBranch(playwright, base, { label: "OverallX", name: "Arun" });
    const y = await newBranch(playwright, base, { label: "OverallY", name: "Divya" });
    await submit(x.staff, A);
    await submit(y.staff, B);
    await sharedAdminInBrowser(page, playwright, base);
    const admin = await sharedAdminApi(playwright, base);
    const names = new Map((await listBranches(admin)).map((b) => [b.id, b.name]));
    const pick = async (id: string): Promise<void> => {
      await page.getByRole("combobox", { name: "Branch" }).click();
      await page.getByRole("option", { name: names.get(id) ?? "", exact: true }).click();
    };
    await page.goto("/admin");
    await expect(card(page)).toBeVisible();
    await pick(x.branchId);
    await expect(score(page)).toHaveText("91 / 100");
    await expect(card(page)).toContainText("based on 1 response ");
    await pick(y.branchId);
    await expect(score(page)).toHaveText("24 / 100");
    await expect(card(page)).toContainText("based on 1 response ");
    await page.getByRole("combobox", { name: "Branch" }).click();
    await page.getByRole("option", { name: "All branches" }).click();
    await expect(card(page)).toContainText(NOTE);
  });
});
