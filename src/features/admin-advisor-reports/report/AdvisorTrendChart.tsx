"use client";

import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { AdvisorReport } from "@/domain/reportTypes";
import { bucketLabel } from "./trendLabels";

const CONFIG: ChartConfig = {
  score: { label: "Score (/100)", color: "var(--chart-1)" },
  responses: { label: "Responses", color: "var(--chart-2)" },
};

interface Point {
  label: string;
  score: number | null;
  responses: number;
}

function summary(data: Point[]): string {
  const total = data.reduce((sum, d) => sum + d.responses, 0);
  return `Trend of score and responses over ${String(data.length)} periods, ${String(total)} responses in total`;
}

/** Score as a line (a bucket without responses leaves a gap, never 0) and Responses as bars. */
export function AdvisorTrendChart({ trend }: { trend: AdvisorReport["trend"] }) {
  const data = trend.buckets.map((b) => ({
    label: bucketLabel(b, trend.granularity),
    score: b.score,
    responses: b.responses,
  }));
  return (
    <div data-testid="trend-chart" data-buckets={data.length} data-granularity={trend.granularity}>
      <ul className="mb-2 flex flex-wrap gap-4 text-xs" aria-hidden>
        <li className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-4 bg-[var(--chart-1)]" /> Score line (/100)
        </li>
        <li className="flex items-center gap-1">
          <span className="inline-block size-3 bg-[var(--chart-2)] opacity-50" /> Responses bars
        </li>
      </ul>
      <div role="img" aria-label={summary(data)}>
        <ChartContainer config={CONFIG} className="h-56 w-full">
          <ComposedChart data={data}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickMargin={8} minTickGap={16} />
            <YAxis yAxisId="score" domain={[0, 100]} width={32} />
            <YAxis yAxisId="count" orientation="right" allowDecimals={false} width={28} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar yAxisId="count" dataKey="responses" fill="var(--color-responses)" opacity={0.5} />
            <Line
              yAxisId="score"
              dataKey="score"
              stroke="var(--color-score)"
              connectNulls={false}
              dot
            />
          </ComposedChart>
        </ChartContainer>
      </div>
      <table className="sr-only">
        <caption>Score and responses per {trend.granularity}</caption>
        <thead>
          <tr>
            <th>Period</th>
            <th>Score</th>
            <th>Responses</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.label}</td>
              <td>{d.score ?? "no responses"}</td>
              <td>{d.responses}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
