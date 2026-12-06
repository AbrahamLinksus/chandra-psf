"use client";

import type { AdvisorReport, PeriodInput } from "@/domain/reportTypes";
import { useRepoQuery, type RepoQueryState } from "@/hooks/useRepoQuery";

export function useAdvisorReport(
  advisorId: string,
  period: PeriodInput,
): RepoQueryState<AdvisorReport> {
  return useRepoQuery(["analytics", "advisorReport", advisorId, period], (da) =>
    da.analytics.getAdvisorReport(advisorId, period),
  );
}
