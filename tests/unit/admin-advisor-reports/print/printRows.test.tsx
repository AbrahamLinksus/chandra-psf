import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { AdvisorReport } from "@/domain/reportTypes";
import type { Metric } from "@/domain/types";
import { FlaggedTable, NumbersTable } from "@/features/admin-advisor-reports/print/PrintTables";
import {
  flaggedRows,
  numberRows,
  printTitle,
  toPrintable,
  printedLine,
  rangeLabel,
} from "@/features/admin-advisor-reports/print/printRows";

afterEach(cleanup);

const m = (value: number | null, previous: number | null): Metric => ({
  value,
  previous,
  delta: value === null || previous === null ? null : value - previous,
});

const report = {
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
    alertsResolved: m(1, 2),
  },
  trend: { granularity: "day", buckets: [] },
  categoryScores: [],
  flagged: [
    {
      responseId: "r1",
      serviceDate: "2026-12-02",
      jobCardNo: "JC-24-1042",
      customerName: "Ravi Kumar",
      lowRatings: [{ code: "Q1", rating: 1 }],
      callback: true,
      callbackSlot: "Evening 3 PM-6 PM",
      alertStatus: "resolved",
    },
    {
      responseId: "r2",
      serviceDate: "2026-11-24",
      jobCardNo: "JC-24-1063",
      customerName: null,
      lowRatings: [{ code: "Q4", rating: 2 }],
      callback: false,
      callbackSlot: null,
      alertStatus: null,
    },
    {
      responseId: "r3",
      serviceDate: "2026-11-15",
      jobCardNo: "JC-24-1071",
      customerName: "Meena S",
      lowRatings: [],
      callback: true,
      callbackSlot: "Morning 9 AM-12 PM",
      alertStatus: "open",
    },
  ],
  flaggedTotal: 3,
} as unknown as AdvisorReport;

describe("print blocks", () => {
  it("labels the period, title and printed line (S-38)", () => {
    expect(rangeLabel(report.period)).toBe("7 Nov \u2013 6 Dec 2026");
    expect(rangeLabel(report.period.previous)).toBe("8 Oct \u2013 6 Nov 2026");
    expect(printTitle("Suresh", report.period)).toBe(
      "Advisor report \u2013 Suresh \u2013 7 Nov\u20136 Dec 2026",
    );
    expect(printedLine(new Date("2026-12-06T08:35:00Z"), "Meena")).toBe(
      "Printed 6 Dec 2026, 14:05 IST by Meena",
    );
  });

  it("builds the numbers rows with signs and arrows", () => {
    const rows = numberRows(report);
    expect(rows[0]).toMatchObject({ label: "Score /100", value: "82", previous: "74" });
    expect(rows[0]?.change).toBe("+8 \u25B2");
    expect(rows[3]?.change).toBe("\u22120.1 \u25BC");
    expect(rows[2]?.change).toBe("+5 pts \u25B2");
    expect(rows.at(-1)).toMatchObject({ value: "1 of 2", previous: "2 of 2" });
    render(<NumbersTable report={toPrintable(report)} />);
    expect(within(screen.getByTestId("print-numbers")).getAllByRole("row")).toHaveLength(12);
  });

  it("prints the flagged rows without customer names or phones", () => {
    expect(flaggedRows(report.flagged).map((r) => r.jobCard)).toEqual([
      "JC-24-1042",
      "JC-24-1063",
      "JC-24-1071",
    ]);
    const { container } = render(<FlaggedTable report={toPrintable(report)} />);
    const text = container.textContent;
    expect(text).toContain("Evening 3 PM-6 PM");
    expect(text).toContain("Resolved");
    expect(text).toContain("No alert");
    expect(JSON.stringify(toPrintable(report))).not.toContain("Ravi");
    expect(text).not.toContain("Ravi");
    expect(text).not.toContain("Meena");
    expect(text).not.toMatch(/\d{10}/);
  });
});
