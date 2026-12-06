import type { Advisor, Branch, Filters, JobCard, OverviewData } from "@/domain/types";
import type {
  AdvisorMatrix,
  AdvisorReport,
  MatrixQuery,
  PeriodInput,
} from "@/domain/reportTypes";
import type { Result } from "../result";

export interface FilterOptions {
  models: string[];
  advisors: Advisor[];
  vehicleTypes: JobCard["vehicleType"][];
  /** Main admin only; absent for a branch admin (no Branch filter is shown). */
  branches?: Branch[];
}

/** `branchId` narrows only for a main admin; a branch admin always gets their own branch. */
export interface AnalyticsFilters extends Filters {
  branchId?: string;
}

export interface AnalyticsRepo {
  getAnalytics(f: AnalyticsFilters): Promise<Result<OverviewData>>;
  getFilterOptions(f?: { branchId?: string }): Promise<Result<FilterOptions>>;
  /** One advisor's report; another branch's or an unknown advisor is NOT_FOUND (S-34). */
  getAdvisorReport(advisorId: string, period: PeriodInput): Promise<Result<AdvisorReport>>;
  /** Advisors x calendar months for one metric; a branch admin always gets their own branch. */
  getAdvisorMatrix(q: MatrixQuery): Promise<Result<AdvisorMatrix>>;
}
