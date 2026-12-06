"use client";

import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdvisorMatrix, MatrixMetric, MatrixRow } from "@/domain/reportTypes";
import { advisorReportHref } from "@/lib/advisorReportHref";
import { cn } from "@/lib/utils";
import { BAND_CELL } from "./bandCell";
import { MatrixCellLink } from "./MatrixCellLink";
import { bandOf, monthLabel, showsResponses, valueText } from "./matrixMetrics";
import type { MatrixSort, MatrixSortKey } from "./matrixSort";

const STICKY = "sticky left-0 z-10 border-r bg-background";

function Head(props: {
  id: MatrixSortKey;
  label: string;
  sort: MatrixSort;
  onSort: (k: MatrixSortKey) => void;
}) {
  const { id, label, sort, onSort } = props;
  const on = sort.key === id;
  const Icon = sort.dir === "asc" ? ArrowUpIcon : ArrowDownIcon;
  return (
    <TableHead
      aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("px-1 text-center", id === "name" && `${STICKY} z-20 text-left`)}
    >
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1 px-1 font-medium whitespace-nowrap"
        onClick={() => {
          onSort(id);
        }}
      >
        {label}
        {on && <Icon className="size-4" aria-hidden />}
      </button>
    </TableHead>
  );
}

function NameCell({ row, showBranch }: { row: MatrixRow; showBranch: boolean }) {
  return (
    <TableCell className={cn(STICKY, "px-2")}>
      <Link href={advisorReportHref(row.advisorId)} className="underline-offset-4 hover:underline">
        {row.name}
      </Link>
      {showBranch && <span className="text-muted-foreground"> · {row.branchName}</span>}
      {!row.active && (
        <Badge variant="secondary" className="ml-1">
          Inactive
        </Badge>
      )}
    </TableCell>
  );
}

function WholeCell({ row, metric }: { row: MatrixRow; metric: MatrixMetric }) {
  const empty = row.whole.value === null;
  return (
    <TableCell
      className={cn("px-2 py-3 text-center font-medium", BAND_CELL[bandOf(metric, row.whole)])}
    >
      {valueText(metric, row.whole)}
      {!empty && showsResponses(metric) && <small> · {row.whole.responses}</small>}
    </TableCell>
  );
}

export interface MatrixTableProps {
  matrix: AdvisorMatrix;
  rows: MatrixRow[];
  showBranch: boolean;
  sort: MatrixSort;
  onSort: (k: MatrixSortKey) => void;
}

/** Advisors x months; the advisor column stays fixed while the table scrolls sideways. */
export function MatrixTable({ matrix, rows, showBranch, sort, onSort }: MatrixTableProps) {
  const years = matrix.months.length > 12;
  return (
    <Table className="min-w-[44rem] text-xs sm:text-sm" data-testid="matrix-table">
      <TableHeader>
        <TableRow>
          <Head id="name" label="Advisor" sort={sort} onSort={onSort} />
          {matrix.months.map((m, i) => (
            <Head
              key={m.month}
              id={i}
              label={monthLabel(m.month, years) + (m.partial ? " (to date)" : "")}
              sort={sort}
              onSort={onSort}
            />
          ))}
          <Head id="whole" label="Whole period" sort={sort} onSort={onSort} />
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.advisorId} data-testid="matrix-row">
            <NameCell row={r} showBranch={showBranch} />
            {r.cells.map((c, i) => (
              <TableCell key={matrix.months[i]?.month ?? i} className="p-0 text-center">
                {matrix.months[i] && (
                  <MatrixCellLink
                    advisorId={r.advisorId}
                    month={matrix.months[i]}
                    metric={matrix.metric}
                    cell={c}
                  />
                )}
              </TableCell>
            ))}
            <WholeCell row={r} metric={matrix.metric} />
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
