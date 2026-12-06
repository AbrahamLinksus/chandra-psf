import Link from "next/link";
import type { MatrixCell, MatrixMetric, MatrixMonth } from "@/domain/reportTypes";
import { advisorReportHref } from "@/lib/advisorReportHref";
import { BAND_CELL, BAND_WORD } from "./bandCell";
import { bandOf, showsResponses, valueText } from "./matrixMetrics";

const EMPTY_HINT = "No responses in this month";

/** One coloured cell: value, "- n" responses, links to that advisor's report for the month. */
export function MatrixCellLink(props: {
  advisorId: string;
  month: MatrixMonth;
  metric: MatrixMetric;
  cell: MatrixCell;
}) {
  const { advisorId, month, metric, cell } = props;
  if (cell.value === null && cell.responses === 0) {
    return (
      <span className="block px-2 py-3" title={EMPTY_HINT} aria-label={EMPTY_HINT}>
        —
      </span>
    );
  }
  const band = bandOf(metric, cell);
  return (
    <Link
      href={advisorReportHref(advisorId, { from: month.from, to: month.to })}
      title={band === "none" ? undefined : BAND_WORD[band]}
      className={`block min-h-11 px-2 py-3 ${BAND_CELL[band]}`}
    >
      {valueText(metric, cell)}
      {showsResponses(metric) && <small> · {cell.responses}</small>}
    </Link>
  );
}
