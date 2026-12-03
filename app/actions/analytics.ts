"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { getAnalyticsDashboardData } from "@/lib/analytics-queries";
import type { AnalyticsRange } from "@/lib/analytics-types";
import { revalidatePath } from "next/cache";

export async function fetchAnalyticsDashboardAction(params: {
  range: AnalyticsRange;
  pathFilter?: string;
  search?: string;
}) {
  await requireAdmin();
  return getAnalyticsDashboardData(params);
}

export async function clearAnalyticsAction(scope: "older_than_30d" | "all") {
  await requireAdmin();

  try {
    if (scope === "all") {
      await prisma.analyticsVisit.deleteMany({});
    } else {
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      await prisma.analyticsVisit.deleteMany({
        where: { startedAt: { lt: cutoff } },
      });
    }
    revalidatePath("/admin");
    revalidatePath("/admin/analytics");
    return { success: true as const };
  } catch (error) {
    console.error("Failed to clear analytics:", error);
    return { success: false as const, error: "Failed to clear analytics data" };
  }
}
