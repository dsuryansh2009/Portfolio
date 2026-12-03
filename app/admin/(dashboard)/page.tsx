import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Clock,
  Eye,
  FileText,
  FolderGit2,
  Images,
  MousePointerClick,
  PenTool,
  Plus,
  User,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdminOrRedirect } from "@/lib/admin-auth";
import { getOverviewAnalyticsSnapshot } from "@/lib/analytics-queries";
import { AdminPageHeader } from "@/components/admin/admin-ui";

export const dynamic = "force-dynamic";

function formatDurationShort(ms: number) {
  if (!ms || ms < 1000) return "0s";
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export default async function AdminDashboard() {
  await requireAdminOrRedirect();

  const [
    totalPosts,
    totalImages,
    totalFolders,
    totalProjects,
    totalScribbles,
    pendingScribbles,
    recentPosts,
    recentImages,
    analytics,
  ] = await Promise.all([
    prisma.post.count().catch(() => 0),
    prisma.galleryImage.count().catch(() => 0),
    prisma.galleryFolder.count().catch(() => 0),
    prisma.project.count().catch(() => 0),
    prisma.scribble.count().catch(() => 0),
    prisma.scribble
      .findMany({
        where: { approved: false },
        orderBy: { createdAt: "desc" },
        take: 4,
      })
      .catch(() => []),
    prisma.post
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          content: true,
          createdAt: true,
          authorName: true,
          likes: true,
          _count: { select: { comments: true } },
        },
      })
      .catch(() => []),
    prisma.galleryImage
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { folder: { select: { name: true } } },
      })
      .catch(() => []),
    getOverviewAnalyticsSnapshot(),
  ]);

  const maxSeriesVal = Math.max(
    1,
    ...analytics.series.map((p) => Math.max(p.visits, p.clicks))
  );

  return (
    <div className="space-y-8 pb-12">
      <AdminPageHeader
        eyebrow="Command Center"
        title="Overview"
        description="Monitor live visitor traffic, button clicks, content inventory, and pending scribble moderation."
        actions={
          <>
            <Link
              href="/admin/analytics"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-white transition-colors"
            >
              <BarChart3 size={16} className="text-[#84b897]" aria-hidden="true" />
              <span>Full Analytics</span>
            </Link>
            <Link
              href="/admin/blog"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#84b897] hover:bg-[#95cca8] text-black text-sm font-semibold transition-colors"
            >
              <Plus size={16} aria-hidden="true" />
              <span>New Post</span>
            </Link>
          </>
        }
      />

      {!analytics.tableReady && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 px-5 py-4 text-sm text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-amber-100">
              Analytics tables are not yet synced to your PostgreSQL database
            </p>
            <p className="text-xs text-amber-200/75 mt-1">
              Run <code className="px-1.5 py-0.5 rounded bg-black/40">npx prisma db push</code> or{" "}
              <code className="px-1.5 py-0.5 rounded bg-black/40">npx prisma migrate deploy</code>{" "}
              once connected to Neon to enable visit &amp; button click storage.
            </p>
          </div>
          <Link
            href="/admin/analytics"
            className="text-xs font-semibold text-amber-100 underline underline-offset-4 shrink-0"
          >
            Inspect Analytics Setup
          </Link>
        </div>
      )}

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/admin/analytics"
          className="group bg-[#0b0d0c] border border-white/10 hover:border-[#84b897]/40 p-5 rounded-2xl transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-white/50 text-xs font-semibold uppercase tracking-wider">
            <span>Site Visits (7d)</span>
            <Eye size={16} className="text-[#84b897]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-semibold tabular-nums text-white">
              {analytics.visits7d}
            </span>
            <p className="text-xs text-white/45 mt-1 tabular-nums">
              {analytics.uniqueVisitors7d} unique session
              {analytics.uniqueVisitors7d === 1 ? "" : "s"}
            </p>
          </div>
        </Link>

        <Link
          href="/admin/analytics"
          className="group bg-[#0b0d0c] border border-white/10 hover:border-[#84b897]/40 p-5 rounded-2xl transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-white/50 text-xs font-semibold uppercase tracking-wider">
            <span>Button Clicks (7d)</span>
            <MousePointerClick size={16} className="text-[#84b897]" aria-hidden="true" />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-semibold tabular-nums text-white">
              {analytics.clicks7d}
            </span>
            <p className="text-xs text-white/45 mt-1 truncate">
              {analytics.topButtons[0]
                ? `Top: ${analytics.topButtons[0].label}`
                : "No button clicks recorded yet"}
            </p>
          </div>
        </Link>

        <Link
          href="/admin/scribbles"
          className={`group bg-[#0b0d0c] border p-5 rounded-2xl transition-colors flex flex-col justify-between ${
            pendingScribbles.length > 0
              ? "border-amber-500/35 hover:border-amber-400/60"
              : "border-white/10 hover:border-white/25"
          }`}
        >
          <div className="flex items-center justify-between text-white/50 text-xs font-semibold uppercase tracking-wider">
            <span>Scribbles Queue</span>
            <PenTool
              size={16}
              className={pendingScribbles.length > 0 ? "text-amber-400" : "text-white/40"}
              aria-hidden="true"
            />
          </div>
          <div className="mt-3">
            <span className="text-3xl font-semibold tabular-nums text-white">
              {pendingScribbles.length}
            </span>
            <p className="text-xs text-white/45 mt-1 tabular-nums">
              pending review &bull; {totalScribbles} total
            </p>
          </div>
        </Link>

        <div className="bg-[#0b0d0c] border border-white/10 p-5 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between text-white/50 text-xs font-semibold uppercase tracking-wider">
            <span>Content Inventory</span>
            <Images size={16} className="text-white/40" aria-hidden="true" />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center pt-1">
            <Link href="/admin/blog" className="rounded-xl bg-white/[0.03] hover:bg-white/[0.06] py-2 transition-colors">
              <span className="block text-lg font-semibold tabular-nums">{totalPosts}</span>
              <span className="block text-[11px] text-white/45">Posts</span>
            </Link>
            <Link href="/admin/projects" className="rounded-xl bg-white/[0.03] hover:bg-white/[0.06] py-2 transition-colors">
              <span className="block text-lg font-semibold tabular-nums">{totalProjects}</span>
              <span className="block text-[11px] text-white/45">Projects</span>
            </Link>
            <Link href="/admin/gallery" className="rounded-xl bg-white/[0.03] hover:bg-white/[0.06] py-2 transition-colors">
              <span className="block text-lg font-semibold tabular-nums">{totalImages}</span>
              <span className="block text-[11px] text-white/45">{totalFolders} Folders</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Analytics Snapshot & Top Buttons */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#0b0d0c] border border-white/10 rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-white">7-Day Visits &amp; Clicks</h2>
              <p className="text-xs text-white/45 mt-0.5">
                Daily site visits (emerald) compared against tracked button clicks (white).
              </p>
            </div>
            <Link
              href="/admin/analytics"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#84b897] hover:text-white transition-colors shrink-0"
            >
              <span>Inspect Details</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {analytics.series.length > 0 ? (
            <div className="grid grid-cols-7 gap-2.5 items-end h-36 pt-4">
              {analytics.series.map((bucket) => {
                const visitH = Math.max(4, Math.round((bucket.visits / maxSeriesVal) * 100));
                const clickH = Math.max(4, Math.round((bucket.clicks / maxSeriesVal) * 100));
                return (
                  <div key={bucket.key} className="flex flex-col items-center gap-2 h-full justify-end">
                    <div className="flex items-end gap-1 h-24 w-full justify-center">
                      <div
                        className="w-3 rounded-t-md bg-[#84b897]/85 transition-all"
                        style={{ height: `${bucket.visits === 0 ? 4 : visitH}%` }}
                        title={`${bucket.label}: ${bucket.visits} visits`}
                      />
                      <div
                        className="w-3 rounded-t-md bg-white/30 transition-all"
                        style={{ height: `${bucket.clicks === 0 ? 4 : clickH}%` }}
                        title={`${bucket.label}: ${bucket.clicks} clicks`}
                      />
                    </div>
                    <span className="text-[10px] text-white/45 truncate max-w-full">
                      {bucket.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-36 flex items-center justify-center text-sm text-white/40 border border-dashed border-white/10 rounded-xl">
              Waiting for visitor activity...
            </div>
          )}

          {analytics.recentVisits.length > 0 && (
            <div className="mt-6 pt-4 border-t border-white/10">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/45 mb-3">
                Latest Visitors &amp; Clicks
              </p>
              <div className="space-y-2">
                {analytics.recentVisits.slice(0, 4).map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs py-1.5 px-3 rounded-xl bg-white/[0.02] border border-white/[0.06]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[#84b897]">{v.path}</span>
                      <span className="text-white/30">&bull;</span>
                      <span className="text-white/50 capitalize">{v.deviceType}</span>
                      <span className="text-white/30">&bull;</span>
                      <span className="text-white/45 inline-flex items-center gap-1">
                        <Clock size={11} aria-hidden="true" />
                        {formatDurationShort(v.durationMs)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {v.clicks.length > 0 ? (
                        v.clicks.slice(0, 3).map((c) => (
                          <span
                            key={c.id}
                            className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/75 text-[11px]"
                          >
                            {c.label}
                          </span>
                        ))
                      ) : (
                        <span className="text-white/35 text-[11px]">No clicks</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Top Clicked Buttons */}
        <div className="bg-[#0b0d0c] border border-white/10 rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Top Clicked Buttons</h2>
            <Link
              href="/admin/analytics"
              className="text-xs text-[#84b897] hover:text-white transition-colors"
            >
              View All
            </Link>
          </div>
          <div className="flex-1 flex flex-col gap-3">
            {analytics.topButtons.length === 0 && (
              <div className="flex-1 flex items-center justify-center text-center text-xs text-white/40 border border-dashed border-white/10 rounded-xl p-6">
                Clicks on Connections, Music, Projects, Gallery, Scribbles, and Blog buttons will appear here.
              </div>
            )}
            {analytics.topButtons.map((btn, idx) => {
              const maxClicks = analytics.topButtons[0]?.count || 1;
              const pct = Math.max(8, Math.round((btn.count / maxClicks) * 100));
              return (
                <div key={btn.buttonKey} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-white/85 font-medium truncate">
                      {idx + 1}. {btn.label}
                    </span>
                    <span className="tabular-nums text-[#84b897] font-semibold shrink-0">
                      {btn.count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#84b897]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Shortcuts */}
          <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-2 gap-2">
            <Link
              href="/admin/projects"
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 text-xs font-medium text-white/80 transition-colors"
            >
              <FolderGit2 size={14} className="text-[#84b897]" aria-hidden="true" />
              <span>Projects</span>
            </Link>
            <Link
              href="/admin/about"
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 text-xs font-medium text-white/80 transition-colors"
            >
              <User size={14} className="text-[#84b897]" aria-hidden="true" />
              <span>About Copy</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Pending Scribbles Alert Row (if any) */}
      {pendingScribbles.length > 0 && (
        <div className="bg-[#0b0d0c] border border-amber-500/25 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                Scribbles Awaiting Review
              </h2>
              <p className="text-xs text-white/50">
                Approve or feature community drawings before they appear publicly.
              </p>
            </div>
            <Link
              href="/admin/scribbles"
              className="text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors"
            >
              Moderate All
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {pendingScribbles.map((s) => (
              <Link
                key={s.id}
                href="/admin/scribbles"
                className="group rounded-xl overflow-hidden bg-black/50 border border-white/10 hover:border-amber-400/50 transition-colors"
              >
                <div className="aspect-square p-2 flex items-center justify-center bg-black">
                  <img
                    src={s.imageUrl}
                    alt={`Pending scribble by ${s.nickname}`}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="px-3 py-2 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="truncate text-white/80 font-medium">{s.nickname}</span>
                  <span className="text-[10px] text-amber-300 font-semibold">Pending</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recent Posts & Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#0b0d0c] border border-white/10 rounded-2xl overflow-hidden flex flex-col">
          <div className="p-5 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-[#84b897]" aria-hidden="true" />
              <h2 className="text-base font-semibold">Recent Posts</h2>
            </div>
            <Link
              href="/admin/blog"
              className="text-xs font-medium text-[#84b897] hover:text-white transition"
            >
              Manage Blog
            </Link>
          </div>
          <div className="divide-y divide-white/10 flex-1">
            {recentPosts.length === 0 && (
              <div className="p-6 text-white/40 text-sm">No posts found.</div>
            )}
            {recentPosts.map((post) => (
              <div
                key={post.id}
                className="p-4 px-5 hover:bg-white/[0.02] transition"
              >
                <p className="text-sm text-white/85 line-clamp-1 mb-1">
                  {post.content || "(Media post)"}
                </p>
                <div className="flex items-center gap-2 text-xs text-white/45">
                  <span>{post.authorName || "Anonymous"}</span>
                  <span>&bull;</span>
                  <span>{post.createdAt.toLocaleDateString()}</span>
                  <span>&bull;</span>
                  <span className="tabular-nums">{post.likes} likes</span>
                  <span>&bull;</span>
                  <span className="tabular-nums">{post._count.comments} comments</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#0b0d0c] border border-white/10 rounded-2xl overflow-hidden flex flex-col">
          <div className="p-5 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Images size={16} className="text-[#84b897]" aria-hidden="true" />
              <h2 className="text-base font-semibold">Latest Gallery Uploads</h2>
            </div>
            <Link
              href="/admin/gallery"
              className="text-xs font-medium text-[#84b897] hover:text-white transition"
            >
              Manage Gallery
            </Link>
          </div>
          <div className="p-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {recentImages.length === 0 && (
              <div className="col-span-full text-white/40 text-sm">
                No images found.
              </div>
            )}
            {recentImages.map((img) => (
              <div
                key={img.id}
                className="group relative aspect-square rounded-xl overflow-hidden bg-black/60 border border-white/10"
              >
                <img
                  src={img.imageUrl}
                  alt={img.title || "Gallery image"}
                  className="object-cover w-full h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex flex-col justify-end p-2.5">
                  <span className="text-[11px] text-white font-medium truncate">
                    {img.folder.name}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
