"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ExternalLink,
  FileText,
  FolderGit2,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  PenTool,
  User,
  X,
} from "lucide-react";
import { AdminToastProvider } from "./admin-ui";

interface AdminUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface AdminShellProps {
  user: AdminUser;
  pendingScribblesCount: number;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3, exact: false },
  { href: "/admin/blog", label: "Blog Posts", icon: FileText, exact: false },
  { href: "/admin/scribbles", label: "Scribbles", icon: PenTool, exact: false },
  { href: "/admin/gallery", label: "Gallery", icon: Images, exact: false },
  { href: "/admin/projects", label: "Projects", icon: FolderGit2, exact: false },
  { href: "/admin/about", label: "About", icon: User, exact: false },
] as const;

function isRouteActive(pathname: string, href: string, exact: boolean): boolean {
  return exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function AdminNavLinks({
  pathname,
  pendingScribblesCount,
  onNavigate,
}: {
  pathname: string;
  pendingScribblesCount: number;
  onNavigate?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-1.5">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isRouteActive(pathname, item.href, item.exact);
        const showPendingBadge =
          item.href === "/admin/scribbles" && pendingScribblesCount > 0;

        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={`relative flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? "bg-[#84b897]/15 text-white border border-[#84b897]/35"
                  : "text-white/60 hover:text-white hover:bg-white/[0.04] border border-transparent"
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    active ? "bg-[#84b897]" : "bg-transparent"
                  }`}
                />
                <Icon
                  size={17}
                  aria-hidden="true"
                  className={active ? "text-[#84b897]" : "text-white/50"}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {showPendingBadge && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {pendingScribblesCount}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function AdminFooterActions({
  user,
  signOutAction,
  onNavigate,
}: {
  user: AdminUser;
  signOutAction: () => Promise<void>;
  onNavigate?: () => void;
}) {
  return (
    <div className="pt-4 border-t border-white/10 flex flex-col gap-2">
      <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] mb-1">
        {user.image ? (
          <img
            src={user.image}
            alt={user.name || "Admin avatar"}
            className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-[#84b897]/20 text-[#84b897] flex items-center justify-center text-xs font-bold shrink-0">
            {(user.name || user.email || "A")[0].toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-white truncate">
            {user.name || "Administrator"}
          </p>
          <p className="text-[11px] text-white/45 truncate">
            {user.email || "Authenticated"}
          </p>
        </div>
      </div>

      <Link
        href="/"
        onClick={onNavigate}
        className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-white/[0.05] transition-colors text-white/65 hover:text-white text-sm font-medium"
      >
        <ExternalLink size={17} aria-hidden="true" />
        <span>Back to Website</span>
      </Link>

      <form action={signOutAction}>
        <button
          type="submit"
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-red-500/10 transition-colors text-red-400/80 hover:text-red-300 text-sm font-medium w-full text-left cursor-pointer"
        >
          <LogOut size={17} aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </form>
    </div>
  );
}

export default function AdminShell({
  user,
  pendingScribblesCount,
  signOutAction,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [drawerExpanded, setDrawerExpanded] = useState(false);

  const drawerRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const activeNav =
    NAV_ITEMS.find((item) => isRouteActive(pathname, item.href, item.exact)) ??
    NAV_ITEMS[0];

  const openDrawer = useCallback(async () => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!drawer || !scroller) return;

    if (!drawer.open) {
      drawer.showModal();
    }

    if (
      typeof CSS !== "undefined" &&
      !CSS.supports("scroll-initial-target", "nearest")
    ) {
      scroller.scrollTo({
        left: scroller.offsetWidth,
        behavior: "instant" as ScrollBehavior,
      });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
    }

    scroller.scrollTo({ left: 0, behavior: "auto" });
  }, []);

  const closeDrawer = useCallback(() => {
    const scroller = scrollerRef.current;
    const drawer = drawerRef.current;
    if (!scroller || !drawer?.open) return;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
  }, []);

  // Close drawer on route change
  useEffect(() => {
    if (drawerRef.current?.open) {
      closeDrawer();
    }
  }, [pathname, closeDrawer]);

  // IntersectionObserver + scroll backdrop fallback per navigation-drawer guidance
  useEffect(() => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!drawer || !scroller || !sheet) return;

    const visibleThreshold = 1 / Math.max(window.innerWidth, 320);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && drawer.open) {
          drawer.close();
          setDrawerExpanded(false);
        } else if (entry.intersectionRatio >= 0.99 && drawer.open) {
          setDrawerExpanded(true);
        }
      },
      { root: drawer, threshold: [visibleThreshold, 0.99] }
    );

    observer.observe(sheet);

    const onScroll = () => {
      if (sheet.offsetWidth <= 0) return;
      const ratio = Math.min(
        1,
        Math.max(0, 1 - scroller.scrollLeft / sheet.offsetWidth)
      );
      drawer.style.setProperty("--drawer-backdrop", String(ratio));
    };

    const usesScrollFallback =
      typeof CSS === "undefined" || !CSS.supports("animation-timeline: scroll()");
    if (usesScrollFallback) {
      scroller.addEventListener("scroll", onScroll, { passive: true });
    }

    const onCancel = (e: Event) => {
      if (e.cancelable) {
        e.preventDefault();
        closeDrawer();
      }
    };

    const onBackdropClick = (e: MouseEvent) => {
      if (e.target instanceof Node && !sheet.contains(e.target)) {
        closeDrawer();
      }
    };

    drawer.addEventListener("cancel", onCancel);
    drawer.addEventListener("click", onBackdropClick);

    return () => {
      observer.disconnect();
      if (usesScrollFallback) {
        scroller.removeEventListener("scroll", onScroll);
      }
      drawer.removeEventListener("cancel", onCancel);
      drawer.removeEventListener("click", onBackdropClick);
    };
  }, [closeDrawer]);

  return (
    <AdminToastProvider>
      <div className="min-h-screen bg-[#050505] text-white flex flex-col md:flex-row">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden md:flex md:w-64 bg-[#090a09] border-r border-white/10 p-5 flex-col justify-between shrink-0 sticky top-0 h-screen">
          <div>
            <Link href="/admin" className="flex items-center gap-3 px-1 mb-8 group">
              <div className="w-9 h-9 bg-[#84b897] text-black rounded-xl flex items-center justify-center font-bold text-base shadow-lg shadow-[#84b897]/15 group-hover:scale-105 transition-transform">
                S
              </div>
              <div>
                <span className="block text-[10px] uppercase tracking-[0.2em] text-[#84b897] font-semibold">
                  dsuryansh
                </span>
                <span className="block text-base font-bold tracking-tight text-white">
                  Admin Studio
                </span>
              </div>
            </Link>

            <nav aria-label="Admin navigation">
              <AdminNavLinks
                pathname={pathname}
                pendingScribblesCount={pendingScribblesCount}
              />
            </nav>
          </div>

          <AdminFooterActions user={user} signOutAction={signOutAction} />
        </aside>

        {/* Mobile Sticky Header */}
        <header className="md:hidden sticky top-0 z-30 bg-[#090a09]/90 backdrop-blur-xl border-b border-white/10 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open navigation menu"
              aria-expanded={drawerExpanded}
              aria-controls="admin-mobile-drawer"
              className="p-2 -ml-1 rounded-xl bg-white/5 border border-white/10 text-white/80 hover:text-white cursor-pointer"
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <span className="block text-[10px] uppercase tracking-[0.18em] text-[#84b897] font-semibold">
                Admin Studio
              </span>
              <span className="block text-sm font-semibold text-white truncate">
                {activeNav.label}
              </span>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-white/75 hover:text-white shrink-0"
          >
            <span>Site</span>
            <ExternalLink size={13} aria-hidden="true" />
          </Link>
        </header>

        {/* Mobile Swipeable Navigation Drawer */}
        <dialog
          ref={drawerRef}
          id="admin-mobile-drawer"
          aria-label="Admin navigation drawer"
          className="admin-drawer md:hidden"
        >
          <div ref={scrollerRef} className="admin-drawer-scroller">
            <nav
              ref={sheetRef}
              aria-label="Mobile admin navigation"
              className="admin-drawer-sheet bg-[#090a09] border-r border-white/15 p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-[#84b897] text-black rounded-lg flex items-center justify-center font-bold text-sm">
                    S
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-[#84b897] font-semibold">
                      dsuryansh
                    </span>
                    <span className="block text-sm font-bold text-white">
                      Admin Studio
                    </span>
                  </div>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  autoFocus
                  onClick={closeDrawer}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white cursor-pointer"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-y-auto py-1">
                <AdminNavLinks
                  pathname={pathname}
                  pendingScribblesCount={pendingScribblesCount}
                  onNavigate={closeDrawer}
                />
              </div>

              <AdminFooterActions
                user={user}
                signOutAction={signOutAction}
                onNavigate={closeDrawer}
              />
            </nav>
          </div>
        </dialog>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-5 sm:p-7 md:p-10 overflow-y-auto">
          <div className="max-w-6xl mx-auto">{children}</div>
        </main>
      </div>
    </AdminToastProvider>
  );
}
