import { requireAdminOrRedirect } from "@/lib/admin-auth";
import { getAnalyticsDashboardData } from "@/lib/analytics-queries";
import AnalyticsClient from "./client";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requireAdminOrRedirect();
  const initialData = await getAnalyticsDashboardData({ range: "7d" });

  return <AnalyticsClient initialData={initialData} />;
}
