"use client";

import { useRouter } from "next/navigation";
import { advisorReportHref } from "@/lib/advisorReportHref";
import { AdvisorPicker } from "../shared/AdvisorPicker";
import { useAdvisorOptions } from "../shared/useAdvisorOptions";

/** The "Advisor report" tab without an advisor: pick one to open the report. */
export function ChooseAdvisor() {
  const router = useRouter();
  const { advisors, isLoading } = useAdvisorOptions();
  return (
    <section className="grid max-w-md gap-3">
      <h2 className="text-lg font-semibold">Choose an advisor</h2>
      {!isLoading && advisors.length === 0 ? (
        <p className="text-sm text-muted-foreground">No advisors yet.</p>
      ) : (
        <AdvisorPicker
          advisors={advisors}
          value={undefined}
          onChange={(id) => {
            router.push(advisorReportHref(id));
          }}
        />
      )}
    </section>
  );
}
