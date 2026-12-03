import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import type {
  AnalyticsDashboardData,
  AnalyticsRange,
  ButtonStat,
  DeviceStat,
  PageStat,
  ReferrerStat,
  TimeSeriesPoint,
  VisitTimelineRow,
} from "./analytics-types";

function getRangeStartDate(range: AnalyticsRange, now: Date): Date | null {
  switch (range) {
    case "24h":
      return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    case "7d":
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case "30d":
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case "all":
      return null;
  }
}

function emptyDashboard(range: AnalyticsRange, tableReady: boolean): AnalyticsDashboardData {
  return {
    tableReady,
    range,
    summary: {
      totalVisits: 0,
      uniqueSessions: 0,
      totalClicks: 0,
      avgDurationMs: 0,
      avgClicksPerVisit: 0,
      uniqueButtonsClicked: 0,
    },
    series: [],
    topButtons: [],
    topPages: [],
    devices: [],
    referrers: [],
    recentVisits: [],
    availablePaths: [],
  };
}

function isMissingAnalyticsTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  return (
    err.code === "P2021" ||
    Boolean(err.message && err.message.includes("AnalyticsVisit"))
  );
}

function buildTimeSeriesBuckets(
  range: AnalyticsRange,
  now: Date,
  visits: { startedAt: Date }[],
  clicks: { clickedAt: Date }[]
): TimeSeriesPoint[] {
  const buckets: TimeSeriesPoint[] = [];
  const bucketMap = new Map<string, TimeSeriesPoint>();

  if (range === "24h") {
    const startHour = new Date(now);
    startHour.setMinutes(0, 0, 0);
    startHour.setHours(startHour.getHours() - 23);

    for (let i = 0; i < 24; i++) {
      const d = new Date(startHour.getTime() + i * 60 * 60 * 1000);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}T${String(d.getUTCHours()).padStart(2, "0")}`;
      const label = d.toLocaleTimeString("en-US", {
        hour: "numeric",
        hour12: true,
      });
      const point: TimeSeriesPoint = { key, label, visits: 0, clicks: 0 };
      buckets.push(point);
      bucketMap.set(key, point);
    }

    for (const v of visits) {
      const d = v.startedAt;
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}T${String(d.getUTCHours()).padStart(2, "0")}`;
      const b = bucketMap.get(key);
      if (b) b.visits++;
    }
    for (const c of clicks) {
      const d = c.clickedAt;
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}T${String(d.getUTCHours()).padStart(2, "0")}`;
      const b = bucketMap.get(key);
      if (b) b.clicks++;
    }
    return buckets;
  }

  const dayCount = range === "7d" ? 7 : 30;
  const startDay = new Date(now);
  startDay.setUTCHours(0, 0, 0, 0);
  startDay.setUTCDate(startDay.getUTCDate() - (dayCount - 1));

  for (let i = 0; i < dayCount; i++) {
    const d = new Date(startDay.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const point: TimeSeriesPoint = { key, label, visits: 0, clicks: 0 };
    buckets.push(point);
    bucketMap.set(key, point);
  }

  for (const v of visits) {
    const key = v.startedAt.toISOString().slice(0, 10);
    const b = bucketMap.get(key);
    if (b) b.visits++;
  }
  for (const c of clicks) {
    const key = c.clickedAt.toISOString().slice(0, 10);
    const b = bucketMap.get(key);
    if (b) b.clicks++;
  }

  return buckets;
}

export async function getAnalyticsDashboardData(options?: {
  range?: AnalyticsRange;
  pathFilter?: string;
  search?: string;
}): Promise<AnalyticsDashboardData> {
  await requireAdmin();

  const range: AnalyticsRange = options?.range ?? "7d";
  const pathFilter = options?.pathFilter?.trim() || "";
  const search = options?.search?.trim().toLowerCase() || "";
  const now = new Date();
  const startDate = getRangeStartDate(range, now);

  try {
    const visitWhere = {
      ...(startDate ? { startedAt: { gte: startDate } } : {}),
      ...(pathFilter && pathFilter !== "all" ? { path: pathFilter } : {}),
    };

    const clickWhere = {
      ...(startDate ? { clickedAt: { gte: startDate } } : {}),
      ...(pathFilter && pathFilter !== "all"
        ? {
            OR: [
              { path: pathFilter },
              { path: { startsWith: `${pathFilter}#` } },
            ],
          }
        : {}),
    };

    const [visits, clicks, distinctPaths] = await Promise.all([
      prisma.analyticsVisit.findMany({
        where: visitWhere,
        orderBy: { startedAt: "desc" },
        take: 1500,
        include: {
          clicks: {
            orderBy: { clickedAt: "asc" },
          },
        },
      }),
      prisma.analyticsClick.findMany({
        where: clickWhere,
        orderBy: { clickedAt: "desc" },
        take: 5000,
      }),
      prisma.analyticsVisit.findMany({
        distinct: ["path"],
        select: { path: true },
        orderBy: { path: "asc" },
      }),
    ]);

    const totalVisits = visits.length;
    const uniqueSessions = new Set(visits.map((v) => v.sessionId)).size;
    const totalClicks = clicks.length;
    const durationSum = visits.reduce((acc, v) => acc + v.durationMs, 0);
    const avgDurationMs = totalVisits > 0 ? Math.round(durationSum / totalVisits) : 0;
    const avgClicksPerVisit =
      totalVisits > 0 ? Number((totalClicks / totalVisits).toFixed(2)) : 0;

    // Button aggregation
    const buttonAgg = new Map<
      string,
      {
        buttonKey: string;
        label: string;
        section: string | null;
        elementType: string;
        clicks: number;
        sessions: Set<string>;
        lastClickedAt: Date;
      }
    >();

    for (const click of clicks) {
      const existing = buttonAgg.get(click.buttonKey);
      if (!existing) {
        buttonAgg.set(click.buttonKey, {
          buttonKey: click.buttonKey,
          label: click.label,
          section: click.section,
          elementType: click.elementType,
          clicks: 1,
          sessions: new Set([click.sessionId]),
          lastClickedAt: click.clickedAt,
        });
      } else {
        existing.clicks += 1;
        existing.sessions.add(click.sessionId);
        if (click.clickedAt > existing.lastClickedAt) {
          existing.lastClickedAt = click.clickedAt;
          existing.label = click.label;
        }
      }
    }

    const topButtons: ButtonStat[] = Array.from(buttonAgg.values())
      .sort((a, b) => b.clicks - a.clicks)
      .map((item) => ({
        buttonKey: item.buttonKey,
        label: item.label,
        section: item.section,
        elementType: item.elementType,
        clicks: item.clicks,
        uniqueSessions: item.sessions.size,
        sharePct:
          totalClicks > 0 ? Math.round((item.clicks / totalClicks) * 100) : 0,
        lastClickedAt: item.lastClickedAt.toISOString(),
      }));

    // Pages aggregation
    const pageAgg = new Map<
      string,
      { visits: number; clicks: number; totalDuration: number }
    >();
    for (const v of visits) {
      const cur = pageAgg.get(v.path) ?? {
        visits: 0,
        clicks: 0,
        totalDuration: 0,
      };
      cur.visits += 1;
      cur.clicks += v.clicks.length || v.clickCount;
      cur.totalDuration += v.durationMs;
      pageAgg.set(v.path, cur);
    }

    const topPages: PageStat[] = Array.from(pageAgg.entries())
      .map(([path, stats]) => ({
        path,
        visits: stats.visits,
        clicks: stats.clicks,
        avgDurationMs:
          stats.visits > 0 ? Math.round(stats.totalDuration / stats.visits) : 0,
      }))
      .sort((a, b) => b.visits - a.visits);

    // Device aggregation
    const deviceAgg = new Map<string, number>();
    for (const v of visits) {
      deviceAgg.set(v.deviceType, (deviceAgg.get(v.deviceType) ?? 0) + 1);
    }
    const devices: DeviceStat[] = Array.from(deviceAgg.entries())
      .map(([deviceType, count]) => ({
        deviceType,
        visits: count,
        sharePct: totalVisits > 0 ? Math.round((count / totalVisits) * 100) : 0,
      }))
      .sort((a, b) => b.visits - a.visits);

    // Referrer aggregation
    const refAgg = new Map<string, number>();
    for (const v of visits) {
      const key = v.referrer || "Direct";
      refAgg.set(key, (refAgg.get(key) ?? 0) + 1);
    }
    const referrers: ReferrerStat[] = Array.from(refAgg.entries())
      .map(([referrer, count]) => ({ referrer, visits: count }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 10);

    // Recent visits timeline (filtered by optional search query)
    const filteredVisits = search
      ? visits.filter((v) => {
          if (v.path.toLowerCase().includes(search)) return true;
          if ((v.referrer || "direct").toLowerCase().includes(search)) return true;
          if (v.deviceType.toLowerCase().includes(search)) return true;
          return v.clicks.some(
            (c) =>
              c.label.toLowerCase().includes(search) ||
              c.buttonKey.toLowerCase().includes(search) ||
              (c.section || "").toLowerCase().includes(search)
          );
        })
      : visits;

    const recentVisits: VisitTimelineRow[] = filteredVisits.slice(0, 100).map((v) => ({
      id: v.id,
      sessionId: v.sessionId,
      path: v.path,
      referrer: v.referrer,
      deviceType: v.deviceType,
      viewport: v.viewport,
      durationMs: v.durationMs,
      clickCount: v.clicks.length || v.clickCount,
      startedAt: v.startedAt.toISOString(),
      lastActiveAt: v.lastActiveAt.toISOString(),
      clicks: v.clicks.map((c) => ({
        id: c.id,
        buttonKey: c.buttonKey,
        label: c.label,
        section: c.section,
        elementType: c.elementType,
        targetHref: c.targetHref,
        path: c.path,
        clickedAt: c.clickedAt.toISOString(),
      })),
    }));

    return {
      tableReady: true,
      range,
      summary: {
        totalVisits,
        uniqueSessions,
        totalClicks,
        avgDurationMs,
        avgClicksPerVisit,
        uniqueButtonsClicked: topButtons.length,
      },
      series: buildTimeSeriesBuckets(range, now, visits, clicks),
      topButtons,
      topPages,
      devices,
      referrers,
      recentVisits,
      availablePaths: distinctPaths.map((p) => p.path),
    };
  } catch (error) {
    if (isMissingAnalyticsTableError(error)) {
      return emptyDashboard(range, false);
    }
    console.error("Failed to query analytics dashboard:", error);
    return emptyDashboard(range, false);
  }
}

export async function getOverviewAnalyticsSnapshot() {
  await requireAdmin();

  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  try {
    const [visits7d, clicks7d, recentVisits] = await Promise.all([
      prisma.analyticsVisit.findMany({
        where: { startedAt: { gte: sevenDaysAgo } },
        select: { id: true, sessionId: true, path: true, startedAt: true },
        orderBy: { startedAt: "desc" },
      }),
      prisma.analyticsClick.findMany({
        where: { clickedAt: { gte: sevenDaysAgo } },
        select: {
          buttonKey: true,
          label: true,
          section: true,
          clickedAt: true,
        },
        orderBy: { clickedAt: "desc" },
      }),
      prisma.analyticsVisit.findMany({
        take: 6,
        orderBy: { startedAt: "desc" },
        include: {
          clicks: {
            orderBy: { clickedAt: "asc" },
            take: 6,
          },
        },
      }),
    ]);

    const buttonCounts = new Map<
      string,
      { buttonKey: string; label: string; section: string | null; count: number }
    >();
    for (const c of clicks7d) {
      const existing = buttonCounts.get(c.buttonKey);
      if (existing) {
        existing.count++;
      } else {
        buttonCounts.set(c.buttonKey, {
          buttonKey: c.buttonKey,
          label: c.label,
          section: c.section,
          count: 1,
        });
      }
    }

    const topButtons = Array.from(buttonCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      tableReady: true,
      visits7d: visits7d.length,
      uniqueVisitors7d: new Set(visits7d.map((v) => v.sessionId)).size,
      clicks7d: clicks7d.length,
      series: buildTimeSeriesBuckets("7d", now, visits7d, clicks7d),
      topButtons,
      recentVisits: recentVisits.map((v) => ({
        id: v.id,
        path: v.path,
        deviceType: v.deviceType,
        durationMs: v.durationMs,
        startedAt: v.startedAt.toISOString(),
        clicks: v.clicks.map((c) => ({
          id: c.id,
          label: c.label,
          buttonKey: c.buttonKey,
        })),
      })),
    };
  } catch (error) {
    if (isMissingAnalyticsTableError(error)) {
      return {
        tableReady: false,
        visits7d: 0,
        uniqueVisitors7d: 0,
        clicks7d: 0,
        series: [] as TimeSeriesPoint[],
        topButtons: [] as {
          buttonKey: string;
          label: string;
          section: string | null;
          count: number;
        }[],
        recentVisits: [] as {
          id: string;
          path: string;
          deviceType: string;
          durationMs: number;
          startedAt: string;
          clicks: { id: string; label: string; buttonKey: string }[];
        }[],
      };
    }
    console.error("Failed to fetch analytics overview snapshot:", error);
    return {
      tableReady: false,
      visits7d: 0,
      uniqueVisitors7d: 0,
      clicks7d: 0,
      series: [],
      topButtons: [],
      recentVisits: [],
    };
  }
}
