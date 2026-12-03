"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  ensureFetchLaterPolyfill,
  extractInteractiveTargetMeta,
  queueSessionDurationHeartbeat,
  startVisitTracking,
  trackSiteClick,
} from "@/lib/analytics-client";

export default function SiteAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    ensureFetchLaterPolyfill();
    startVisitTracking(pathname);

    const intervalId = window.setInterval(() => {
      queueSessionDurationHeartbeat();
    }, 15_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [pathname]);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    const handleClick = (event: MouseEvent) => {
      const meta = extractInteractiveTargetMeta(event.target);
      if (!meta) return;
      trackSiteClick(meta);
    };

    document.addEventListener("click", handleClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleClick, { capture: true });
    };
  }, [pathname]);

  return null;
}
