"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { ChooseAdvisor } from "./ChooseAdvisor";
import { MatrixView } from "./MatrixView";
import { ReportTabs } from "./ReportTabs";

function Tabs() {
  const tab = useSearchParams().get("tab") === "report" ? "report" : "matrix";
  return (
    <>
      <ReportTabs active={tab} />
      {tab === "report" ? <ChooseAdvisor /> : <MatrixView />}
    </>
  );
}

/** /admin/reports/advisors: the Matrix tab, or `?tab=report` to choose an advisor. */
export function AdvisorReportsScreen() {
  return (
    <main className="mx-auto grid max-w-screen-2xl grid-cols-1 gap-4 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">Advisor reports</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Tabs />
      </Suspense>
    </main>
  );
}
