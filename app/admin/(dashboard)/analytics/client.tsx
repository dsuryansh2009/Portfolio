"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Laptop,
  MousePointerClick,
  RefreshCw,
  Search,
  Smartphone,
  Tablet,
  Trash2,
  Users,
} from "lucide-react";
import {
  clearAnalyticsAction,
  fetchAnalyticsDashboardAction,
} from "@/app/actions/analytics";
import type {
  AnalyticsDashboardData,
  AnalyticsRange,
  VisitTimelineRow,
} from "@/lib/analytics-types";
import {
  AdminModal,
  AdminPageHeader,
  ConfirmDialog,
  useAdminToast,
} from "@/components/admin/admin-ui";

function formatDuration(ms: number): string {
  if (!ms || ms < 1000) return "< 1s";
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  }
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function DeviceIcon({ deviceType }: { deviceType: string }) {
  if (deviceType === "mobile") {
    return <Smartphone size={14} className="text-white/60" aria-hidden="true" />;
  }
  if (deviceType === "tablet") {
    return <Tablet size={14} className="text-white/60" aria-hidden="true" />;
  }
  return <Laptop size={14} className="text-white/60" aria-hidden="true" />;
}

interface CommandEventLike extends Event {
  command?: string;
  source?: HTMLElement | null;
}

const VisitorActivityTable = memo(function VisitorActivityTable({
  visits,
  datasetKey,
  onInspectVisit,
}: {
  visits: VisitTimelineRow[];
  datasetKey: string;
  onInspectVisit: (visit: VisitTimelineRow) => void;
}) {
  const tableRef = useRef<HTMLTableElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const table = tableRef.current;
    const statusEl = statusRef.current;
    if (!table || !table.tHead || !table.tBodies[0]) return;

    const tbody = table.tBodies[0];
    const collator = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });

    const moveRow = Object.hasOwn(Element.prototype, "moveBefore")
      ? (row: HTMLTableRowElement) =>
          (tbody as unknown as { moveBefore: (n: Node, r: Node | null) => void }).moveBefore(
            row,
            null
          )
      : (row: HTMLTableRowElement) => tbody.append(row);

    const reorder = (orderedRows: HTMLTableRowElement[]) => {
      for (const row of orderedRows) {
        moveRow(row);
      }
    };

    const reorderWithTransition = (orderedRows: HTMLTableRowElement[]) => {
      const update = () => reorder(orderedRows);
      const scoped = table as unknown as {
        startViewTransition?: (cb: () => void) => void;
      };
      if (typeof scoped.startViewTransition === "function") {
        scoped.startViewTransition(update);
      } else if (typeof document.startViewTransition === "function") {
        document.startViewTransition(update);
      } else {
        update();
      }
    };

    const sortBy = (button: HTMLElement | null | undefined) => {
      if (!button || !table.tHead) return;
      const th = button.closest("th");
      if (!th) return;

      const direction =
        th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
      for (const header of table.tHead.rows[0].cells) {
        header.removeAttribute("aria-sort");
      }
      th.setAttribute("aria-sort", direction);

      const colIndex = th.cellIndex;
      const type = th.dataset.type ?? "text";
      const factor = direction === "ascending" ? 1 : -1;

      const rows = Array.from(tbody.rows);
      const keyed = rows.map((row) => {
        const cell = row.cells[colIndex];
        const raw = cell?.dataset.value ?? cell?.textContent?.trim() ?? "";
        return { row, raw };
      });

      keyed.sort((a, b) => {
        if (type === "number") {
          return factor * (Number(a.raw) - Number(b.raw));
        }
        return factor * collator.compare(a.raw, b.raw);
      });

      const orderedRows = keyed.map((k) => k.row);
      reorderWithTransition(orderedRows);

      if (statusEl) {
        statusEl.textContent = `Sorted by ${button.textContent?.trim() ?? "column"}, ${direction}, ${orderedRows.length} visits`;
      }
    };

    const handleCommand = (event: Event) => {
      const cmdEvent = event as CommandEventLike;
      if (cmdEvent.command === "--sort") {
        sortBy(cmdEvent.source);
      }
    };

    table.addEventListener("command", handleCommand);

    const fallbackCleanups: (() => void)[] = [];
    if (!("commandForElement" in HTMLButtonElement.prototype)) {
      const buttons = table.tHead.querySelectorAll<HTMLButtonElement>(
        'button[command="--sort"]'
      );
      for (const btn of buttons) {
        const onClick = () => sortBy(btn);
        btn.addEventListener("click", onClick);
        fallbackCleanups.push(() => btn.removeEventListener("click", onClick));
      }
    }

    return () => {
      table.removeEventListener("command", handleCommand);
      for (const cleanup of fallbackCleanups) cleanup();
    };
  }, [datasetKey]);

  const sortIcon = (
    <span className="inline-flex flex-col ml-1.5 text-white/30" aria-hidden="true">
      <ArrowUp size={10} className="sort-icon-asc -mb-0.5 opacity-40" />
      <ArrowDown size={10} className="sort-icon-desc -mt-0.5 opacity-40" />
    </span>
  );

  return (
    <div>
      <p ref={statusRef} role="status" className="admin-sr-status" />

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="visitor-table-caption"
        className="admin-table-wrapper rounded-2xl border border-white/10 bg-[#0b0d0c] focus:outline-none focus:ring-2 focus:ring-[#84b897]/50"
      >
        <table
          key={datasetKey}
          id="visitor-activity-table"
          ref={tableRef}
          className="admin-analytics-table text-left text-sm"
          style={
            {
              "--col-2": '"Device"',
              "--col-3": '"Duration"',
              "--col-4": '"Clicks"',
              "--col-5": '"Buttons Clicked"',
              "--col-6": '"Visited"',
            } as React.CSSProperties
          }
        >
          <caption id="visitor-table-caption" className="sr-only">
            Recent visitor sessions and the buttons clicked on each visit
          </caption>
          <thead className="bg-[#111412] border-b border-white/10 text-xs uppercase tracking-wider text-white/60">
            <tr>
              <th scope="col" data-type="text" className="font-semibold">
                <button
                  type="button"
                  {...({
                    commandfor: "visitor-activity-table",
                    command: "--sort",
                    "aria-description": "Sortable",
                  } as Record<string, unknown>)}
                  className="w-full min-h-[40px] px-4 py-2.5 flex items-center justify-between text-left hover:text-white focus-visible:outline-2 focus-visible:outline-[#84b897] cursor-pointer"
                >
                  <span>Page</span>
                  {sortIcon}
                </button>
              </th>
              <th scope="col" data-type="text" className="font-semibold">
                <button
                  type="button"
                  {...({
                    commandfor: "visitor-activity-table",
                    command: "--sort",
                    "aria-description": "Sortable",
                  } as Record<string, unknown>)}
                  className="w-full min-h-[40px] px-4 py-2.5 flex items-center justify-between text-left hover:text-white focus-visible:outline-2 focus-visible:outline-[#84b897] cursor-pointer"
                >
                  <span>Device</span>
                  {sortIcon}
                </button>
              </th>
              <th scope="col" data-type="number" className="font-semibold">
                <button
                  type="button"
                  {...({
                    commandfor: "visitor-activity-table",
                    command: "--sort",
                    "aria-description": "Sortable",
                  } as Record<string, unknown>)}
                  className="w-full min-h-[40px] px-4 py-2.5 flex items-center justify-between text-left hover:text-white focus-visible:outline-2 focus-visible:outline-[#84b897] cursor-pointer"
                >
                  <span>Duration</span>
                  {sortIcon}
                </button>
              </th>
              <th scope="col" data-type="number" className="font-semibold">
                <button
                  type="button"
                  {...({
                    commandfor: "visitor-activity-table",
                    command: "--sort",
                    "aria-description": "Sortable",
                  } as Record<string, unknown>)}
                  className="w-full min-h-[40px] px-4 py-2.5 flex items-center justify-between text-left hover:text-white focus-visible:outline-2 focus-visible:outline-[#84b897] cursor-pointer"
                >
                  <span>Clicks</span>
                  {sortIcon}
                </button>
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Buttons Clicked
              </th>
              <th
                scope="col"
                data-type="number"
                aria-sort="descending"
                className="font-semibold"
              >
                <button
                  type="button"
                  {...({
                    commandfor: "visitor-activity-table",
                    command: "--sort",
                    "aria-description": "Sortable",
                  } as Record<string, unknown>)}
                  className="w-full min-h-[40px] px-4 py-2.5 flex items-center justify-between text-left hover:text-white focus-visible:outline-2 focus-visible:outline-[#84b897] cursor-pointer"
                >
                  <span>Visited</span>
                  {sortIcon}
                </button>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.07]">
            {visits.map((visit) => (
              <tr
                key={visit.id}
                className="hover:bg-white/[0.025] transition-colors align-top"
              >
                <th
                  scope="row"
                  data-value={visit.path}
                  className="px-4 py-3.5 font-medium text-white bg-[#0b0d0c] max-w-[180px]"
                >
                  <div className="admin-cell-truncate font-mono text-xs text-[#84b897]">
                    {visit.path}
                  </div>
                  <div className="admin-cell-truncate text-[11px] text-white/40 font-normal mt-0.5">
                    {visit.referrer ? `via ${visit.referrer}` : "Direct visit"}
                  </div>
                </th>

                <td
                  data-value={visit.deviceType}
                  className="px-4 py-3.5 text-xs text-white/75 whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-1.5 capitalize">
                    <DeviceIcon deviceType={visit.deviceType} />
                    <span>{visit.deviceType}</span>
                  </span>
                </td>

                <td
                  data-value={String(visit.durationMs)}
                  className="px-4 py-3.5 text-xs text-white/75 tabular-nums whitespace-nowrap"
                >
                  {formatDuration(visit.durationMs)}
                </td>

                <td
                  data-value={String(visit.clickCount)}
                  className="px-4 py-3.5 text-xs font-semibold tabular-nums whitespace-nowrap"
                >
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full border ${
                      visit.clickCount > 0
                        ? "bg-[#84b897]/15 text-[#84b897] border-[#84b897]/30"
                        : "bg-white/5 text-white/45 border-white/10"
                    }`}
                  >
                    {visit.clickCount}
                  </span>
                </td>

                <td className="px-4 py-3.5">
                  {visit.clicks.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {visit.clicks.slice(0, 4).map((c) => (
                        <span
                          key={c.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] text-white/85 max-w-[180px]"
                        >
                          <span className="truncate">{c.label}</span>
                        </span>
                      ))}
                      {visit.clicks.length > 4 && (
                        <span className="text-[11px] text-white/45 font-medium">
                          +{visit.clicks.length - 4} more
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onInspectVisit(visit)}
                        className="text-[11px] font-medium text-[#84b897] hover:text-white underline underline-offset-2 ml-1 cursor-pointer"
                      >
                        Journey
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-white/35">No buttons clicked</span>
                      <button
                        type="button"
                        onClick={() => onInspectVisit(visit)}
                        className="text-[11px] text-white/45 hover:text-white underline underline-offset-2 cursor-pointer"
                      >
                        Details
                      </button>
                    </div>
                  )}
                </td>

                <td
                  data-value={String(new Date(visit.startedAt).getTime())}
                  className="px-4 py-3.5 text-xs text-white/55 whitespace-nowrap tabular-nums"
                >
                  <time dateTime={visit.startedAt}>{formatDateTime(visit.startedAt)}</time>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

const RANGE_OPTIONS: { value: AnalyticsRange; label: string }[] = [
  { value: "24h", label: "Last 24h" },
  { value: "7d", label: "7 Days" },
  { value: "30d", label: "30 Days" },
  { value: "all", label: "All Time" },
];

export default function AnalyticsClient({
  initialData,
}: {
  initialData: AnalyticsDashboardData;
}) {
  const { pushToast } = useAdminToast();
  const [data, setData] = useState<AnalyticsDashboardData>(initialData);
  const [range, setRange] = useState<AnalyticsRange>(initialData.range);
  const [pathFilter, setPathFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);
  const [selectedVisit, setSelectedVisit] = useState<VisitTimelineRow | null>(null);
  const [confirmClearScope, setConfirmClearScope] = useState<
    "older_than_30d" | "all" | null
  >(null);
  const [isClearing, setIsClearing] = useState(false);
  const [isPending, startTransition] = useTransition();

  const reloadData = useCallback(
    (nextRange: AnalyticsRange, nextPath: string, nextSearch: string) => {
      startTransition(async () => {
        try {
          const fresh = await fetchAnalyticsDashboardAction({
            range: nextRange,
            pathFilter: nextPath === "all" ? undefined : nextPath,
            search: nextSearch || undefined,
          });
          setData(fresh);
        } catch (err) {
          console.error(err);
          pushToast("Failed to refresh analytics", "error");
        }
      });
    },
    [pushToast]
  );

  const handleRangeChange = (nextRange: AnalyticsRange) => {
    setRange(nextRange);
    reloadData(nextRange, pathFilter, search);
  };

  const handlePathChange = (nextPath: string) => {
    setPathFilter(nextPath);
    reloadData(range, nextPath, search);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    reloadData(range, pathFilter, search);
  };

  const handleFilterByButton = (label: string) => {
    setSearch(label);
    reloadData(range, pathFilter, label);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dsuryansh-analytics-${range}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast("Exported analytics JSON report");
  };

  const handleConfirmClear = async () => {
    if (!confirmClearScope) return;
    setIsClearing(true);
    try {
      const res = await clearAnalyticsAction(confirmClearScope);
      if (res.success) {
        pushToast(
          confirmClearScope === "all"
            ? "All analytics records cleared"
            : "Records older than 30 days pruned"
        );
        setConfirmClearScope(null);
        reloadData(range, pathFilter, search);
      } else {
        pushToast(res.error || "Failed to clear analytics", "error");
      }
    } finally {
      setIsClearing(false);
    }
  };

  const maxChartVal = useMemo(
    () =>
      Math.max(1, ...data.series.map((point) => Math.max(point.visits, point.clicks))),
    [data.series]
  );

  const activeBucket =
    hoveredBucketIdx !== null ? data.series[hoveredBucketIdx] : null;

  const datasetKey = `${data.range}-${pathFilter}-${search}-${data.recentVisits.length}-${data.summary.totalClicks}`;

  const handleInspectVisit = useCallback((visit: VisitTimelineRow) => {
    setSelectedVisit(visit);
  }, []);

  return (
    <div className="space-y-8 pb-16">
      <AdminPageHeader
        eyebrow="Telemetry & Engagement"
        title="Visitor & Button Analytics"
        description="Track site visits, time spent per page, and the exact buttons, links, and interactive widgets visitors click."
        actions={
          <>
            <button
              type="button"
              onClick={() => reloadData(range, pathFilter, search)}
              disabled={isPending}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={isPending ? "animate-spin text-[#84b897]" : "text-white/70"}
                aria-hidden="true"
              />
              <span>{isPending ? "Refreshing..." : "Refresh"}</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer"
            >
              <Download size={14} className="text-white/70" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearScope("all")}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-medium text-red-300 transition-colors cursor-pointer"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Reset Data</span>
            </button>
          </>
        }
      />

      {!data.tableReady && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 text-sm text-amber-100">
          <p className="font-semibold">Database Migration Needed</p>
          <p className="text-xs text-amber-200/80 mt-1 leading-relaxed">
            The <code className="px-1.5 py-0.5 rounded bg-black/40">AnalyticsVisit</code> and{" "}
            <code className="px-1.5 py-0.5 rounded bg-black/40">AnalyticsClick</code> tables
            have not been created on your Neon database yet. Run{" "}
            <code className="px-1.5 py-0.5 rounded bg-black/40">npx prisma db push</code> or{" "}
            <code className="px-1.5 py-0.5 rounded bg-black/40">npx prisma migrate deploy</code>{" "}
            when connected to PostgreSQL.
          </p>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#0b0d0c] border border-white/10 p-4 rounded-2xl">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Timeframe filter">
          {RANGE_OPTIONS.map((opt) => {
            const selected = range === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={selected}
                onClick={() => handleRangeChange(opt.value)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  selected
                    ? "bg-[#84b897] text-black"
                    : "bg-white/5 text-white/65 hover:text-white hover:bg-white/10"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <select
            aria-label="Filter by route"
            value={pathFilter}
            onChange={(e) => handlePathChange(e.target.value)}
            className="bg-[#050505] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#84b897]"
          >
            <option value="all">All Pages</option>
            {data.availablePaths.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
              />
              <input
                type="search"
                aria-label="Search visits or clicked buttons"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter button, page, referrer..."
                className="w-full bg-[#050505] border border-white/15 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#84b897]"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
            >
              Apply
            </button>
          </form>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0b0d0c] border border-white/10 p-5 rounded-2xl">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-white/50 font-semibold">
            <span>Total Visits</span>
            <Eye size={16} className="text-[#84b897]" aria-hidden="true" />
          </div>
          <p className="text-3xl font-semibold tabular-nums mt-3">
            {data.summary.totalVisits}
          </p>
          <p className="text-xs text-white/45 mt-1">
            Across {data.topPages.length} route{data.topPages.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="bg-[#0b0d0c] border border-white/10 p-5 rounded-2xl">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-white/50 font-semibold">
            <span>Unique Sessions</span>
            <Users size={16} className="text-[#84b897]" aria-hidden="true" />
          </div>
          <p className="text-3xl font-semibold tabular-nums mt-3">
            {data.summary.uniqueSessions}
          </p>
          <p className="text-xs text-white/45 mt-1">
            Tab-scoped, zero cookies or PII
          </p>
        </div>

        <div className="bg-[#0b0d0c] border border-white/10 p-5 rounded-2xl">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-white/50 font-semibold">
            <span>Button Clicks</span>
            <MousePointerClick size={16} className="text-[#84b897]" aria-hidden="true" />
          </div>
          <p className="text-3xl font-semibold tabular-nums mt-3">
            {data.summary.totalClicks}
          </p>
          <p className="text-xs text-white/45 mt-1 tabular-nums">
            {data.summary.avgClicksPerVisit} clicks/visit &bull;{" "}
            {data.summary.uniqueButtonsClicked} distinct buttons
          </p>
        </div>

        <div className="bg-[#0b0d0c] border border-white/10 p-5 rounded-2xl">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-white/50 font-semibold">
            <span>Avg. Time on Page</span>
            <Clock size={16} className="text-[#84b897]" aria-hidden="true" />
          </div>
          <p className="text-3xl font-semibold tabular-nums mt-3">
            {formatDuration(data.summary.avgDurationMs)}
          </p>
          <p className="text-xs text-white/45 mt-1">
            Measured via full-session beacons
          </p>
        </div>
      </div>

      {/* Traffic & Clicks Trend Chart */}
      <div className="bg-[#0b0d0c] border border-white/10 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-semibold text-white">
              Visits vs. Button Clicks Over Time
            </h2>
            <p className="text-xs text-white/45 mt-0.5">
              Hover or focus a bucket to inspect exact counts.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-white/75">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#84b897]" aria-hidden="true" />
              Visits
            </span>
            <span className="inline-flex items-center gap-1.5 text-white/75">
              <span className="w-2.5 h-2.5 rounded-sm bg-white/40" aria-hidden="true" />
              Clicks
            </span>
            {activeBucket && (
              <span className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-white tabular-nums">
                {activeBucket.label}: {activeBucket.visits} visits, {activeBucket.clicks} clicks
              </span>
            )}
          </div>
        </div>

        {data.series.length > 0 ? (
          <div className="overflow-x-auto pb-2">
            <div
              className="flex items-end gap-1.5 h-44 min-w-[520px] pt-4"
              onMouseLeave={() => setHoveredBucketIdx(null)}
            >
              {data.series.map((bucket, idx) => {
                const vPct =
                  bucket.visits === 0
                    ? 3
                    : Math.max(6, Math.round((bucket.visits / maxChartVal) * 100));
                const cPct =
                  bucket.clicks === 0
                    ? 3
                    : Math.max(6, Math.round((bucket.clicks / maxChartVal) * 100));
                const showLabel =
                  data.series.length <= 14 || idx % 3 === 0 || idx === data.series.length - 1;

                return (
                  <button
                    key={bucket.key}
                    type="button"
                    onMouseEnter={() => setHoveredBucketIdx(idx)}
                    onFocus={() => setHoveredBucketIdx(idx)}
                    aria-label={`${bucket.label}: ${bucket.visits} visits, ${bucket.clicks} clicks`}
                    className={`flex-1 min-w-[14px] h-full flex flex-col items-center justify-end gap-1.5 rounded-lg px-0.5 transition-colors cursor-pointer ${
                      hoveredBucketIdx === idx ? "bg-white/[0.04]" : ""
                    }`}
                  >
                    <div className="flex items-end justify-center gap-0.5 w-full h-32">
                      <div
                        className="flex-1 max-w-[10px] rounded-t bg-[#84b897]/85 transition-all"
                        style={{ height: `${vPct}%` }}
                      />
                      <div
                        className="flex-1 max-w-[10px] rounded-t bg-white/35 transition-all"
                        style={{ height: `${cPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-white/40 h-4 leading-4 whitespace-nowrap">
                      {showLabel ? bucket.label : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="h-40 flex items-center justify-center text-sm text-white/40 border border-dashed border-white/10 rounded-xl">
            No traffic recorded in this time window.
          </div>
        )}
      </div>

      {/* Top Clicked Buttons + Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Clicked Buttons */}
        <div className="lg:col-span-2 bg-[#0b0d0c] border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Most Clicked Buttons &amp; Links
              </h2>
              <p className="text-xs text-white/45 mt-0.5">
                Click any item to filter the session log below by that button.
              </p>
            </div>
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  reloadData(range, pathFilter, "");
                }}
                className="text-xs text-[#84b897] hover:text-white cursor-pointer"
              >
                Clear Filter
              </button>
            )}
          </div>

          {data.topButtons.length === 0 ? (
            <div className="py-12 text-center text-sm text-white/40 border border-dashed border-white/10 rounded-xl">
              No button clicks captured yet. Visit the live site and click Connections, Music,
              Projects, Gallery, or Blog controls to populate telemetry.
            </div>
          ) : (
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {data.topButtons.map((btn) => {
                const barWidth = Math.max(
                  6,
                  Math.round(
                    (btn.clicks / (data.topButtons[0]?.clicks || 1)) * 100
                  )
                );

                return (
                  <button
                    key={btn.buttonKey}
                    type="button"
                    onClick={() => handleFilterByButton(btn.label)}
                    className="w-full text-left p-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.07] transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium text-white truncate">
                          {btn.label}
                        </span>
                        {btn.section && (
                          <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] uppercase tracking-wider text-white/55">
                            {btn.section}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-[#84b897]/10 text-[10px] text-[#84b897]">
                          {btn.elementType}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs tabular-nums shrink-0">
                        <span className="text-white/45">
                          {btn.uniqueSessions} session
                          {btn.uniqueSessions === 1 ? "" : "s"}
                        </span>
                        <span className="font-semibold text-[#84b897]">
                          {btn.clicks} ({btn.sharePct}%)
                        </span>
                      </div>
                    </div>

                    <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#84b897]"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Pages, Devices, Referrers */}
        <div className="space-y-6">
          <div className="bg-[#0b0d0c] border border-white/10 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3">Visited Pages</h2>
            {data.topPages.length === 0 ? (
              <p className="text-xs text-white/40">No page views yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.topPages.slice(0, 6).map((page) => (
                  <li
                    key={page.path}
                    className="flex items-center justify-between text-xs gap-2"
                  >
                    <span className="font-mono text-white/80 truncate">{page.path}</span>
                    <span className="text-white/50 tabular-nums shrink-0">
                      {page.visits} visits &bull; {page.clicks} clicks
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-[#0b0d0c] border border-white/10 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3">Devices</h2>
            {data.devices.length === 0 ? (
              <p className="text-xs text-white/40">No device data yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.devices.map((d) => (
                  <li
                    key={d.deviceType}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="inline-flex items-center gap-2 capitalize text-white/80">
                      <DeviceIcon deviceType={d.deviceType} />
                      {d.deviceType}
                    </span>
                    <span className="tabular-nums text-white/60">
                      {d.visits} ({d.sharePct}%)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-[#0b0d0c] border border-white/10 rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white mb-3">Top Referrers</h2>
            {data.referrers.length === 0 ? (
              <p className="text-xs text-white/40">No referrer data yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.referrers.slice(0, 6).map((r) => (
                  <li
                    key={r.referrer}
                    className="flex items-center justify-between text-xs gap-2"
                  >
                    <span className="inline-flex items-center gap-1.5 text-white/75 truncate">
                      <Globe size={12} className="text-white/40 shrink-0" aria-hidden="true" />
                      <span className="truncate">{r.referrer}</span>
                    </span>
                    <span className="tabular-nums text-white/60 shrink-0">{r.visits}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Visitor Activity & Clicks Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Visitor Sessions &amp; Button Click Log
            </h2>
            <p className="text-xs text-white/50">
              Click column headers to sort. Select &ldquo;Journey&rdquo; on any visit to inspect
              the exact chronological sequence of clicks.
            </p>
          </div>
          <span className="text-xs text-white/45 tabular-nums">
            Showing {data.recentVisits.length} visit
            {data.recentVisits.length === 1 ? "" : "s"}
          </span>
        </div>

        {data.recentVisits.length === 0 ? (
          <div className="py-16 text-center text-sm text-white/45 border border-dashed border-white/10 rounded-2xl bg-[#0b0d0c]">
            No visitor sessions match your current filters.
          </div>
        ) : (
          <VisitorActivityTable
            visits={data.recentVisits}
            datasetKey={datasetKey}
            onInspectVisit={handleInspectVisit}
          />
        )}
      </div>

      {/* Visit Click Journey Inspector Modal */}
      <AdminModal
        open={Boolean(selectedVisit)}
        onClose={() => setSelectedVisit(null)}
        title={selectedVisit ? `Visit Journey: ${selectedVisit.path}` : "Visit Journey"}
        description={
          selectedVisit
            ? `${selectedVisit.deviceType} • ${formatDuration(selectedVisit.durationMs)} • ${selectedVisit.referrer ? `via ${selectedVisit.referrer}` : "Direct"}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedVisit && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-white/45 block">Started</span>
                <span className="font-medium text-white mt-0.5 block">
                  {formatDateTime(selectedVisit.startedAt)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-white/45 block">Duration</span>
                <span className="font-medium text-white mt-0.5 block tabular-nums">
                  {formatDuration(selectedVisit.durationMs)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-white/45 block">Viewport</span>
                <span className="font-medium text-white mt-0.5 block tabular-nums">
                  {selectedVisit.viewport || "Unknown"}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <span className="text-white/45 block">Clicks</span>
                <span className="font-medium text-[#84b897] mt-0.5 block tabular-nums">
                  {selectedVisit.clicks.length}
                </span>
              </div>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50 mb-3">
                Chronological Click Timeline
              </h2>
              {selectedVisit.clicks.length === 0 ? (
                <div className="p-6 text-center text-sm text-white/45 border border-dashed border-white/10 rounded-xl">
                  This visitor viewed the page without clicking any tracked buttons or links.
                </div>
              ) : (
                <ol className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {selectedVisit.clicks.map((click, index) => (
                    <li
                      key={click.id}
                      className="flex items-start justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-[#84b897]/15 text-[#84b897] border border-[#84b897]/30 flex items-center justify-center font-semibold text-[11px] shrink-0">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white">
                            {click.label}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-white/50">
                            <span className="font-mono text-white/65">{click.buttonKey}</span>
                            {click.section && (
                              <>
                                <span>&bull;</span>
                                <span>section: {click.section}</span>
                              </>
                            )}
                            <span>&bull;</span>
                            <span>{click.elementType}</span>
                          </div>
                          {click.targetHref && (
                            <p className="mt-1 text-[11px] text-[#84b897] inline-flex items-center gap-1 break-all">
                              <ExternalLink size={11} aria-hidden="true" />
                              <span>{click.targetHref}</span>
                            </p>
                          )}
                        </div>
                      </div>
                      <time
                        dateTime={click.clickedAt}
                        className="text-[11px] text-white/45 tabular-nums shrink-0"
                      >
                        {new Date(click.clickedAt).toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </time>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </AdminModal>

      {/* Reset / Prune Confirmation */}
      <ConfirmDialog
        open={confirmClearScope !== null}
        onCancel={() => setConfirmClearScope(null)}
        onConfirm={handleConfirmClear}
        busy={isClearing}
        title="Reset Analytics History?"
        description="This permanently deletes all recorded visitor sessions and button click logs from the database. This action cannot be undone."
        confirmLabel="Delete All Analytics"
        tone="danger"
      />
    </div>
  );
}
