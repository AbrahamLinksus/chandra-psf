"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { MatrixMetric, MatrixMonths, MatrixQuery } from "@/domain/reportTypes";
import { metricOf, monthsOf } from "./matrixMetrics";

export interface MatrixParams {
  query: MatrixQuery;
  setMetric: (m: MatrixMetric) => void;
  setMonths: (m: MatrixMonths) => void;
  setBranchId: (id: string | undefined) => void;
}

/** Matrix controls live in the URL: `?metric=&months=&branchId=` (defaults score, 12, all). */
export function useMatrixParams(): MatrixParams {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const branchId = params.get("branchId") || undefined;
  const query: MatrixQuery = {
    metric: metricOf(params.get("metric")),
    months: monthsOf(params.get("months")),
    ...(branchId ? { branchId } : {}),
  };
  const put = (key: string, value: string | undefined) => {
    const p = new URLSearchParams(params.toString());
    if (value === undefined) p.delete(key);
    else p.set(key, value);
    const qs = p.toString();
    router.replace(qs === "" ? pathname : `${pathname}?${qs}`);
  };
  return {
    query,
    setMetric: (m) => {
      put("metric", m);
    },
    setMonths: (m) => {
      put("months", String(m));
    },
    setBranchId: (id) => {
      put("branchId", id);
    },
  };
}
