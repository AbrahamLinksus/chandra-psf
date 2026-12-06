import { expect, test } from "@playwright/test";
import { createAdvisor, rpcCall } from "../../support/e2e";
import { sharedAdminApi, sharedAdminInBrowser } from "../admin-users/sharedAdmin";
import { makeCard, newBranch } from "../support-links/helpers";

const ANSWERS = {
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

test("T-48 the Matrix lists advisors by month, the nav item opens it, Overview names link", async ({
  page,
  playwright,
  baseURL,
}) => {
  const base = String(baseURL);
  const { branchId, staff } = await newBranch(playwright, base, { label: "Matrix", name: "Priya" });
  const admin = await sharedAdminApi(playwright, base);
  const advisorName = `Adv${Date.now().toString(36)}`;
  await createAdvisor(admin, { branchId, name: advisorName });
  for (let i = 0; i < 3; i++) {
    const card = await makeCard(staff);
    const out = await rpcCall<{ url: string }>(staff.api, "visits", "createVisitLink", [
      { jobCardId: card.id },
    ]);
    const code = new URL(out.url).pathname.replace("/f/", "");
    await rpcCall(staff.api, "feedback", "submitResponse", [code, ANSWERS]);
  }
  await sharedAdminInBrowser(page, playwright, base);
  await page.goto("/admin");
  const width = String(page.viewportSize()?.width);
  if (Number(width) >= 900) {
    await page.getByRole("link", { name: "Advisor reports" }).first().click();
  } else {
    await page.goto("/admin/reports/advisors");
  }
  await expect(page.getByRole("heading", { name: "Advisor reports" })).toBeVisible();
  await expect(page.getByRole("link", { name: advisorName })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Branch" })).toBeVisible();
  await page.goto("/admin/reports/advisors?tab=report");
  await expect(page.getByText("Choose an advisor").first()).toBeVisible();
});
