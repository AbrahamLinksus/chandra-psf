import Link from "next/link";
import { cn } from "@/lib/utils";

export type ReportTab = "matrix" | "report";

const TABS: { id: ReportTab; label: string; href: string }[] = [
  { id: "matrix", label: "Matrix", href: "/admin/reports/advisors" },
  { id: "report", label: "Advisor report", href: "/admin/reports/advisors?tab=report" },
];

/** The two views of the Advisor reports page, as links. */
export function ReportTabs({ active }: { active: ReportTab }) {
  return (
    <nav aria-label="Advisor reports views" className="flex overflow-hidden rounded-xl border">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          aria-current={t.id === active ? "page" : undefined}
          className={cn(
            "flex min-h-11 flex-1 items-center justify-center px-3 text-sm",
            t.id === active ? "bg-primary font-semibold text-primary-foreground" : "bg-card",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
