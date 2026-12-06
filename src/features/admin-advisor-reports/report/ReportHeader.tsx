"use client";

import { PrinterIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdvisorInfo } from "@/domain/reportTypes";
import { AdvisorPicker } from "../shared/AdvisorPicker";
import { useAdvisorOptions } from "../shared/useAdvisorOptions";

/** Name, branch, "Inactive" tag, advisor picker and the Print button (print layout: T-49). */
export function ReportHeader({
  advisor,
  advisorId,
  onPick,
}: {
  advisor: AdvisorInfo | undefined;
  advisorId: string;
  onPick: (advisorId: string) => void;
}) {
  const { advisors } = useAdvisorOptions();
  return (
    <header className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold">{advisor?.name ?? "Advisor report"}</h1>
          {advisor && <span className="text-muted-foreground">· {advisor.branchName}</span>}
          {advisor?.active === false && <Badge variant="secondary">Inactive</Badge>}
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          data-testid="print-report"
          onClick={() => {
            window.print();
          }}
        >
          <PrinterIcon aria-hidden /> Print
        </Button>
      </div>
      {advisors.length > 0 && (
        <AdvisorPicker advisors={advisors} value={advisorId} onChange={onPick} />
      )}
    </header>
  );
}
