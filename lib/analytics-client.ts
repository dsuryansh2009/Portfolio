"use client";

import type {
  AnalyticsDeviceType,
  AnalyticsElementType,
  AnalyticsPayloadEvent,
} from "./analytics-types";
import { clampText, slugifyButtonKey } from "./analytics-types";

interface FetchLaterResultLike {
  readonly activated: boolean;
}

type FetchLaterFn = (
  input: RequestInfo | URL,
  init?: RequestInit & { activateAfter?: number }
) => FetchLaterResultLike;

declare global {
  var fetchLater: FetchLaterFn | undefined;
}

const ANALYTICS_ENDPOINT = "/api/analytics/collect";
const BATCH_WINDOW_MS = 4000;
const MAX_QUEUE_SIZE = 50;
const MAX_PAYLOAD_BYTES = 48 * 1024;
const SESSION_STORAGE_KEY = "ds_analytics_sid";

let polyfillInstalled = false;
let eventQueue: AnalyticsPayloadEvent[] = [];
let fetchLaterResult: FetchLaterResultLike | null = null;
let fetchLaterController: AbortController | null = null;
let activeVisitId: string | null = null;
let activeVisitStartedAt = 0;
let activeVisitPath = "/";

/**
 * Installs a spec-aligned fetchLater() fallback when the browser lacks native support.
 */
export function ensureFetchLaterPolyfill(): void {
  if (typeof window === "undefined" || polyfillInstalled) return;
  polyfillInstalled = true;

  if (typeof globalThis.fetchLater === "function") {
    return;
  }

  globalThis.fetchLater = function fetchLaterPolyfill(
    url: RequestInfo | URL,
    init: RequestInit & { activateAfter?: number } = {}
  ): FetchLaterResultLike {
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    let activated = false;

    const destroy = () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", sendNow);
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
        timeoutHandle = undefined;
      }
    };

    const sendNow = () => {
      if (activated) return;
      if (!(init.signal && init.signal.aborted)) {
        const targetUrl = typeof url === "string" ? url : url.toString();
        const method = (init.method ?? "GET").toUpperCase();

        if (
          "keepalive" in Request.prototype ||
          method !== "POST" ||
          init.headers
        ) {
          fetch(targetUrl, { ...init, keepalive: true }).catch(() => {});
          activated = true;
        } else if (typeof navigator.sendBeacon === "function") {
          activated = navigator.sendBeacon(
            targetUrl,
            (init.body as BodyInit | null | undefined) ?? null
          );
        }
      }
      destroy();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        sendNow();
      }
    };

    if (document.visibilityState === "hidden") {
      queueMicrotask(sendNow);
    } else {
      document.addEventListener("visibilitychange", handleVisibilityChange);
      window.addEventListener("pagehide", sendNow);

      if (typeof init.activateAfter === "number" && init.activateAfter >= 0) {
        timeoutHandle = setTimeout(sendNow, init.activateAfter);
      }
    }

    if (init.signal) {
      if (init.signal.aborted) {
        destroy();
      } else {
        init.signal.addEventListener("abort", destroy, { once: true });
      }
    }

    return {
      get activated() {
        return activated;
      },
    };
  };
}

export function getAnalyticsSessionId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) return existing;
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `s-${Date.now()}`;
  }
}

export function detectDeviceType(): AnalyticsDeviceType {
  if (typeof window === "undefined") return "desktop";
  const width = window.innerWidth;
  const isCoarse =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  if (width < 768) return "mobile";
  if (width < 1024 && isCoarse) return "tablet";
  return "desktop";
}

export function sanitizeReferrer(rawReferrer: string): string | null {
  if (!rawReferrer) return null;
  try {
    const parsed = new URL(rawReferrer);
    if (typeof window !== "undefined" && parsed.origin === window.location.origin) {
      return null;
    }
    return clampText(parsed.hostname.replace(/^www\./, ""), 120) || null;
  } catch {
    return null;
  }
}

export function sanitizeHref(rawHref: string | null): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (!trimmed || trimmed.startsWith("javascript:")) return null;
  if (trimmed.startsWith("mailto:")) {
    return "mailto:" + clampText(trimmed.slice(7).split("?")[0], 100);
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.origin === window.location.origin) {
      return clampText(`${parsed.pathname}${parsed.hash}`, 180) || "/";
    }
    const cleanPath = parsed.pathname === "/" ? "" : parsed.pathname;
    return clampText(`${parsed.origin}${cleanPath}`, 180);
  } catch {
    return clampText(trimmed.split("?")[0], 180) || null;
  }
}

function scheduleBatchBeacon(activateAfter?: number): void {
  if (typeof window === "undefined" || eventQueue.length === 0) return;
  ensureFetchLaterPolyfill();

  if (fetchLaterController) {
    fetchLaterController.abort();
  }
  fetchLaterController = new AbortController();

  let body = JSON.stringify({ events: eventQueue });
  while (body.length > MAX_PAYLOAD_BYTES && eventQueue.length > 1) {
    eventQueue.shift();
    body = JSON.stringify({ events: eventQueue });
  }

  try {
    const fn = globalThis.fetchLater;
    if (!fn) return;
    fetchLaterResult = fn(ANALYTICS_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal: fetchLaterController.signal,
      ...(typeof activateAfter === "number" ? { activateAfter } : {}),
    });
  } catch {
    // Ignore quota or transient scheduling errors so analytics never affects UX
  }
}

function enqueueEvent(
  event: AnalyticsPayloadEvent,
  options: { activateAfter?: number; replaceDurationForVisitId?: string } = {}
): void {
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith("/admin")) return;

  if (fetchLaterResult?.activated || eventQueue.length >= MAX_QUEUE_SIZE) {
    fetchLaterController = null;
    fetchLaterResult = null;
    eventQueue = [];
  }

  if (options.replaceDurationForVisitId && event.type === "duration") {
    const existingIdx = eventQueue.findIndex(
      (item) =>
        item.type === "duration" &&
        item.visitId === options.replaceDurationForVisitId
    );
    if (existingIdx >= 0) {
      eventQueue[existingIdx] = event;
    } else {
      eventQueue.push(event);
    }
  } else {
    eventQueue.push(event);
  }

  const hasUrgentEvents = eventQueue.some((item) => item.type !== "duration");
  scheduleBatchBeacon(
    hasUrgentEvents
      ? options.activateAfter ?? BATCH_WINDOW_MS
      : options.activateAfter
  );
}

export function startVisitTracking(path: string): string | null {
  if (typeof window === "undefined") return null;
  if (path.startsWith("/admin")) {
    activeVisitId = null;
    return null;
  }

  if (activeVisitId && activeVisitStartedAt > 0) {
    const elapsed = Math.min(
      Math.max(0, Math.round(performance.now() - activeVisitStartedAt)),
      86_400_000
    );
    if (elapsed > 250) {
      enqueueEvent({
        type: "duration",
        visitId: activeVisitId,
        sessionId: getAnalyticsSessionId(),
        path: activeVisitPath,
        durationMs: elapsed,
        timestamp: Date.now(),
      });
    }
  }

  const visitId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  activeVisitId = visitId;
  activeVisitStartedAt = performance.now();
  activeVisitPath = clampText(path, 240) || "/";

  enqueueEvent(
    {
      type: "visit",
      visitId,
      sessionId: getAnalyticsSessionId(),
      path: activeVisitPath,
      referrer: sanitizeReferrer(document.referrer),
      deviceType: detectDeviceType(),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      timestamp: Date.now(),
    },
    { activateAfter: BATCH_WINDOW_MS }
  );

  return visitId;
}

export function queueSessionDurationHeartbeat(): void {
  if (typeof window === "undefined" || !activeVisitId || activeVisitStartedAt <= 0) {
    return;
  }
  if (activeVisitPath.startsWith("/admin")) return;
  if (document.visibilityState === "hidden") return;

  const elapsed = Math.min(
    Math.max(0, Math.round(performance.now() - activeVisitStartedAt)),
    86_400_000
  );

  enqueueEvent(
    {
      type: "duration",
      visitId: activeVisitId,
      sessionId: getAnalyticsSessionId(),
      path: activeVisitPath,
      durationMs: elapsed,
      timestamp: Date.now(),
    },
    {
      replaceDurationForVisitId: activeVisitId,
      // Omit activateAfter for passive duration updates so the browser sends once on leave
    }
  );
}

export interface TrackClickInput {
  buttonKey: string;
  label: string;
  section?: string | null;
  elementType?: AnalyticsElementType;
  targetHref?: string | null;
  path?: string;
}

export function trackSiteClick(input: TrackClickInput): void {
  if (typeof window === "undefined") return;
  const currentPath =
    input.path ?? `${window.location.pathname}${window.location.hash || ""}`;
  if (currentPath.startsWith("/admin")) return;

  if (!activeVisitId) {
    startVisitTracking(window.location.pathname || "/");
  }
  if (!activeVisitId) return;

  const label = clampText(input.label, 120) || "Unnamed button";
  const buttonKey =
    slugifyButtonKey(input.buttonKey) || slugifyButtonKey(label) || "button";

  enqueueEvent(
    {
      type: "click",
      visitId: activeVisitId,
      sessionId: getAnalyticsSessionId(),
      path: clampText(currentPath, 240) || "/",
      section: input.section ? clampText(input.section, 48) : null,
      elementType: input.elementType ?? "button",
      buttonKey,
      label,
      targetHref: input.targetHref ?? null,
      timestamp: Date.now(),
    },
    { activateAfter: BATCH_WINDOW_MS }
  );
}

export function extractInteractiveTargetMeta(
  rawTarget: EventTarget | null
): TrackClickInput | null {
  if (!(rawTarget instanceof Element)) return null;

  const el = rawTarget.closest<HTMLElement>(
    "[data-track], button, a[href], [role='button']"
  );
  if (!el) return null;
  if (el.closest("[data-track-ignore='true']")) return null;
  if (el instanceof HTMLButtonElement && el.disabled) return null;
  if (el.getAttribute("aria-disabled") === "true") return null;

  const isAnchor = el instanceof HTMLAnchorElement || el.tagName === "A";
  const elementType: AnalyticsElementType = el.dataset.trackType
    ? (el.dataset.trackType as AnalyticsElementType)
    : isAnchor
      ? "link"
      : el.tagName === "BUTTON" || el.getAttribute("role") === "button"
        ? "button"
        : "interactive";

  const explicitLabel = el.dataset.trackLabel;
  const ariaLabel = el.getAttribute("aria-label");
  const titleAttr = el.getAttribute("title");
  const textContent = el.textContent;

  const label =
    clampText(explicitLabel, 120) ||
    clampText(ariaLabel, 120) ||
    clampText(textContent, 120) ||
    clampText(titleAttr, 120) ||
    (isAnchor ? "Link" : "Button");

  const sectionEl = el.closest<HTMLElement>(
    "[data-track-section], section[id], footer, header, nav, [role='dialog']"
  );
  const rawSection =
    el.dataset.trackSection ||
    sectionEl?.dataset.trackSection ||
    sectionEl?.id ||
    sectionEl?.tagName.toLowerCase() ||
    null;

  const targetHref = isAnchor
    ? sanitizeHref(el.getAttribute("href"))
    : null;

  const buttonKey =
    el.dataset.track ||
    slugifyButtonKey(
      rawSection ? `${rawSection}-${label}` : label
    ) ||
    "interactive";

  return {
    buttonKey,
    label,
    section: rawSection ? clampText(rawSection, 48).toLowerCase() : null,
    elementType,
    targetHref,
  };
}
