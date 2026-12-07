import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CategoryScores } from "@/features/admin-overview/CategoryScores";

afterEach(cleanup);

describe("Overall score card", () => {
  it("shows NN / 100, the singular response count and the note", () => {
    render(<CategoryScores scores={[]} overall={{ score: 91, responses: 1 }} />);
    const card = screen.getByTestId("overall-card");
    expect(card.textContent).toContain("Overall score");
    expect(screen.getByTestId("overall-score").textContent).toBe("91 / 100");
    expect(card.textContent).toContain("based on 1 response ");
    expect(card.textContent).toContain("Scored with the PSF mark sheet");
    expect(card.querySelector("button")).toBeNull();
  });
  it("pluralises, and shows a dash with no score (S-41)", () => {
    const { rerender } = render(
      <CategoryScores scores={[]} overall={{ score: 58, responses: 2 }} />,
    );
    expect(screen.getByTestId("overall-card").textContent).toContain("based on 2 responses");
    rerender(<CategoryScores scores={[]} overall={{ score: null, responses: 0 }} />);
    const card = screen.getByTestId("overall-card");
    expect(screen.getByTestId("overall-score").textContent).toBe("—");
    expect(card.textContent).not.toContain("based on");
    expect(card.textContent).toContain("Scored with the PSF mark sheet");
  });
  it("is absent when no overall is passed (advisor report grid)", () => {
    render(<CategoryScores scores={[]} />);
    expect(screen.queryByTestId("overall-card")).toBeNull();
  });
});
