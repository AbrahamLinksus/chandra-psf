"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { BlockCard } from "@/components/shared/categories/BlockCard";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import type { RepoError } from "@/data/access";
import { Button } from "@/components/ui/button";
import type { AdvisorMatrix } from "@/domain/reportTypes";
import { useRepoQuery } from "@/hooks/useRepoQuery";
import { MatrixControls } from "./MatrixControls";
import { MatrixLegend } from "./MatrixLegend";
import { MatrixTable } from "./MatrixTable";
import { spanLabel } from "./matrixMetrics";
import {
  DEFAULT_SORT,
  nextSort,
  sortMatrix,
  type MatrixSort,
  type MatrixSortKey,
} from "./matrixSort";
import { useAdvisorMatrix } from "./useAdvisorMatrix";
import { useMatrixParams } from "./useMatrixParams";

function EmptyMatrix({ mainAdmin }: { mainAdmin: boolean }) {
  return (
    <p className="py-6 text-center text-sm text-muted-foreground">
      No advisors in this branch yet.{" "}
      <Link className="underline" href={mainAdmin ? "/admin/branches" : "/admin/advisors"}>
        {mainAdmin ? "Go to Branches" : "Go to Advisors"}
      </Link>
    </p>
  );
}

function MatrixError({ error }: { error: RepoError }) {
  const queryClient = useQueryClient();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 text-danger">
      <p>{error.code === "FORBIDDEN" ? "Not allowed" : error.message}</p>
      {error.code !== "FORBIDDEN" && (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void queryClient.invalidateQueries({ queryKey: ["analytics", "advisorMatrix"] });
          }}
        >
          Retry
        </Button>
      )}
    </div>
  );
}

function MatrixBody(props: {
  data: AdvisorMatrix;
  sort: MatrixSort;
  onSort: (k: MatrixSortKey) => void;
  mainAdmin: boolean;
  allBranches: boolean;
}) {
  const { data, sort, onSort, mainAdmin, allBranches } = props;
  return (
    <BlockCard title="Advisors by month">
      {data.rows.length === 0 ? (
        <EmptyMatrix mainAdmin={mainAdmin} />
      ) : (
        <MatrixTable
          matrix={data}
          rows={sortMatrix(data.rows, sort)}
          showBranch={mainAdmin && allBranches}
          sort={sort}
          onSort={onSort}
        />
      )}
      <MatrixLegend />
    </BlockCard>
  );
}

function MatrixSpan({ matrix }: { matrix: AdvisorMatrix }) {
  const first = matrix.months[0]?.month;
  const last = matrix.months.at(-1)?.month;
  if (first === undefined || last === undefined) return null;
  return (
    <p className="text-sm text-muted-foreground">
      {spanLabel(first, last)} · by service date · each cell: value · responses · tap a name for the
      report, a cell for that month
    </p>
  );
}

/** The Matrix tab: controls, table and legend for the URL's metric, months and branch. */
export function MatrixView() {
  const params = useMatrixParams();
  const [sort, setSort] = useState<MatrixSort>(DEFAULT_SORT);
  const options = useRepoQuery(["analytics", "options", ""], (da) =>
    da.analytics.getFilterOptions(),
  );
  const { data, error, isLoading } = useAdvisorMatrix(params.query);
  const branches = options.data?.branches;
  return (
    <div className="grid min-w-0 gap-4">
      <MatrixControls
        {...params.query}
        branches={branches}
        onMetric={params.setMetric}
        onMonths={params.setMonths}
        onBranch={params.setBranchId}
      />
      {data !== undefined && <MatrixSpan matrix={data} />}
      {error !== undefined && <MatrixError error={error} />}
      {isLoading && <PageSkeleton />}
      {data !== undefined && (
        <MatrixBody
          data={data}
          sort={sort}
          onSort={(k) => {
            setSort((s) => nextSort(s, k));
          }}
          mainAdmin={branches !== undefined}
          allBranches={params.query.branchId === undefined}
        />
      )}
    </div>
  );
}
