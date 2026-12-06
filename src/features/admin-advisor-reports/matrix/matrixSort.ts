import type { MatrixCell, MatrixRow } from "@/domain/reportTypes";

/** Column to sort by: the advisor name, the whole period, or a month by position. */
export type MatrixSortKey = "name" | "whole" | number;
export type MatrixSortDir = "asc" | "desc";
export interface MatrixSort {
  key: MatrixSortKey;
  dir: MatrixSortDir;
}

export const DEFAULT_SORT: MatrixSort = { key: "whole", dir: "desc" };

function cellOf(row: MatrixRow, key: Exclude<MatrixSortKey, "name">): MatrixCell | undefined {
  return key === "whole" ? row.whole : row.cells[key];
}

const byName = (a: MatrixRow, b: MatrixRow): number => a.name.localeCompare(b.name);

function compareCells(a: number | null, b: number | null, sign: number): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return sign * (a - b);
}

/** Sorted copy; empty cells always go last, ties by name. */
export function sortMatrix(rows: MatrixRow[], sort: MatrixSort): MatrixRow[] {
  const sign = sort.dir === "asc" ? 1 : -1;
  const key = sort.key;
  if (key === "name") return [...rows].sort((a, b) => sign * byName(a, b));
  const value = (r: MatrixRow) => cellOf(r, key)?.value ?? null;
  return [...rows].sort((a, b) => compareCells(value(a), value(b), sign) || byName(a, b));
}

/** Clicking the active column flips the direction; a new column starts high to low (name: A to Z). */
export function nextSort(current: MatrixSort, key: MatrixSortKey): MatrixSort {
  if (current.key === key) return { key, dir: current.dir === "desc" ? "asc" : "desc" };
  return { key, dir: key === "name" ? "asc" : "desc" };
}
