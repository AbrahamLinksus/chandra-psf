"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Suspense } from "react";
import { BlockCard } from "@/components/shared/categories/BlockCard";
import { CategoryCardGrid } from "@/components/shared/categories/CategoryCardGrid";
import { Button } from "@/components/ui/button";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import type { AdvisorReport } from "@/domain/reportTypes";
import { advisorReportHref } from "@/lib/advisorReportHref";
import { PrintReport } from "../print/PrintReport";
import { toPrintable } from "../print/printRows";
import { AdvisorTrendChart } from "./AdvisorTrendChart";
import { FlaggedList } from "./FlaggedList";
import { HeadlineNumbers } from "./HeadlineNumbers";
import { PeriodPicker } from "./PeriodPicker";
import { ReportHeader } from "./ReportHeader";
import { ReportNotFound } from "./ReportNotFound";
import { useAdvisorReport } from "./useAdvisorReport";
import { useReportPeriod } from "./useReportPeriod";

const NO_RESPONSES = "No responses in this period";

function ReportBody({ report }: { report: AdvisorReport }) {
  const n = report.volume.responses.value ?? 0;
  const empty = n === 0;
  return (
    <>
      <HeadlineNumbers report={report} />
      <BlockCard title="Trend">
        {empty ? <NoResponses /> : <AdvisorTrendChart trend={report.trend} />}
      </BlockCard>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <BlockCard title="Category scores">
          {empty ? (
            <NoResponses />
          ) : (
            <CategoryCardGrid scores={report.categoryScores} responseCount={n} />
          )}
        </BlockCard>
        <BlockCard title="Low ratings and callbacks">
          {empty ? (
            <NoResponses />
          ) : (
            <FlaggedList flagged={report.flagged} total={report.flaggedTotal} />
          )}
        </BlockCard>
      </div>
    </>
  );
}

function NoResponses() {
  return <p className="py-6 text-center text-sm text-muted-foreground">{NO_RESPONSES}</p>;
}

function ReportContent({ advisorId }: { advisorId: string }) {
  const router = useRouter();
  const search = useSearchParams().toString();
  const queryClient = useQueryClient();
  const period = useReportPeriod();
  const { data, error, isLoading } = useAdvisorReport(advisorId, period.input);
  if (error?.code === "NOT_FOUND") return <ReportNotFound />;
  const pick = (id: string) => {
    const base = advisorReportHref(id);
    router.push(search === "" ? base : `${base}?${search}`);
  };
  return (
    <>
      <div className="grid min-w-0 gap-4 print:hidden">
        <ReportHeader advisor={data?.advisor} advisorId={advisorId} onPick={pick} />
        <PeriodPicker state={period} />
        {error !== undefined && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-danger">
            <p>{error.code === "FORBIDDEN" ? "Not allowed" : error.message}</p>
            {error.code !== "FORBIDDEN" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void queryClient.invalidateQueries({ queryKey: ["analytics", "advisorReport"] });
                }}
              >
                Retry
              </Button>
            )}
          </div>
        )}
        {isLoading && <PageSkeleton />}
        {data !== undefined && <ReportBody report={data} />}
      </div>
      {data !== undefined && <PrintReport report={toPrintable(data)} />}
    </>
  );
}

export function AdvisorReportScreen({ advisorId }: { advisorId: string }) {
  return (
    <main className="mx-auto grid max-w-screen-2xl grid-cols-1 gap-4 p-4 sm:p-6 print:p-0">
      <Suspense fallback={<PageSkeleton />}>
        <ReportContent advisorId={advisorId} />
      </Suspense>
    </main>
  );
}
