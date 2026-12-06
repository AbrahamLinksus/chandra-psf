import "server-only";
import { z } from "zod";
import type { AnalyticsRepo } from "@/data/access";
import { filtersArg, idArg } from "./args";
import type { MatrixMetric } from "@/domain/reportTypes";
import type { RpcTable } from "./types";

const analyticsFiltersArg = filtersArg.extend({ branchId: z.string().max(100).optional() });
const optionsArg = z.object({ branchId: z.string().max(100).optional() });
/** `getFilterOptions(undefined)` travels as `[null]` in JSON: treat null as "no options". */
const maybeOptions = optionsArg.nullable().transform((v) => v ?? undefined);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const periodArg = z.union([
  z.object({ preset: z.enum(["7d", "30d", "90d", "365d"]) }).strict(),
  z.object({ from: isoDate, to: isoDate }).strict(),
]);
const METRICS = [
  "score",
  "avgBehaviour",
  "onTimePercent",
  "avgSatisfaction",
  "linksSent",
  "responses",
  "responseRate",
  "lowRatings",
  "callbacks",
  "alertsRaised",
  "alertsResolved",
  "category1",
  "category2",
  "category3",
  "category4",
  "category5",
] as const satisfies readonly MatrixMetric[];
const matrixArg = z
  .object({
    months: z.union([z.literal(6), z.literal(12), z.literal(24)]),
    metric: z.enum(METRICS),
    branchId: z.string().max(100).optional(),
  })
  .strict();

export const analyticsRpc = {
  getAnalytics: { kind: "read", access: "staff", input: z.tuple([analyticsFiltersArg]) },
  getFilterOptions: {
    kind: "read",
    access: "staff",
    input: z.union([z.tuple([maybeOptions]), z.tuple([])]),
  },
  getAdvisorReport: { kind: "read", access: "staff", input: z.tuple([idArg, periodArg]) },
  getAdvisorMatrix: { kind: "read", access: "staff", input: z.tuple([matrixArg]) },
} satisfies RpcTable<AnalyticsRepo>;
