import { formatISTDate } from "@/domain/time";

/** "8 Sep" or "8 Sep 2026"; newer ICU data writes "Sept", the report uses three letters. */
export function shortDate(d: string, year = false): string {
  return formatISTDate(d, { year }).replace("Sept", "Sep");
}
