import type { Granularity, TrendBucket } from "@/domain/reportTypes";
import { shortDate } from "../shared/dateLabels";

/** "7 Nov" (day), "8-13 Sep" or "30 Nov - 6 Dec" (week, clipped as in the period), "Dec 2026" (month). */
export function bucketLabel(b: Pick<TrendBucket, "from" | "to">, g: Granularity): string {
  if (g === "day") return shortDate(b.from);
  if (g === "month") return shortDate(b.from, true).split(" ").slice(1).join(" ");
  const [fromDay, fromMonth] = shortDate(b.from).split(" ");
  const to = shortDate(b.to);
  return to.endsWith(` ${fromMonth ?? ""}`)
    ? `${fromDay ?? ""}–${to}`
    : `${shortDate(b.from)} – ${to}`;
}
