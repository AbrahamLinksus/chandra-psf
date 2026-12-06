import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { OverviewData } from "@/domain/types";
import { BAND_BAR, scoreBand } from "@/components/shared/categories/categoryBand";
import { CategoryScores } from "@/features/admin-overview/CategoryScores";

afterEach(cleanup);

const cat = (
  step: number,
  title: string,
  score: number | null,
): OverviewData["categoryScores"][number] => ({
  step,
  title,
  score,
  questions: [],
});

describe("scoreBand", () => {
  it.each([
    [100, "good"],
    [75, "good"],
    [74, "fair"],
    [50, "fair"],
    [49, "poor"],
    [0, "poor"],
    [null, "none"],
  ] as const)("%s is %s", (score, band) => {
    expect(scoreBand(score)).toBe(band);
  });
  it("maps bands to distinct theme colours", () => {
    expect(BAND_BAR.good).toContain("bg-success");
    expect(BAND_BAR.fair).toContain("bg-warning");
    expect(BAND_BAR.poor).toContain("bg-danger");
    expect(BAND_BAR.none).not.toContain("success");
  });
});

describe("category cards", () => {
  const scores = [
    cat(1, "Alpha", 75),
    cat(2, "Beta", 74),
    cat(3, "Gamma", 49),
    cat(4, "Delta", null),
  ];

  it("show title, score / 100, an aria-label, and a band-coloured bar; null shows a dash", () => {
    render(<CategoryScores scores={scores} />);
    const rows = screen.getAllByTestId("category-row");
    expect(rows).toHaveLength(4);
    const bars = rows.map((r) => r.querySelector('[data-slot="progress"]')?.className ?? "");
    expect(bars[0]).toContain("bg-success");
    expect(bars[1]).toContain("bg-warning");
    expect(bars[2]).toContain("bg-danger");
    expect(bars[3]).not.toMatch(/bg-(success|warning|danger)/);
    expect(within(rows[0] as HTMLElement).getByTestId("category-score").textContent).toContain(
      "75 / 100",
    );
    const nullScore = within(rows[3] as HTMLElement).getByTestId("category-score").textContent;
    expect(nullScore).toContain("—");
    expect(nullScore).not.toContain("/ 100");
    expect(screen.getByRole("button", { name: "Alpha, score 75 out of 100" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delta, no score" })).toBeTruthy();
  });

  it("opens a dialog on click and closes it with the Close button", () => {
    render(<CategoryScores scores={scores} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Beta/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Beta")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes on Esc", () => {
    render(<CategoryScores scores={scores} />);
    fireEvent.click(screen.getByRole("button", { name: /^Gamma/ }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
