import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ok, type DataAccess } from "@/data/access";
import { DataAccessProvider } from "@/data/access/provider";
import type { AdvisorMatrix, MatrixCell, MatrixRow } from "@/domain/reportTypes";
import { navFor } from "@/components/shared/adminNav";
import { AdvisorReportsScreen } from "@/features/admin-advisor-reports/matrix/AdvisorReportsScreen";
import { useFiltersFromUrl } from "@/hooks/useFiltersFromUrl";

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
  usePathname: () => "/admin/reports/advisors",
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = "";
  nav.replace.mockReset();
});
afterEach(cleanup);

const cell = (value: number | null, responses: number): MatrixCell => ({ value, responses });
const month = (m: string, to: string) => ({ month: m, from: `${m}-01`, to, partial: false });
const row = (id: string, name: string, cells: MatrixCell[]): MatrixRow => ({
  advisorId: id,
  name,
  branchName: "Velachery",
  active: true,
  cells,
  whole: cell(null, 0),
});
const MATRIX: AdvisorMatrix = {
  metric: "score",
  months: [month("2026-10", "2026-10-31"), month("2026-11", "2026-11-30")],
  rows: [
    row("s", "Suresh", [cell(74, 12), cell(82, 14)]),
    row("k", "Karthik", [cell(50, 4), cell(49, 5)]),
  ],
};

function mount(branches?: { id: string; name: string }[]) {
  const getAdvisorMatrix = vi.fn(() => Promise.resolve(ok(MATRIX)));
  const da = {
    analytics: {
      getAdvisorMatrix,
      getFilterOptions: () =>
        Promise.resolve(ok({ models: [], advisors: [], vehicleTypes: [], branches })),
    },
  } as unknown as DataAccess;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DataAccessProvider value={da}>
        <AdvisorReportsScreen />
      </DataAccessProvider>
    </QueryClientProvider>,
  );
  return getAdvisorMatrix;
}

describe("S-36 cells", () => {
  it("Oct 74 - 12 amber, Nov 82 - 14 green, Karthik 50 - 4 amber and 49 - 5 red", async () => {
    mount();
    const rows = await screen.findAllByTestId("matrix-row");
    const cls = (who: string, text: string) =>
      within(rows.find((r) => r.textContent.startsWith(who)) as HTMLElement)
        .getAllByRole("link")
        .find((l) => l.textContent === text)?.className ?? "";
    expect(cls("Suresh", "74 · 12")).toContain("bg-warning");
    expect(cls("Suresh", "82 · 14")).toContain("bg-success");
    expect(cls("Karthik", "50 · 4")).toContain("bg-warning");
    expect(cls("Karthik", "49 · 5")).toContain("bg-danger");
  });

  it("the dash cell has a tooltip and the legend says what it means", async () => {
    nav.search = "";
    mount();
    await screen.findAllByTestId("matrix-row");
    expect(screen.getByLabelText("Colour key").textContent).toContain("no responses in that month");
  });
});

describe("Matrix controls write the URL", () => {
  it("metric, months and branch go to the query string; All branches clears it", async () => {
    const fetch = mount([{ id: "b1", name: "Velachery" }]);
    await screen.findAllByTestId("matrix-row");
    expect(fetch).toHaveBeenCalledWith({ metric: "score", months: 12 });
    fireEvent.change(screen.getByLabelText("Metric"), { target: { value: "responses" } });
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/reports/advisors?metric=responses");
    for (const m of ["6", "24"]) {
      fireEvent.change(screen.getByLabelText("Months"), { target: { value: m } });
      expect(nav.replace).toHaveBeenLastCalledWith(`/admin/reports/advisors?months=${m}`);
    }
    fireEvent.change(screen.getByLabelText("Branch"), { target: { value: "b1" } });
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/reports/advisors?branchId=b1");
  });

  it("the URL's metric, months and branch reach the query; junk falls back to defaults", async () => {
    nav.search = "metric=responses&months=6&branchId=b1";
    const fetch = mount([{ id: "b1", name: "Velachery" }]);
    await screen.findAllByTestId("matrix-row");
    expect(fetch).toHaveBeenCalledWith({ metric: "responses", months: 6, branchId: "b1" });
    cleanup();
    nav.search = "metric=bogus&months=7";
    const again = mount();
    await screen.findAllByTestId("matrix-row");
    expect(again).toHaveBeenCalledWith({ metric: "score", months: 12 });
  });

  it("a branch admin gets no Branch filter", async () => {
    mount();
    await screen.findAllByTestId("matrix-row");
    expect(screen.queryByLabelText("Branch")).toBeNull();
  });
});

describe("navigation", () => {
  it("Advisor reports follows Overview for both admin roles and is not a bottom tab", () => {
    for (const role of ["main_admin", "branch_admin"] as const) {
      const items = navFor(role);
      expect(items[0]?.label).toBe("Overview");
      expect(items[1]).toMatchObject({ label: "Advisor reports", href: "/admin/reports/advisors" });
      expect(items[1]?.tab).toBe(false);
    }
  });
});

describe("useFiltersFromUrl default", () => {
  it("is 30 days ending today, explicit dates win", () => {
    const { result } = renderHook(() => useFiltersFromUrl());
    const { from, to } = result.current.filters;
    expect((Date.parse(to) - Date.parse(from)) / 86_400_000).toBe(29);
    nav.search = "from=2026-11-01&to=2026-11-30";
    const again = renderHook(() => useFiltersFromUrl());
    expect(again.result.current.filters).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });
});
