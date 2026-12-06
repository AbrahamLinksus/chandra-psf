"use client";

import type { AdvisorMatrix, MatrixQuery } from "@/domain/reportTypes";
import { useRepoQuery, type RepoQueryState } from "@/hooks/useRepoQuery";

export function useAdvisorMatrix(q: MatrixQuery): RepoQueryState<AdvisorMatrix> {
  return useRepoQuery(["analytics", "advisorMatrix", q], (da) => da.analytics.getAdvisorMatrix(q));
}
