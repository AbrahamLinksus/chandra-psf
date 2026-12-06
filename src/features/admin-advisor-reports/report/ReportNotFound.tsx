import Link from "next/link";
import { UserXIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";

/** Unknown and out-of-scope advisors look the same (no existence leak, S-34). */
export function ReportNotFound() {
  return (
    <div className="rounded-2xl border bg-card shadow-sm">
      <EmptyState icon={UserXIcon} title="Not found" hint="Advisor not found." />
      <p className="pb-6 text-center text-sm">
        <Link href="/admin/reports/advisors" className="text-primary underline">
          Back to Advisor reports
        </Link>
      </p>
    </div>
  );
}
