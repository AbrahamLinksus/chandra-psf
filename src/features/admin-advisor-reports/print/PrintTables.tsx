import { formatMetric } from "@/components/shared/formatMetric";
import { answerLine, flaggedRows, numberRows, type PrintableReport } from "./printRows";

export function NumbersTable({ report }: { report: PrintableReport }) {
  return (
    <table className="print-table" data-testid="print-numbers">
      <thead>
        <tr>
          <th>Number</th>
          <th className="num">This period</th>
          <th className="num">Previous</th>
          <th className="num">Change</th>
          <th className="num">Responses</th>
        </tr>
      </thead>
      <tbody>
        {numberRows(report).map((r) => (
          <tr key={r.label}>
            <td>{r.label}</td>
            <td className="num">{r.value}</td>
            <td className="num">{r.previous}</td>
            <td className="num">{r.change}</td>
            <td className="num">{r.responses}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A 5-row table, then every question under its category (a side panel can't print). */
export function CategoryTables({ report }: { report: PrintableReport }) {
  const n = report.volume.responses.value ?? 0;
  return (
    <>
      <table className="print-table" data-testid="print-categories">
        <thead>
          <tr>
            <th>Category</th>
            <th className="num">Score /100</th>
            <th className="num">Responses</th>
          </tr>
        </thead>
        <tbody>
          {report.categoryScores.map((c) => (
            <tr key={c.step}>
              <td>{c.title}</td>
              <td className="num">{formatMetric(c.score, "count")}</td>
              <td className="num">{n}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {report.categoryScores.map((c) => (
        <div key={c.step} className="print-avoid-break" data-testid="print-category-questions">
          <h3>{c.title}</h3>
          <ul>
            {c.questions.map((q) => (
              <li key={q.code}>
                {q.text}: {answerLine(q.answers)}
                {q.followUp !== null &&
                  ` (${q.followUp.text} ${q.followUp.options.map((o) => `${o.option}: ${String(o.count)}`).join(" | ")})`}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export function FlaggedTable({ report }: { report: PrintableReport }) {
  const rows = flaggedRows(report.flagged);
  if (rows.length === 0) return <p>No low ratings or callbacks in this period</p>;
  return (
    <>
      <table className="print-table" data-testid="print-flagged">
        <thead>
          <tr>
            <th>Service date</th>
            <th>Job card</th>
            <th>Low ratings</th>
            <th>Callback</th>
            <th>Alert</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>{r.date}</td>
              <td>{r.jobCard}</td>
              <td>{r.lowRatings}</td>
              <td>{r.callback}</td>
              <td>{r.alert}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">
        No customer names or phone numbers are printed.
        {report.flaggedTotal > rows.length &&
          ` Showing the newest ${String(rows.length)} of ${String(report.flaggedTotal)}.`}
      </p>
    </>
  );
}
