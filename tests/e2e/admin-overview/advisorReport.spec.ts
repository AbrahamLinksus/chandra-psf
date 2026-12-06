/* eslint-disable max-lines-per-function -- one scenario end to end */
import { expect, test, type PlaywrightWorkerArgs } from "@playwright/test";
import { createUser, rpcCall } from "../../support/e2e";
import { sharedAdminApi } from "../admin-users/sharedAdmin";
import { makeCard, newBranch, type Staff } from "../support-links/helpers";

type Playwright = PlaywrightWorkerArgs["playwright"];
const SHOT = ".results/T-47";
const TEMP = "Temp-Pass-4471";
const OWN = "My-Own-Pass-2026!";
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
  const email = `bos${Date.now().toString(36)}@ch.in`;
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

test.describe("T-47 advisor report", () => {
  test("report page: numbers, flagged rows, period switch, not found", async ({
    page,
    playwright,
    baseURL,
  }) => {
    const base = String(baseURL);
    const { branchId, staff } = await newBranch(playwright, base, {
      label: "Report",
      name: "Priya",
    });
    await answer(staff, HAPPY);
    await answer(staff, HAPPY);
    await answer(staff, LOW);
    await page.context().addCookies(await bossFor(playwright, base, branchId));
    await page.goto(`/admin/reports/advisors/${staff.advisorId}`);
    await expect(page.getByRole("heading", { name: "Suresh" })).toBeVisible();
    const tile = (l: string) => page.locator(`[data-testid="number-tile"][data-label="${l}"]`);
    await expect(tile("Responses")).toContainText("3");
    await expect(tile("Callbacks requested")).toContainText("1");
    await expect(page.getByTestId("flagged-row")).toHaveCount(1);
    await expect(page.getByTestId("flagged-row")).toContainText("Callback");
    await expect(page.getByTestId("trend-chart")).toHaveAttribute("data-buckets", "30");
    await expect(page.getByTestId("category-row")).toHaveCount(5);
    await page.screenshot({
      path: `${SHOT}/report-${String(page.viewportSize()?.width)}.png`,
      fullPage: true,
    });
    await page.getByTestId("category-row").first().getByRole("button").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Last 3 months" }).click();
    await expect(page).toHaveURL(/period=90d/);
    await expect(page.getByTestId("trend-chart")).toHaveAttribute("data-granularity", "week");
    await page.getByRole("button", { name: "Custom…" }).click();
    await page.getByLabel("To", { exact: true }).fill("2099-01-01");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("The end date can't be in the future")).toBeVisible();

    await page.goto(`/admin/reports/advisors/${crypto.randomUUID()}`);
    await expect(page.getByText("Advisor not found.")).toBeVisible();
  });
});
