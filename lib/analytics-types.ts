export type AnalyticsDeviceType = "desktop" | "mobile" | "tablet";
export type AnalyticsElementType = "button" | "link" | "interactive" | "control";
export type AnalyticsRange = "24h" | "7d" | "30d" | "all";

export interface AnalyticsVisitEvent {
  type: "visit";
  visitId: string;
  sessionId: string;
  path: string;
  referrer?: string | null;
  deviceType: AnalyticsDeviceType;
  viewport?: string | null;
  timestamp: number;
}

export interface AnalyticsClickEvent {
  type: "click";
  visitId: string;
  sessionId: string;
  path: string;
  section?: string | null;
  elementType: AnalyticsElementType;
  buttonKey: string;
  label: string;
  targetHref?: string | null;
  timestamp: number;
}

export interface AnalyticsDurationEvent {
  type: "duration";
  visitId: string;
  sessionId: string;
  path: string;
  durationMs: number;
  timestamp: number;
}

export type AnalyticsPayloadEvent =
  | AnalyticsVisitEvent
  | AnalyticsClickEvent
  | AnalyticsDurationEvent;

export interface AnalyticsCollectPayload {
  events: AnalyticsPayloadEvent[];
}

export interface ButtonStat {
  buttonKey: string;
  label: string;
  section: string | null;
  elementType: string;
  clicks: number;
  uniqueSessions: number;
  sharePct: number;
  lastClickedAt: string;
}

export interface PageStat {
  path: string;
  visits: number;
  clicks: number;
  avgDurationMs: number;
}

export interface ReferrerStat {
  referrer: string;
  visits: number;
}

export interface DeviceStat {
  deviceType: string;
  visits: number;
  sharePct: number;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  visits: number;
  clicks: number;
}

export interface VisitClickItem {
  id: string;
  buttonKey: string;
  label: string;
  section: string | null;
  elementType: string;
  targetHref: string | null;
  path: string;
  clickedAt: string;
}

export interface VisitTimelineRow {
  id: string;
  sessionId: string;
  path: string;
  referrer: string | null;
  deviceType: string;
  viewport: string | null;
  durationMs: number;
  clickCount: number;
  startedAt: string;
  lastActiveAt: string;
  clicks: VisitClickItem[];
}

export interface AnalyticsDashboardData {
  tableReady: boolean;
  range: AnalyticsRange;
  summary: {
    totalVisits: number;
    uniqueSessions: number;
    totalClicks: number;
    avgDurationMs: number;
    avgClicksPerVisit: number;
    uniqueButtonsClicked: number;
  };
  series: TimeSeriesPoint[];
  topButtons: ButtonStat[];
  topPages: PageStat[];
  devices: DeviceStat[];
  referrers: ReferrerStat[];
  recentVisits: VisitTimelineRow[];
  availablePaths: string[];
}

export function slugifyButtonKey(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

export function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
}
