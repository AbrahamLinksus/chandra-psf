"use client";

import { useSession } from "@/hooks/useSession";
import { PrintTrend } from "./PrintTrend";
import { CategoryTables, FlaggedTable, NumbersTable } from "./PrintTables";
import { type PrintableReport, printTitle, printedLine, rangeLabel } from "./printRows";
import { useDocumentTitle, usePrintedAt } from "./usePrintMeta";

/** The one-advisor report as it prints: hidden on screen, shown in print media only. */
export function PrintReport({ report }: { report: PrintableReport }) {
  const user = useSession().user;
  const printedAt = usePrintedAt();
  const { advisor, period } = report;
  useDocumentTitle(printTitle(advisor.name, period));
  const empty = (report.volume.responses.value ?? 0) === 0;
  return (
    <article className="print-report hidden print:block" data-testid="print-report-page">
      <h1>
        Advisor report · {advisor.name} · {advisor.branchName}
      </h1>
      <div>
        {rangeLabel(period)} · compared with {rangeLabel(period.previous)} · by service date
      </div>
      <div className="muted">
        {printedLine(printedAt, user?.name ?? "")} · Chandra Honda · Feedback
      </div>
      <h2>Numbers</h2>
      <NumbersTable report={report} />
      <p className="muted">
        {"\u2014"} = no responses in that period. Signs and arrows make changes readable without
        colour.
      </p>
      {empty ? (
        <p>No responses were recorded for this period.</p>
      ) : (
        <>
          <h2>Trend (by {report.trend.granularity})</h2>
          <PrintTrend trend={report.trend} />
          <h2>Category scores</h2>
          <CategoryTables report={report} />
          <h2>Low ratings and callbacks</h2>
          <FlaggedTable report={report} />
        </>
      )}
    </article>
  );
}
