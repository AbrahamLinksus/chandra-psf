"use client";

import type { AdvisorWithBranch } from "@/data/access/repos/advisors";
import { useRepoQuery } from "@/hooks/useRepoQuery";

/** Advisors in my scope, active or not, for the advisor picker. */
export function useAdvisorOptions(): { advisors: AdvisorWithBranch[]; isLoading: boolean } {
  const q = useRepoQuery(["advisors", "list", "report"], (da) =>
    da.advisors.listAdvisors({ activeOnly: false }),
  );
  return { advisors: q.data ?? [], isLoading: q.isLoading };
}
