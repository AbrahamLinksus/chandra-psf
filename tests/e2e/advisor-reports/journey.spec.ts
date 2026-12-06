/* eslint-disable max-lines-per-function -- each test plays one journey end to end */
import { expect, test, type Page } from "@playwright/test";
import { sharedAdminInBrowser } from "../admin-users/sharedAdmin";
import { actAs } from "../support-links/helpers";
import { bossFor, midMonth, seed, type Seed } from "../admin-advisor-reports/matrixSeed";

const SHOT = ".results/T-51";
const wide = (page: Page): boolean => (page.viewportSize()?.width ?? 0) >= 900;
const px = (page: Page): string => String(page.viewportSize()?.width);

async function openFromMenu(page: Page): Promise<void> {
  await page.goto("/admin");
  if (wide(page)) {
    await page.getByRole("link", { name: "Advisor reports" }).first().click();
  } else {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("link", { name: "Advisor reports" }).click();
  }
  await expect(page).toHaveURL(/\/admin\/reports\/advisors$/);
  await expect(page.getByRole("heading", { name: "Advisor reports" })).toBeVisible();
}

/** Brings the latest months into view, as a thumb swipe would, so the sticky name column is clear. */
async function scrollMatrixRight(page: Page): Promise<void> {
  await page.getByTestId("matrix-table").evaluate((el) => {
    let box: HTMLElement | null = el.parentElement;
    while (box && getComputedStyle(box).overflowX === "visible") box = box.parentElement;
    if (box) box.scrollLeft = box.scrollWidth;
  });
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
}

let s: Seed;
let bossCookies: Awaited<ReturnType<typeof bossFor>>;

test.describe.serial("T-51 advisor reports end to end", () => {
  test.beforeAll(async ({ playwright, baseURL }) => {
    test.setTimeout(180_000);
    const base = String(baseURL);
    s = await seed(playwright, base);
    bossCookies = await bossFor(playwright, base, s.admin, s.branchId);
  });

  test("admin: menu, Matrix, month cell, Last 3 months, print view, back", async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.setTimeout(150_000);
    await sharedAdminInBrowser(page, playwright, String(baseURL));
    const m1 = midMonth(1);
    await openFromMenu(page);
    await page.getByLabel("Branch").selectOption(s.branchId);
    const row = page.getByTestId("matrix-row").filter({ hasText: `Karthik${s.tag}` });
    await expect(row).toHaveCount(1);
    await page.screenshot({ path: `${SHOT}/matrix-${px(page)}.png`, fullPage: true });

    // tap Karthik's month cell: the report for exactly that month
    await scrollMatrixRight(page);
    // a long test name makes the sticky column wide at 360 px, so tap the right end of the cell
    const monthCell = row.locator(`a[href*="from=${m1.from}"]`);
    const box = await monthCell.boundingBox();
    await monthCell.click({ position: { x: (box?.width ?? 10) - 4, y: 20 } });
    await expect(page).toHaveURL(new RegExp(`${s.karthik}\\?from=${m1.from}&to=${m1.to}`));
    await expect(page.getByRole("heading", { name: `Karthik${s.tag}` })).toBeVisible();
    await expect(page.getByTestId("period-text")).toContainText("Compared with");
    await expect(page.getByTestId("trend-chart")).toHaveAttribute("data-granularity", "day");
    await page.screenshot({ path: `${SHOT}/report-${px(page)}.png`, fullPage: true });

    // Last 3 months: URL carries the period; the trend is by week
    await page.getByRole("button", { name: "Last 3 months" }).click();
    await expect(page).toHaveURL(/period=90d/);
    await expect(page.getByTestId("trend-chart")).toHaveAttribute("data-granularity", "week");
    await expect(page.getByRole("button", { name: "Last 3 months" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("flagged-row").first()).toBeVisible();

    // print view: navigation gone, print header and the flagged table, no customer names
    await page.emulateMedia({ media: "print" });
    const print = page.getByTestId("print-report-page");
    await expect(print).toBeVisible();
    await expect(print.getByRole("heading", { level: 1 })).toContainText(
      `Advisor report · Karthik${s.tag}`,
    );
    await expect(page.locator("[data-admin-shell] aside")).toBeHidden();
    await expect(page.getByRole("button", { name: "Last 3 months" })).toBeHidden();
    await expect(page.getByTestId("print-flagged")).toBeVisible();
    await expect(page.getByTestId("print-flagged")).toContainText("JC-24-");
    const printed = await print.innerText();
    expect(printed).not.toContain("Ramesh");
    expect(printed.replace(/\D/g, "")).not.toContain("9840012345");
    await page.screenshot({ path: `${SHOT}/print-${px(page)}.png`, fullPage: true });
    await page.emulateMedia({ media: "screen" });
    await expect(print).toBeHidden();

    // back: returns toward the Matrix without a dead end
    for (let i = 0; i < 3 && !/\/reports\/advisors(\?[^/]*)?$/.test(page.url()); i++) {
      await page.goBack();
    }
    await expect(page).toHaveURL(/\/admin\/reports\/advisors(\?[^/]*)?$/);
    await expect(page.getByTestId("matrix-table")).toBeVisible();
  });

  test("branch admin: own advisors only, own report opens, other branch is Not found", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.context().addCookies(bossCookies);
    await openFromMenu(page);
    await expect(page.getByRole("combobox", { name: "Branch" })).toHaveCount(0);
    const row = page.getByTestId("matrix-row").filter({ hasText: `Karthik${s.tag}` });
    await expect(row).toHaveCount(1);
    await row.locator(`a[href*="from="]`).first().click();
    await expect(page).toHaveURL(new RegExp(`/advisors/${s.karthik}\\?`));
    await expect(page.getByRole("heading", { name: `Karthik${s.tag}` })).toBeVisible();
    // an advisor id that is not in this branch behaves like an unknown one
    await page.goto(`/admin/reports/advisors/${crypto.randomUUID()}`);
    await expect(page.getByText("Advisor not found.")).toBeVisible();
  });

  test("support: Not allowed on the Matrix and on a report", async ({ page }) => {
    await actAs(page, s.staff);
    for (const url of ["/admin/reports/advisors", `/admin/reports/advisors/${s.suresh}`]) {
      await page.goto(url);
      await expect(page.getByText("You don't have access to this page")).toBeVisible();
    }
    await expect(page.getByText(`Suresh`)).toHaveCount(0);
  });

  test("keyboard only: period picker, Matrix cell links, category panel focus return", async ({
    page,
    playwright,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    await sharedAdminInBrowser(page, playwright, String(baseURL));
    const m1 = midMonth(1);

    // Matrix: a cell is a real link reachable by Tab and opened with Enter
    await page.goto(`/admin/reports/advisors?branchId=${s.branchId}`);
    const cell = page
      .getByTestId("matrix-row")
      .filter({ hasText: "Suresh" })
      .locator(`a[href*="from=${m1.from}"]`);
    await cell.focus();
    await expect(cell).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(cell).not.toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(cell).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${s.suresh}\\?from=${m1.from}&to=${m1.to}`));

    // period picker: preset buttons toggle with Enter and Space
    const three = page.getByRole("button", { name: "Last 3 months" });
    await three.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/period=90d/);
    await expect(three).toHaveAttribute("aria-pressed", "true");
    const thirty = page.getByRole("button", { name: "Last 30 days" });
    await thirty.focus();
    await page.keyboard.press("Space");
    await expect(thirty).toHaveAttribute("aria-pressed", "true");
    const custom = page.getByRole("button", { name: "Custom…" });
    await custom.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("From", { exact: true })).toBeVisible();
    await page.getByLabel("From", { exact: true }).focus();
    const apply = page.getByRole("button", { name: "Apply" });
    for (let i = 0; i < 12 && !(await apply.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
    }
    await expect(apply).toBeFocused();

    // category panel: Enter opens it with focus inside, Escape returns focus to the card
    const card = page.getByTestId("category-row").first().getByRole("button");
    await card.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(700);
    await expect(dialog.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(dialog.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(card).toBeFocused();
  });
});
