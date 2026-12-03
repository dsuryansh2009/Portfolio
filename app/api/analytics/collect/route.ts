import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type {
  AnalyticsClickEvent,
  AnalyticsDurationEvent,
  AnalyticsPayloadEvent,
  AnalyticsVisitEvent,
} from "@/lib/analytics-types";
import { clampText, slugifyButtonKey } from "@/lib/analytics-types";

const MAX_EVENTS_PER_REQUEST = 60;
const MAX_DURATION_MS = 86_400_000;
const BOT_UA_PATTERN =
  /\b(bot|crawler|spider|slurp|bingpreview|facebookexternalhit|headlesschrome|lighthouse|pingdom|uptimerobot|curl|wget|python-requests)\b/i;

function isValidId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 6 &&
    value.length <= 100 &&
    /^[a-zA-Z0-9_-]+$/.test(value)
  );
}

function normalizePath(raw: unknown): string | null {
  const cleaned = clampText(raw, 240);
  if (!cleaned.startsWith("/")) return null;
  if (cleaned.startsWith("/admin") || cleaned.startsWith("/api")) return null;
  return cleaned;
}

function normalizeDeviceType(raw: unknown): string {
  if (raw === "mobile" || raw === "tablet" || raw === "desktop") return raw;
  return "desktop";
}

function normalizeElementType(raw: unknown): string {
  if (
    raw === "button" ||
    raw === "link" ||
    raw === "interactive" ||
    raw === "control"
  ) {
    return raw;
  }
  return "button";
}

export async function POST(request: Request) {
  const userAgent = request.headers.get("user-agent") || "";
  if (BOT_UA_PATTERN.test(userAgent)) {
    return new NextResponse(null, { status: 204 });
  }

  let body: { events?: unknown };
  try {
    const rawText = await request.text();
    if (!rawText || rawText.length > 64 * 1024) {
      return NextResponse.json({ error: "Payload too large" }, { status: 400 });
    }
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!Array.isArray(body?.events) || body.events.length === 0) {
    return new NextResponse(null, { status: 204 });
  }

  const events = body.events.slice(0, MAX_EVENTS_PER_REQUEST) as AnalyticsPayloadEvent[];

  const visitsMap = new Map<
    string,
    {
      id: string;
      sessionId: string;
      path: string;
      referrer: string | null;
      deviceType: string;
      viewport: string | null;
      durationMs: number;
    }
  >();

  const clicksToInsert: {
    visitId: string;
    sessionId: string;
    path: string;
    section: string | null;
    elementType: string;
    buttonKey: string;
    label: string;
    targetHref: string | null;
    clickedAt: Date;
  }[] = [];

  const durationUpdates = new Map<string, { sessionId: string; path: string; durationMs: number }>();

  for (const event of events) {
    if (!event || typeof event !== "object") continue;

    if (event.type === "visit") {
      const v = event as AnalyticsVisitEvent;
      const path = normalizePath(v.path);
      if (!path || !isValidId(v.visitId) || !isValidId(v.sessionId)) continue;

      visitsMap.set(v.visitId, {
        id: v.visitId,
        sessionId: v.sessionId,
        path,
        referrer: v.referrer ? clampText(v.referrer, 120) || null : null,
        deviceType: normalizeDeviceType(v.deviceType),
        viewport: v.viewport ? clampText(v.viewport, 24) || null : null,
        durationMs: 0,
      });
    } else if (event.type === "click") {
      const c = event as AnalyticsClickEvent;
      const path = normalizePath(c.path);
      if (!path || !isValidId(c.visitId) || !isValidId(c.sessionId)) continue;

      const label = clampText(c.label, 120);
      if (!label) continue;
      const buttonKey =
        slugifyButtonKey(c.buttonKey || "") || slugifyButtonKey(label) || "button";

      if (!visitsMap.has(c.visitId)) {
        visitsMap.set(c.visitId, {
          id: c.visitId,
          sessionId: c.sessionId,
          path: path.split("#")[0] || "/",
          referrer: null,
          deviceType: "desktop",
          viewport: null,
          durationMs: 0,
        });
      }

      const clickDate =
        typeof c.timestamp === "number" &&
        Number.isFinite(c.timestamp) &&
        c.timestamp > 1_600_000_000_000 &&
        c.timestamp < Date.now() + 60_000
          ? new Date(c.timestamp)
          : new Date();

      clicksToInsert.push({
        visitId: c.visitId,
        sessionId: c.sessionId,
        path,
        section: c.section ? clampText(c.section, 48).toLowerCase() || null : null,
        elementType: normalizeElementType(c.elementType),
        buttonKey,
        label,
        targetHref: c.targetHref ? clampText(c.targetHref, 180) || null : null,
        clickedAt: clickDate,
      });
    } else if (event.type === "duration") {
      const d = event as AnalyticsDurationEvent;
      const path = normalizePath(d.path);
      if (!path || !isValidId(d.visitId) || !isValidId(d.sessionId)) continue;
      const safeDuration =
        typeof d.durationMs === "number" && Number.isFinite(d.durationMs)
          ? Math.min(Math.max(0, Math.round(d.durationMs)), MAX_DURATION_MS)
          : 0;
      const prev = durationUpdates.get(d.visitId);
      if (!prev || safeDuration > prev.durationMs) {
        durationUpdates.set(d.visitId, {
          sessionId: d.sessionId,
          path: path.split("#")[0] || "/",
          durationMs: safeDuration,
        });
      }
    }
  }

  if (visitsMap.size === 0 && clicksToInsert.length === 0 && durationUpdates.size === 0) {
    return new NextResponse(null, { status: 204 });
  }

  try {
    const clickCountsByVisit = new Map<string, number>();
    for (const click of clicksToInsert) {
      clickCountsByVisit.set(
        click.visitId,
        (clickCountsByVisit.get(click.visitId) ?? 0) + 1
      );
    }

    for (const [visitId, d] of durationUpdates.entries()) {
      const existing = visitsMap.get(visitId);
      if (existing) {
        existing.durationMs = Math.max(existing.durationMs, d.durationMs);
      } else {
        visitsMap.set(visitId, {
          id: visitId,
          sessionId: d.sessionId,
          path: d.path,
          referrer: null,
          deviceType: "desktop",
          viewport: null,
          durationMs: d.durationMs,
        });
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const visit of visitsMap.values()) {
        const clicksIncrement = clickCountsByVisit.get(visit.id) ?? 0;
        const existingRecord = await tx.analyticsVisit.findUnique({
          where: { id: visit.id },
          select: { id: true, durationMs: true, viewport: true },
        });

        if (!existingRecord) {
          await tx.analyticsVisit.create({
            data: {
              id: visit.id,
              sessionId: visit.sessionId,
              path: visit.path,
              referrer: visit.referrer,
              deviceType: visit.deviceType,
              viewport: visit.viewport,
              durationMs: visit.durationMs,
              clickCount: clicksIncrement,
            },
          });
        } else {
          const shouldBackfillVisitMeta = !existingRecord.viewport && Boolean(visit.viewport);
          await tx.analyticsVisit.update({
            where: { id: visit.id },
            data: {
              ...(shouldBackfillVisitMeta
                ? {
                    path: visit.path,
                    referrer: visit.referrer,
                    deviceType: visit.deviceType,
                    viewport: visit.viewport,
                  }
                : {}),
              ...(visit.durationMs > existingRecord.durationMs
                ? { durationMs: visit.durationMs }
                : {}),
              ...(clicksIncrement > 0
                ? { clickCount: { increment: clicksIncrement } }
                : {}),
            },
          });
        }
      }

      if (clicksToInsert.length > 0) {
        await tx.analyticsClick.createMany({
          data: clicksToInsert,
        });
      }
    });

    return NextResponse.json({ ok: true }, { status: 202 });
  } catch (error) {
    console.error("Failed to record analytics events:", error);
    return NextResponse.json({ ok: false }, { status: 202 });
  }
}
