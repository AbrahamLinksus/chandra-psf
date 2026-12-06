import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ok, type DataAccess } from "@/data/access";
import { DataAccessProvider } from "@/data/access/provider";
import type { AdvisorMatrix, MatrixCell, MatrixRow } from "@/domain/reportTypes";
import { AdvisorReportsScreen } from "@/features/admin-advisor-reports/matrix/AdvisorReportsScreen";
import { sortMatrix, DEFAULT_SORT } from "@/features/admin-advisor-reports/matrix/matrixSort";

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  usePathname: () => "/admin/reports/advisors",
  useSearchParams: () => new URLSearchParams(nav.search),
}));

beforeEach(() => {
  nav.search = "";
});
afterEach(cleanup);

const linkText = (r: HTMLElement, text: string): HTMLElement => {
  const hit = within(r)
    .getAllByRole("link")
    .find((l) => l.textContent === text);
  if (!hit) throw new Error(`no link ${text}`);
  return hit;
};
const cell = (value: number | null, responses: number): MatrixCell => ({ value, responses });
const NONE = cell(null, 0);
const months = ["2026-10", "2026-11", "2026-12"].map((month, i) => ({
  month,
  from: `${month}-01`,
  to: i === 0 ? "2026-10-31" : i === 1 ? "2026-11-30" : "2026-12-06",
  partial: i === 2,
}));
const row = (id: string, name: string, cells: MatrixCell[], whole: MatrixCell): MatrixRow => ({
  advisorId: id,
  name,
  branchName: "Velachery",
  active: true,
  cells,
  whole,
});
const MATRIX: AdvisorMatrix = {
  metric: "score",
  months,
  rows: [
    row("k", "Karthik", [cell(50, 4), cell(49, 5), NONE], cell(49, 14)),
    row("s", "Suresh", [cell(74, 12), cell(82, 14), cell(85, 1)], cell(78, 57)),
    row("n", "Nobody", [NONE, NONE, NONE], NONE),
  ],
};

function mount(matrix: AdvisorMatrix, branches?: { id: string; name: string }[]) {
  const da = {
    analytics: {
      getAdvisorMatrix: () => Promise.resolve(ok(matrix)),
      getFilterOptions: () =>
        Promise.resolve(ok({ models: [], advisors: [], vehicleTypes: [], branches })),
    },
    advisors: { listAdvisors: () => Promise.resolve(ok([])) },
  } as unknown as DataAccess;
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <DataAccessProvider value={da}>
        <AdvisorReportsScreen />
      </DataAccessProvider>
    </QueryClientProvider>,
  );
}

describe("sortMatrix", () => {
  it("Whole period high to low, empty last", () => {
    expect(sortMatrix(MATRIX.rows, DEFAULT_SORT).map((r) => r.name)).toEqual([
      "Suresh",
      "Karthik",
      "Nobody",
    ]);
  });
});

describe("Matrix tab", () => {
  it("shows values with responses, bands, dashes and cell links", async () => {
    mount(MATRIX);
    const rows = await screen.findAllByTestId("matrix-row");
    expect(rows.map((r) => within(r).getAllByRole("link")[0]?.textContent)).toEqual([
      "Suresh",
      "Karthik",
      "Nobody",
    ]);
    const nov = linkText(rows[0] as HTMLElement, "82 · 14");
    expect(nov.className).toContain("bg-success");
    expect(nov.getAttribute("href")).toBe(
      "/admin/reports/advisors/s?from=2026-11-01&to=2026-11-30",
    );
    expect(linkText(rows[0] as HTMLElement, "74 · 12").className).toContain("bg-warning");
    expect(linkText(rows[1] as HTMLElement, "49 · 5").className).toContain("bg-danger");
    expect(within(rows[1] as HTMLElement).getAllByTitle("No responses in this month")).toHaveLength(
      1,
    );
    expect(screen.getByText(/The advisor report shows 0/i, { exact: false })).toBeTruthy();
    expect(screen.getByText("Dec (to date)")).toBeTruthy();
    expect(screen.queryByLabelText("Branch")).toBeNull();
  });

  it("main admin gets the Branch filter and branch names", async () => {
    mount(MATRIX, [{ id: "b1", name: "Velachery" }]);
    expect(await screen.findByLabelText("Branch")).toBeTruthy();
    expect(screen.getAllByText("· Velachery").length).toBe(3);
  });

  it("counts are uncoloured and show no responses suffix", async () => {
    nav.search = "metric=responses";
    mount({
      ...MATRIX,
      metric: "responses",
      rows: [row("s", "Suresh", [cell(12, 12), cell(14, 14), cell(1, 1)], cell(27, 27))],
    });
    const link = await screen.findByRole("link", { name: "12" });
    expect(link.className).not.toContain("bg-");
  });

  it("says when there are no advisors", async () => {
    mount({ ...MATRIX, rows: [] });
    expect(await screen.findByText(/No advisors in this branch yet/)).toBeTruthy();
  });

  it("?tab=report shows Choose an advisor", async () => {
    nav.search = "tab=report";
    mount(MATRIX);
    expect(await screen.findByText("Choose an advisor")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Advisor report" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });
});
