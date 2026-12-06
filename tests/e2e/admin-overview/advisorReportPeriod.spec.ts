/* eslint-disable max-lines-per-function -- one scenario end to end */
import { expect, test, type Page, type PlaywrightWorkerArgs } from "@playwright/test";
import { createAdvisor, createBranch, createUser, rpcCall } from "../../support/e2e";
import { sharedAdminApi } from "../admin-users/sharedAdmin";
import { newBranch, type Staff } from "../support-links/helpers";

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
const OLDER = { ...HAPPY, Q4: 2, Q4a: { options: ["Not Attentive"] } };
const CALLBACK = { ...HAPPY, Q1: 3, Q10: "Yes", Q10a: "Morning (9 AM–12 PM)" };
const width = (page: Page): string => String(page.viewportSize()?.width);
const isoDaysAgo = (days: number): string =>
  new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

/** One answered job card whose service date is `daysAgo` days back. */
async function answerOn(staff: Staff, answers: Record<string, unknown>, daysAgo: number) {
  const no = `JC-24-${String(1000 + Math.floor(Math.random() * 8999))}`;
  const card = await rpcCall<{ id: string }>(staff.api, "jobCards", "createJobCard", [
    {
      requestId: crypto.randomUUID(),
      jobCardNo: no,
      customerName: "Ramesh Kumar",
      phone: "98400 12345",
      regNo: "tn09bx4521",
      model: "Activa",
      serviceType: "Paid service",
      serviceDate: isoDaysAgo(daysAgo),
      advisorId: staff.advisorId,
    },
  ]);
  const out = await rpcCall<{ url: string }>(staff.api, "visits", "createVisitLink", [
    { jobCardId: card.id },
  ]);
  const code = new URL(out.url).pathname.replace("/f/", "");
  await rpcCall(staff.api, "feedback", "submitResponse", [code, answers]);
}

async function bossFor(playwright: Playwright, base: string, branchId: string) {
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

test.describe("T-47 advisor report: period, picker, links, scope", () => {
  test("arrows, custom period, URL, picker, flagged links, panel focus, scope", async ({
    page,
    playwright,
    baseURL,
  }) => {
    const base = String(baseURL);
    const { branchId, staff } = await newBranch(playwright, base, { label: "Rep2", name: "Priya" });
    await answerOn(staff, OLDER, 40);
    await answerOn(staff, HAPPY, 1);
    await answerOn(staff, HAPPY, 1);
    await answerOn(staff, CALLBACK, 1);
    const admin = await sharedAdminApi(playwright, base);
    const vijay = await createAdvisor(admin, { branchId, name: "Vijay" });
    await rpcCall(admin, "advisors", "setAdvisorActive", [vijay.id, false]);
    await page.context().addCookies(await bossFor(playwright, base, branchId));

    // S-31 texts and colours: green behaviour, red satisfaction and callbacks, grey responses.
    await page.goto(`/admin/reports/advisors/${staff.advisorId}`);
    await expect(page.getByRole("heading", { name: "Suresh" })).toBeVisible();
    await expect(page.getByTestId("period-text")).toContainText("Compared with");
    const delta = (label: string) =>
      page.locator(`[data-testid="number-tile"][data-label="${label}"] [data-testid="delta"]`);
    await expect(delta("Avg advisor behaviour")).toHaveAttribute("data-tone", "good");
    await expect(delta("Avg advisor behaviour")).toContainText("Up 3.0");
    await expect(delta("Avg overall satisfaction")).toHaveAttribute("data-tone", "bad");
    await expect(delta("Avg overall satisfaction")).toContainText("Down 0.7");
    await expect(delta("Callbacks requested")).toHaveAttribute("data-tone", "bad");
    await expect(delta("Callbacks requested")).toContainText("Up 1");
    await expect(delta("Responses")).toHaveAttribute("data-tone", "neutral");
    await expect(delta("Responses")).toContainText("Up 2");
    const colour = (label: string) => delta(label).evaluate((el) => getComputedStyle(el).color);
    const [good, bad, grey] = [
      await colour("Avg advisor behaviour"),
      await colour("Avg overall satisfaction"),
      await colour("Responses"),
    ];
    expect(new Set([good, bad, grey]).size).toBe(3);
    expect(await colour("Callbacks requested")).toBe(bad);

    await expect(page.getByTestId("trend-chart")).toBeVisible();
    await page.screenshot({
      path: `${SHOT}/report-${width(page)}.png`,
      fullPage: true,
      ...(width(page) === "360" ? { clip: { x: 0, y: 0, width: 360, height: 1900 } } : {}),
    });

    // Flagged row opens the response.
    const row = page.getByTestId("flagged-row").first();
    const href = await row.getAttribute("href");
    expect(href).toMatch(/^\/admin\/responses\/[0-9a-f-]{36}$/);
    await row.click();
    await expect(page).toHaveURL(new RegExp(`${String(href)}$`));
    await page.goBack();

    // Category card -> side panel -> Escape returns focus to the card button.
    const card = page.getByTestId("category-row").first().getByRole("button");
    await expect(card).toBeVisible();
    await card.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(700); // let the sheet finish sliding in
    await page.screenshot({ path: `${SHOT}/report-panel-${width(page)}.png` });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(card).toBeFocused();

    // Custom period: a future end date makes no request; a valid range lands in the URL.
    await page.getByRole("button", { name: "Custom…" }).click();
    let reportCalls = 0;
    page.on("request", (r) => {
      if (r.url().includes("/api/rpc/analytics/getAdvisorReport")) reportCalls += 1;
    });
    await page.getByLabel("To", { exact: true }).fill("2099-01-01");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("The end date can't be in the future")).toBeVisible();
    expect(reportCalls).toBe(0);
    await page.getByLabel("From", { exact: true }).fill(isoDaysAgo(10));
    await page.getByLabel("To", { exact: true }).fill(isoDaysAgo(1));
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(/from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}/);

    // Preset in the URL; a copied link reopens the same report.
    await page.getByRole("button", { name: "Last 3 months" }).click();
    await expect(page).toHaveURL(/period=90d/);
    const copied = page.url();
    const second = await page.context().newPage();
    await second.goto(copied);
    await expect(second.getByRole("button", { name: "Last 3 months" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(second.getByTestId("trend-chart")).toHaveAttribute("data-granularity", "week");
    await second.close();

    // Advisor picker lists the inactive advisor under "Inactive" and keeps the period.
    const picker = page.getByRole("combobox", { name: "Advisor" });
    await expect(picker.locator('optgroup[label="Inactive"] option')).toContainText(["Vijay"]);
    await picker.selectOption({ label: "Vijay" });
    await expect(page).toHaveURL(new RegExp(`/advisors/${vijay.id}\\?.*period=90d`));
    await expect(page.getByRole("heading", { name: "Vijay" })).toBeVisible();

    // Unknown id and an advisor of another branch both read "Not found".
    await page.goto(`/admin/reports/advisors/${crypto.randomUUID()}`);
    await expect(page.getByText("Advisor not found.")).toBeVisible();
    const other = await createBranch(admin, {
      name: `Rep3 ${Date.now().toString(36)}`,
      city: "Chennai",
    });
    await page.context().clearCookies();
    await page.context().addCookies(await bossFor(playwright, base, other.id));
    await page.goto(`/admin/reports/advisors/${staff.advisorId}`);
    await expect(page.getByText("Advisor not found.")).toBeVisible();
    await expect(page.getByText("Suresh")).toHaveCount(0);
  });
});
