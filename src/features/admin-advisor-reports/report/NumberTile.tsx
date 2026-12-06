import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { MetricValue } from "@/components/shared/MetricValue";
import type { MetricFormat } from "@/components/shared/formatMetric";
import type { Metric } from "@/domain/types";
import { deltaTone, type Direction } from "../shared/metricDirection";

const TONE_CLASS = {
  good: "text-success",
  bad: "text-danger",
  neutral: "text-muted-foreground",
} as const;

function amount(abs: number, format: MetricFormat, decimals: boolean): string {
  if (format === "percent") return `${String(Math.round(abs))} pts`;
  return decimals ? abs.toFixed(1) : String(Math.round(abs));
}

/** Up or down arrow with the amount, coloured by direction; "no change" for 0; nothing when there is no delta. */
export function ChangeArrow({
  delta,
  format,
  direction,
  decimals = false,
}: {
  delta: number | null;
  format: MetricFormat;
  direction: Direction;
  decimals?: boolean;
}) {
  if (delta === null) return null;
  if (delta === 0) return <span className="text-sm text-muted-foreground">no change</span>;
  const tone = deltaTone(direction, delta);
  const Icon = delta > 0 ? ArrowUpIcon : ArrowDownIcon;
  return (
    <span
      data-testid="delta"
      data-tone={tone}
      className={`flex items-center gap-1 text-sm font-medium ${TONE_CLASS[tone]}`}
    >
      <Icon className="size-4" aria-hidden />
      <span className="sr-only">{delta > 0 ? "Up" : "Down"} </span>
      {amount(Math.abs(delta), format, decimals)}
    </span>
  );
}

export interface NumberTileProps {
  label: string;
  metric: Metric;
  format: MetricFormat;
  direction: Direction;
  /** Rating averages show one decimal in the change. */
  decimals?: boolean;
  /** Unit after the value, e.g. "/100". */
  unit?: string;
  /** Shown beside the value, e.g. "15 responses". */
  responses?: number;
  /** Replaces the value text, e.g. "1 of 2". */
  valueText?: string;
}

export function NumberTile(props: NumberTileProps) {
  const { label, metric, format, direction, unit, responses, valueText, decimals } = props;
  return (
    <div
      className="grid min-w-0 content-start gap-1 rounded-2xl border bg-card p-4 shadow-sm"
      data-testid="number-tile"
      data-label={label}
    >
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold">
        {valueText ?? <MetricValue value={metric.value} format={format} />}
        {unit !== undefined && metric.value !== null && (
          <span className="text-sm font-normal text-muted-foreground"> {unit}</span>
        )}
        {responses !== undefined && metric.value !== null && (
          <span className="text-sm font-normal text-muted-foreground">
            {" "}
            · {responses} {responses === 1 ? "response" : "responses"}
          </span>
        )}
      </p>
      {valueText === undefined && (
        <ChangeArrow
          delta={metric.delta}
          format={format}
          direction={direction}
          decimals={decimals === true}
        />
      )}
    </div>
  );
}
