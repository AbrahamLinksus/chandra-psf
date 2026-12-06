/* eslint-disable max-lines-per-function -- each test plays one scenario end to end */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { err, ok, type DataAccess } from "@/data/access";
import { DataAccessProvider } from "@/data/access/provider";
import type { AdvisorReport } from "@/domain/reportTypes";
import type { Metric } from "@/domain/types";
import { AdvisorReportScreen } from "@/features/admin-advisor-reports/report/AdvisorReportScreen";

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  usePathname: () => "/admin/reports/advisors/a1",
  useSearchParams: () => new URLSearchParams(nav.search),
}));

beforeEach(() => {
  nav.search = "";
  nav.replace.mockClear();
  nav.push.mockClear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-06T06:00:00Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const m = (value: number | null, previous: number | null): Metric => ({
  value,
  previous,
  delta: value === null || previous === null ? null : value - previous,
});
const NONE = m(null, null);

function report(over: Partial<AdvisorReport> = {}): AdvisorReport {
  return {
    advisor: { id: "a1", name: "Suresh", branchId: "b1", branchName: "Velachery", active: true },
    period: {
      from: "2026-11-07",
      to: "2026-12-06",
      days: 30,
      preset: "30d",
      previous: { from: "2026-10-08", to: "2026-11-06" },
    },
    core: {
      score: m(82, 74),
      avgBehaviour: m(4.3, 4.0),
      onTimePercent: m(80, 75),
      avgSatisfaction: m(4.1, 4.2),
    },
    volume: { linksSent: m(20, 20), responses: m(15, 12), responseRate: m(75, 60) },
    problems: {
      lowRatings: m(2, 3),
      callbacks: m(2, 1),
      alertsRaised: m(2, 2),
      alertsResolved: m(1, 1),
    },
    trend: {
      granularity: "day",
      buckets: [{ from: "2026-11-07", to: "2026-11-07", score: 80, responses: 1 }],
    },
    categoryScores: [{ step: 1, title: "Pricing and value", score: 48, questions: [] }],
    flagged: [
      {
        responseId: "r1",
        serviceDate: "2026-12-02",
        jobCardNo: "JC-24-1042",
        customerName: "Ramesh Kumar",
        lowRatings: [{ code: "Q1", rating: 1 }],
        callback: true,
        callbackSlot: "Evening",
        alertStatus: "resolved",
      },
      {
        responseId: "r2",
        serviceDate: "2026-11-24",
        jobCardNo: "JC-24-1063",
        customerName: "Priya S.",
        lowRatings: [{ code: "Q4", rating: 2 }],
        callback: false,
        callbackSlot: null,
        alertStatus: null,
      },
      {
        responseId: "r3",
        serviceDate: "2026-11-15",
        jobCardNo: "JC-24-1071",
        customerName: null,
        lowRatings: [],
        callback: true,
        callbackSlot: "Morning",
        alertStatus: "open",
      },
    ],
    flaggedTotal: 3,
    ...over,
  };
}

function renderScreen(getAdvisorReport: (...a: unknown[]) => Promise<unknown>) {
  const da = {
    analytics: { getAdvisorReport },
    advisors: {
      listAdvisors: () =>
        Promise.resolve(
          ok([
            { id: "a1", name: "Suresh", branchId: "b1", branchName: "Velachery", active: true },
            { id: "a2", name: "Vijay", branchId: "b1", branchName: "Velachery", active: false },
          ]),
        ),
    },
  } as unknown as DataAccess;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DataAccessProvider value={da}>
        <AdvisorReportScreen advisorId="a1" />
      </DataAccessProvider>
    </QueryClientProvider>,
  );
}

const tile = (label: string): HTMLElement => {
  const found = screen
    .getAllByTestId("number-tile")
    .find((t) => t.getAttribute("data-label") === label);
  if (!found) throw new Error(`no tile ${label}`);
  return found;
};

describe("AdvisorReportScreen", () => {
  it("shows the period, the numbers with coloured arrows and the flagged rows (S-31)", async () => {
    const spy = vi.fn(() => Promise.resolve(ok(report())));
    renderScreen(spy);
    expect(await screen.findByText("Suresh")).toBeTruthy();
    expect(screen.getByTestId("period-text").textContent).toContain(
      "7 Nov – 6 Dec 2026 · Compared with 8 Oct – 6 Nov 2026",
    );
    expect(spy).toHaveBeenCalledWith("a1", { preset: "30d" });
    expect(tile("Score").textContent).toContain("82 /100 · 15 responses");
    expect(within(tile("Score")).getByTestId("delta").getAttribute("data-tone")).toBe("good");
    expect(within(tile("Avg overall satisfaction")).getByTestId("delta").textContent).toContain(
      "0.1",
    );
    expect(
      within(tile("Avg overall satisfaction")).getByTestId("delta").getAttribute("data-tone"),
    ).toBe("bad");
    expect(within(tile("Responses")).getByTestId("delta").getAttribute("data-tone")).toBe(
      "neutral",
    );
    expect(within(tile("Callbacks requested")).getByTestId("delta").getAttribute("data-tone")).toBe(
      "bad",
    );
    expect(tile("Alerts resolved").textContent).toContain("1 of 2");
    const rows = screen.getAllByTestId("flagged-row");
    expect(rows.map((r) => r.getAttribute("href"))).toEqual([
      "/admin/responses/r1",
      "/admin/responses/r2",
      "/admin/responses/r3",
    ]);
    expect(rows[0]?.textContent).toContain("Resolved");
    expect(rows[1]?.textContent).toContain("No alert");
    expect(rows[2]?.textContent).toContain("Erased customer");
    expect(screen.getByTestId("category-row").textContent).toContain("· 15 responses");
  });

  it("an empty period shows dashes and the empty message, no arrows (S-32)", async () => {
    const empty = report({
      core: { score: NONE, avgBehaviour: NONE, onTimePercent: NONE, avgSatisfaction: NONE },
      volume: { linksSent: m(4, 0), responses: m(0, null), responseRate: m(0, null) },
      problems: { lowRatings: NONE, callbacks: NONE, alertsRaised: NONE, alertsResolved: NONE },
      flagged: [],
      flaggedTotal: 0,
    });
    renderScreen(() => Promise.resolve(ok(empty)));
    expect((await screen.findAllByText("No responses in this period")).length).toBe(3);
    expect(tile("Score").textContent).toContain("—");
    expect(tile("Response rate").textContent).toContain("0%");
    expect(within(tile("Response rate")).queryByTestId("delta")).toBeNull();
    expect(within(tile("Links sent")).getByTestId("delta").textContent).toContain("4");
  });

  it("one response shows the singular (S-33)", async () => {
    const one = report({
      volume: { linksSent: m(1, 0), responses: m(1, null), responseRate: m(100, null) },
      core: { ...report().core, score: m(78, null) },
    });
    renderScreen(() => Promise.resolve(ok(one)));
    await screen.findByText("Suresh");
    expect(tile("Score").textContent).toContain("78 /100 · 1 response");
    expect(tile("Score").textContent).not.toContain("responses");
  });

  it("unknown or out-of-scope advisor shows Not found", async () => {
    renderScreen(() => Promise.resolve(err("NOT_FOUND", "Not found")));
    expect(await screen.findByText("Advisor not found.")).toBeTruthy();
    expect(screen.getByText("Back to Advisor reports")).toBeTruthy();
  });

  it("a future custom end date is refused without a request", async () => {
    const spy = vi.fn(() => Promise.resolve(ok(report())));
    renderScreen(spy);
    await screen.findByText("Suresh");
    const calls = spy.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Custom…" }));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-12-10" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "The end date can't be in the future",
    );
    expect(nav.replace).not.toHaveBeenCalled();
    expect(spy.mock.calls.length).toBe(calls);
  });

  it("a valid custom range goes into the URL; presets use ?period=", async () => {
    renderScreen(() => Promise.resolve(ok(report())));
    await screen.findByText("Suresh");
    fireEvent.click(screen.getByRole("button", { name: "Last 3 months" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/admin/reports/advisors/a1?period=90d");
    fireEvent.click(screen.getByRole("button", { name: "Custom…" }));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-10-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-10-31" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      "/admin/reports/advisors/a1?from=2026-10-01&to=2026-10-31",
    );
  });

  it("the picker keeps the period and groups inactive advisors", async () => {
    nav.search = "period=90d";
    const spy = vi.fn(() => Promise.resolve(ok(report())));
    renderScreen(spy);
    await screen.findByText("Suresh");
    expect(spy).toHaveBeenCalledWith("a1", { preset: "90d" });
    await waitFor(() => {
      expect(screen.getByRole("group", { name: "Inactive" })).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText("Advisor"), { target: { value: "a2" } });
    expect(nav.push).toHaveBeenCalledWith("/admin/reports/advisors/a2?period=90d");
  });

  it("shows the Inactive tag for a deactivated advisor", async () => {
    const r = report();
    renderScreen(() => Promise.resolve(ok({ ...r, advisor: { ...r.advisor, active: false } })));
    expect(await screen.findByText("Inactive", { selector: "span,div" })).toBeTruthy();
  });
});
