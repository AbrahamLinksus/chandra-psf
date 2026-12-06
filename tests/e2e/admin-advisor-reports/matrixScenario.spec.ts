/* eslint-disable max-lines-per-function -- each test plays one scenario end to end */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { createAdvisor } from "../../support/e2e";
import { sharedAdminInBrowser } from "../admin-users/sharedAdmin";
import { actAs, newBranch } from "../support-links/helpers";
import { GOOD, SHOT, bossFor, midMonth, respond, seed, shift, today } from "./matrixSeed";

const rowOf = (page: Page, name: string): Locator =>
  page.getByTestId("matrix-row").filter({ hasText: name });

test.describe("T-48 Matrix scenarios", () => {
  test("main admin: bands, dash, metric, months, branch, inactive, cell link, sticky", async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.setTimeout(150_000);
    const base = String(baseURL);
    const s = await seed(playwright, base);
    await sharedAdminInBrowser(page, playwright, base);
    const width = page.viewportSize()?.width ?? 0;
    const m0 = today().slice(0, 7);
    const m1 = midMonth(1);
    await page.goto(`/admin/reports/advisors?branchId=${s.branchId}`);
    await expect(page.getByRole("heading", { name: "Advisor reports" })).toBeVisible();
    const suresh = rowOf(page, "Suresh");
    const karthik = rowOf(page, `Karthik${s.tag}`);
    await expect(suresh).toHaveCount(1);

    // default sort: Whole period high to low, "-" last (Meera has one response in window; Vijay none)
    const names = (await page.getByTestId("matrix-row").allInnerTexts()).map(
      (t) => t.split("\n")[0],
    );
    const at = (n: string) => names.findIndex((t) => t?.startsWith(n));
    expect(at("Suresh")).toBeGreaterThanOrEqual(0);
    expect(at("Suresh")).toBeLessThan(at(`Karthik${s.tag}`));

    // 12 months: 12 + advisor + whole columns; two empty-first columns exist
    await expect(page.getByTestId("matrix-table").locator("thead th")).toHaveCount(14);

    // bands: green, amber, red; dash is plain and explained
    await expect(suresh.getByRole("link", { name: /^100 · 2$/ }).first()).toHaveClass(/bg-success/);
    const amberCell = suresh.locator(`a[href*="from=${m0}-01"]`);
    await expect(amberCell).toHaveClass(/bg-warning/);
    await expect(karthik.locator(`a[href*="from=${m1.from}"]`)).toHaveClass(/bg-danger/);
    await expect(amberCell).toHaveText("58 · 2");
    const dash = karthik.getByTitle("No responses in this month").last();
    await expect(dash).toHaveText("—");
    await expect(dash).not.toHaveClass(/bg-/);
    await expect(page.getByLabel("Colour key")).toContainText("no responses in that month");
    await expect(page.getByText(/the advisor report shows 0/i)).toBeVisible();

    // inactive: Vijay (a link last month) is kept with a badge, Gone (no link) is dropped
    await expect(rowOf(page, `Vijay${s.tag}`)).toContainText("Inactive");
    await expect(rowOf(page, `Gone${s.tag}`)).toHaveCount(0);

    if (width < 500) {
      // show the latest months and drop the fixed bottom bar so the shot is clean
      await page.getByTestId("matrix-table").evaluate((el) => {
        let box: HTMLElement | null = el.parentElement;
        while (box && getComputedStyle(box).overflowX === "visible") box = box.parentElement;
        if (box) box.scrollLeft = box.scrollWidth;
      });
      await page.evaluate(() => {
        for (const el of document.querySelectorAll<HTMLElement>('[class*="fixed"]'))
          el.style.display = "none";
      });
    }
    await page.screenshot({
      path: `${SHOT}/matrix-${String(width)}.png`,
      clip: { x: 0, y: 0, width, height: Math.min(await pageHeight(page), 3000) },
      fullPage: true,
    });

    // months 6 / 24
    await page.getByLabel("Months").selectOption("6");
    await expect(page).toHaveURL(/months=6/);
    await expect(page.getByTestId("matrix-table").locator("thead th")).toHaveCount(8);
    await expect(rowOf(page, `Vijay${s.tag}`)).toHaveCount(1);
    await page.getByLabel("Months").selectOption("24");
    await expect(page.getByTestId("matrix-table").locator("thead th")).toHaveCount(26);
    await expect(rowOf(page, `Vijay${s.tag}`)).toHaveCount(1);
    await page.getByLabel("Months").selectOption("12");

    // metric switch: counts are plain numbers, never coloured
    await page.getByLabel("Metric").selectOption("responses");
    await expect(page).toHaveURL(/metric=responses/);
    const count = suresh.locator(`a[href*="from=${m1.from}"]`);
    await expect(count).toHaveText("2");
    await expect(count).not.toHaveClass(/bg-/);

    // Branch filter: All branches shows the branch name, one branch hides it
    await expect(page.getByLabel("Branch")).toBeVisible();
    await page.getByLabel("Branch").selectOption("");
    await expect(rowOf(page, `Karthik${s.tag}`)).toContainText(s.branchName);
    await page.getByLabel("Branch").selectOption(s.branchId);
    await expect(rowOf(page, `Karthik${s.tag}`)).not.toContainText(s.branchName);

    // cell link opens the report for exactly that month
    await page.getByLabel("Metric").selectOption("score");
    await suresh.locator(`a[href*="from=${m1.from}"]`).click();
    await expect(page).toHaveURL(
      new RegExp(`/admin/reports/advisors/${s.suresh}\\?from=${m1.from}&to=${m1.to}`),
    );
    await expect(page.getByTestId("period-text")).toContainText("Compared with");
    await expect(
      page.getByTestId("number-tile").filter({ hasText: "Responses" }).first(),
    ).toContainText("2");
  });

  test("sticky advisor column and sideways scroll", async ({ page, playwright, baseURL }) => {
    test.setTimeout(150_000);
    const base = String(baseURL);
    const s = await seed(playwright, base);
    await sharedAdminInBrowser(page, playwright, base);
    await page.goto(`/admin/reports/advisors?branchId=${s.branchId}`);
    const table = page.getByTestId("matrix-table");
    await expect(table).toBeVisible();
    const probe = () =>
      table.evaluate((el) => {
        let box: HTMLElement | null = el.parentElement;
        while (box && getComputedStyle(box).overflowX === "visible") box = box.parentElement;
        const name = el.querySelector("tbody td") as HTMLElement;
        const last = el.querySelector("tbody tr td:last-child") as HTMLElement;
        return {
          scrollable: !!box && box.scrollWidth > box.clientWidth,
          boxLeft: box?.getBoundingClientRect().left ?? 0,
          nameLeft: name.getBoundingClientRect().left,
          lastLeft: last.getBoundingClientRect().left,
          scroll: (n: number) => (box ? (box.scrollLeft = n) : 0),
        };
      });
    const before = await probe();
    const width = page.viewportSize()?.width ?? 0;
    if (width < 500) expect(before.scrollable).toBe(true);
    if (!before.scrollable) return;
    await table.evaluate((el) => {
      let box: HTMLElement | null = el.parentElement;
      while (box && getComputedStyle(box).overflowX === "visible") box = box.parentElement;
      if (box) box.scrollLeft = 400;
    });
    const after = await probe();
    expect(Math.abs(after.nameLeft - before.nameLeft)).toBeLessThan(2);
    expect(after.lastLeft).toBeLessThan(before.lastLeft - 100);
  });

  test("branch admin: no Branch filter, own advisors only, branch never widens", async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.setTimeout(150_000);
    const base = String(baseURL);
    const s = await seed(playwright, base);
    const other = await newBranch(playwright, base, { label: "Other", name: "Ravi" });
    const zorro = `Zorro${s.tag}`;
    await createAdvisor(s.admin, { branchId: other.branchId, name: zorro });
    await respond(other.staff, other.advisorId, today(), GOOD);
    await page.context().addCookies(await bossFor(playwright, base, s.admin, s.branchId));
    for (const qs of ["", `?branchId=${other.branchId}`]) {
      await page.goto(`/admin/reports/advisors${qs}`);
      await expect(rowOf(page, `Karthik${s.tag}`)).toHaveCount(1);
      await expect(page.getByRole("combobox", { name: "Branch" })).toHaveCount(0);
      await expect(page.getByText(zorro)).toHaveCount(0);
      const text = await page.getByTestId("matrix-table").innerText();
      expect(text).not.toContain(zorro);
      expect(text).not.toContain(other.advisorId);
    }
    // an advisor of the other branch is not found for this branch admin
    await page.goto(`/admin/reports/advisors/${other.advisorId}`);
    await expect(page.getByText("Not found").first()).toBeVisible();
  });

  test("nav entry: admin sees it after Overview, support is refused", async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const base = String(baseURL);
    const { staff } = await newBranch(playwright, base, { label: "Nv", name: "Priya" });
    await sharedAdminInBrowser(page, playwright, base);
    await page.goto("/admin");
    const width = page.viewportSize()?.width ?? 0;
    if (width >= 900) {
      await expect(page.getByRole("link", { name: "Advisor reports" }).first()).toBeVisible();
      const labels = await page.locator("aside a, nav a").allInnerTexts();
      const clean = labels.map((t) => t.trim()).filter((t) => t !== "");
      const at = clean.indexOf("Overview");
      expect(at).toBeGreaterThanOrEqual(0);
      expect(clean[at + 1]).toBe("Advisor reports");
      await page.getByRole("link", { name: "Advisor reports" }).first().click();
    } else {
      await expect(page.getByRole("link", { name: "Advisor reports" })).toHaveCount(0);
      await page.getByRole("button", { name: "More" }).click();
      await page.getByRole("link", { name: "Advisor reports" }).click();
    }
    await expect(page).toHaveURL(/\/admin\/reports\/advisors$/);
    await expect(page.getByRole("link", { name: "Matrix" }).first()).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.goto("/admin/reports/advisors?tab=report");
    await expect(page.getByText("Choose an advisor").first()).toBeVisible();
    await actAs(page, staff);
    await page.goto("/admin/reports/advisors");
    await expect(page.getByText("You don't have access to this page")).toBeVisible();
    await expect(page.getByRole("link", { name: "Advisor reports" })).toHaveCount(0);
  });

  test("Overview: name links carry its dates; default 30 days equals the report's", async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.setTimeout(150_000);
    const base = String(baseURL);
    const s = await seed(playwright, base);
    await sharedAdminInBrowser(page, playwright, base);
    const m1 = midMonth(1);

    // default dates: to = today, from = today - 29
    const to = today();
    const from = shift(to, -29);
    await page.goto(`/admin?advisorId=${s.meera}`);
    await expect(page.locator("#filter-from")).toHaveValue(from);
    await expect(page.locator("#filter-to")).toHaveValue(to);
    const overviewResponses = page.locator('[data-testid="kpi-tile"][data-label="Responses"]');
    await expect(overviewResponses).toContainText("1");
    // Meera has 1 response in the window: under the 3-response minimum the score stays a dash
    await expect(page.getByTestId("advisor-score").first()).toHaveText("—");

    // the report's default (Last 30 days) shows the same range and the same count
    await page.goto(`/admin/reports/advisors/${s.meera}`);
    const text = (await page.getByTestId("period-text").innerText()).split("·")[0] ?? "";
    expect(text).toContain(String(Number(to.slice(8))));
    expect(text).toContain(String(Number(from.slice(8))));
    await expect(
      page.getByTestId("number-tile").filter({ hasText: "Responses" }).first(),
    ).toContainText("1");

    // a name link from the Overview opens the report with the Overview's dates
    await page.goto(`/admin?advisorId=${s.suresh}&from=${m1.from}&to=${m1.to}`);
    const link = page.locator(`a[href^="/admin/reports/advisors/${s.suresh}"]:visible`).first();
    await expect(link).toHaveAttribute(
      "href",
      `/admin/reports/advisors/${s.suresh}?from=${m1.from}&to=${m1.to}`,
    );
    await link.click();
    await expect(page).toHaveURL(new RegExp(`from=${m1.from}&to=${m1.to}`));
    await expect(page.getByTestId("period-text")).toContainText("Compared with");
  });
});

async function pageHeight(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollHeight);
}
