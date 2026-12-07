import { MetricValue } from "@/components/shared/MetricValue";
import { Progress } from "@/components/ui/progress";
import type { OverviewData } from "@/domain/types";

/** The Overall score tile (D-61): brand accent, not a band colour, and not clickable. */
export function OverallCard({ overall }: { overall: OverviewData["overall"] }) {
  const { score, responses } = overall;
  return (
    <li className="min-w-0" data-testid="overall-card">
      <div
        role="group"
        aria-label={
          score === null ? "Overall score, no score" : `Overall score ${String(score)} out of 100`
        }
        className="grid min-h-12 w-full min-w-0 gap-2 rounded-xl border border-overall/40 bg-overall/10 p-3 text-left"
      >
        <span className="text-sm font-medium text-overall">Overall score</span>
        <span className="text-lg font-semibold whitespace-nowrap" data-testid="overall-score">
          <MetricValue value={score} format="count" />
          {score !== null && (
            <span className="text-sm font-normal text-muted-foreground"> / 100</span>
          )}
        </span>
        <Progress
          value={score ?? 0}
          className="h-2 bg-muted *:data-[slot=progress-indicator]:bg-overall"
          aria-hidden
        />
        <span className="text-xs text-muted-foreground">
          {score !== null &&
            `based on ${String(responses)} ${responses === 1 ? "response" : "responses"} · `}
          Scored with the PSF mark sheet
        </span>
      </div>
    </li>
  );
}
