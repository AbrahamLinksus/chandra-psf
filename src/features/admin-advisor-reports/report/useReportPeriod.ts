"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { resolvePeriod, PERIOD_MESSAGES } from "@/domain/metrics/period";
import type { PeriodInput, ResolvedPeriod } from "@/domain/reportTypes";
import { istDateOf } from "@/domain/time";
import { periodQuery } from "@/lib/advisorReportHref";
import { DEFAULT_PRESET, periodFromParams } from "../shared/periodUrl";

export interface ReportPeriodState {
  /** What the report is requested for: always valid, so a bad range never causes a request. */
  input: PeriodInput;
  resolved: ResolvedPeriod;
  today: string;
  /** Message when the address holds a range that can't be used (the default period is shown). */
  urlProblem: string | null;
  setPreset: (preset: PeriodInput) => void;
  /** Checks the range first; returns the message (no change, no request) or null when applied. */
  setCustom: (from: string, to: string) => string | null;
}

function fallback(today: string): ResolvedPeriod {
  const r = resolvePeriod({ preset: DEFAULT_PRESET }, today);
  if (!r.ok) throw new Error("default period must resolve");
  return r.period;
}

/** The report period, kept in the URL (?period= or ?from=&to=). Needs a <Suspense> boundary. */
export function useReportPeriod(): ReportPeriodState {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const query = params.toString();
  const today = istDateOf(new Date());
  const requested = useMemo(() => periodFromParams(new URLSearchParams(query)), [query]);
  const checked = resolvePeriod(requested, today);
  const go = (p: PeriodInput) => {
    router.replace(`${pathname}${periodQuery(p)}`);
  };
  return {
    input: checked.ok ? requested : { preset: DEFAULT_PRESET },
    resolved: checked.ok ? checked.period : fallback(today),
    today,
    urlProblem: checked.ok ? null : PERIOD_MESSAGES[checked.problem].message,
    setPreset: go,
    setCustom: (from, to) => {
      const r = resolvePeriod({ from, to }, today);
      if (!r.ok) return PERIOD_MESSAGES[r.problem].message;
      go({ from, to });
      return null;
    },
  };
}
