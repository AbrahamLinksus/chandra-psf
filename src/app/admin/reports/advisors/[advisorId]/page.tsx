import { AdvisorReportScreen } from "@/features/admin-advisor-reports/report/AdvisorReportScreen";

export default async function AdvisorReportPage({
  params,
}: {
  params: Promise<{ advisorId: string }>;
}) {
  const { advisorId } = await params;
  return <AdvisorReportScreen advisorId={advisorId} />;
}
