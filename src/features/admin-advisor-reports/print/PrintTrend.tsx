import type { AdvisorReport } from "@/domain/reportTypes";
import { bucketLabel } from "../report/trendLabels";

const W = 700;
const H = 140;
const PAD = 24;

/** Fixed-size black and grey chart (score line, response bars) plus its data table. */
export function PrintTrend({ trend }: { trend: AdvisorReport["trend"] }) {
  const { buckets } = trend;
  const step = (W - PAD * 2) / Math.max(buckets.length, 1);
  const rows = trend.granularity === "day" ? buckets.filter((b) => b.responses > 0) : buckets;
  const max = Math.max(1, ...buckets.map((b) => b.responses));
  const x = (i: number) => PAD + step * (i + 0.5);
  const points = buckets
    .map((b, i) =>
      b.score === null
        ? null
        : `${String(x(i))},${String(H - PAD - (b.score / 100) * (H - PAD * 2))}`,
    )
    .filter((p): p is string => p !== null);
  return (
    <div>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${String(W)} ${String(H)}`}
        role="img"
        aria-label="Score and responses trend"
      >
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#000" />
        {buckets.map((b, i) => (
          <rect
            key={`${b.from}-${b.to}`}
            x={x(i) - step * 0.3}
            y={H - PAD - (b.responses / max) * (H - PAD * 2) * 0.6}
            width={step * 0.6}
            height={(b.responses / max) * (H - PAD * 2) * 0.6}
            fill="#bbb"
          />
        ))}
        <polyline points={points.join(" ")} fill="none" stroke="#000" strokeWidth={1.5} />
        {points.map((p, i) => (
          <circle
            key={`${String(i)}-${p}`}
            cx={p.split(",")[0]}
            cy={p.split(",")[1]}
            r={2.5}
            fill="#000"
          />
        ))}
        <text x={2} y={12} fontSize={9}>
          Score /100 (line), responses (grey bars)
        </text>
      </svg>
      <table className="print-table" data-testid="print-trend-table">
        <thead>
          <tr>
            <th>
              {trend.granularity === "day"
                ? "Day"
                : trend.granularity === "week"
                  ? "Week"
                  : "Month"}
            </th>
            <th className="num">Score /100</th>
            <th className="num">Responses</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={`${b.from}-${b.to}`}>
              <td>{bucketLabel(b, trend.granularity)}</td>
              <td className="num">{b.score ?? "\u2014"}</td>
              <td className="num">{b.responses}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length < buckets.length && (
        <p className="muted">Days without responses are left out of the table.</p>
      )}
    </div>
  );
}
