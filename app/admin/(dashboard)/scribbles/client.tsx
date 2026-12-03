"use client";

import { useMemo, useState } from "react";
import {
  deleteScribbleAction,
  toggleScribbleApprovalAction,
  toggleScribbleFeatureAction,
} from "@/app/actions/scribble";
import Image from "next/image";
import { Check, Heart, Search, Star, Trash2, X } from "lucide-react";
import {
  AdminPageHeader,
  ConfirmDialog,
  useAdminToast,
} from "@/components/admin/admin-ui";

interface AdminScribble {
  id: string;
  imageUrl: string;
  nickname: string;
  approved: boolean;
  isFeatured: boolean;
  likes: number;
  createdAt: Date | string;
}

export default function ScribblesClient({
  initialScribbles,
}: {
  initialScribbles: AdminScribble[];
}) {
  const { pushToast } = useAdminToast();
  const [scribbles, setScribbles] = useState<AdminScribble[]>(initialScribbles);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "featured">(
    "all"
  );
  const [search, setSearch] = useState("");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const counts = useMemo(
    () => ({
      all: scribbles.length,
      pending: scribbles.filter((s) => !s.approved).length,
      approved: scribbles.filter((s) => s.approved).length,
      featured: scribbles.filter((s) => s.isFeatured).length,
    }),
    [scribbles]
  );

  const filteredScribbles = useMemo(() => {
    return scribbles.filter((s) => {
      if (filter === "pending" && s.approved) return false;
      if (filter === "approved" && !s.approved) return false;
      if (filter === "featured" && !s.isFeatured) return false;
      if (search.trim()) {
        return s.nickname.toLowerCase().includes(search.trim().toLowerCase());
      }
      return true;
    });
  }, [scribbles, filter, search]);

  const handleToggleApproval = async (id: string, approved: boolean) => {
    setScribbles((prev) => prev.map((x) => (x.id === id ? { ...x, approved } : x)));
    const res = await toggleScribbleApprovalAction(id, approved);
    if (res.success) {
      pushToast(approved ? "Scribble approved" : "Scribble moved to pending");
    } else {
      setScribbles((prev) =>
        prev.map((x) => (x.id === id ? { ...x, approved: !approved } : x))
      );
      pushToast("Failed to update approval status", "error");
    }
  };

  const handleToggleFeature = async (id: string, isFeatured: boolean) => {
    setScribbles((prev) => prev.map((x) => (x.id === id ? { ...x, isFeatured } : x)));
    const res = await toggleScribbleFeatureAction(id, isFeatured);
    if (res.success) {
      pushToast(isFeatured ? "Scribble featured in Extras" : "Removed from Extras");
    } else {
      setScribbles((prev) =>
        prev.map((x) => (x.id === id ? { ...x, isFeatured: !isFeatured } : x))
      );
      pushToast("Failed to update featured state", "error");
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteId) return;
    setIsDeleting(true);
    try {
      const res = await deleteScribbleAction(pendingDeleteId);
      if (res.success) {
        setScribbles((prev) => prev.filter((x) => x.id !== pendingDeleteId));
        setPendingDeleteId(null);
        pushToast("Scribble deleted");
      } else {
        pushToast("Failed to delete scribble", "error");
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <AdminPageHeader
        eyebrow="Community"
        title="Scribbles"
        description="Approve visitor drawings for display and star favorites to feature them inside Extras."
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "pending", label: `Pending (${counts.pending})` },
              { id: "approved", label: `Approved (${counts.approved})` },
              { id: "featured", label: `Featured (${counts.featured})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.id
                  ? "bg-[#84b897] text-black"
                  : "bg-white/5 text-white/65 hover:text-white hover:bg-white/10"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60">
          <Search
            size={14}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
          />
          <input
            type="search"
            aria-label="Filter scribbles by nickname"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by nickname..."
            className="w-full bg-[#0b0d0c] border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#84b897]"
          />
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredScribbles.map((scribble) => (
          <div
            key={scribble.id}
            className="bg-[#0b0d0c] border border-white/10 rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="relative aspect-square bg-black">
              <Image
                src={scribble.imageUrl}
                alt={`Scribble by ${scribble.nickname}`}
                fill
                className="object-contain p-3"
                unoptimized
              />
              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    scribble.approved
                      ? "bg-[#84b897]/20 text-[#84b897] border-[#84b897]/30"
                      : "bg-amber-500/20 text-amber-200 border-amber-500/30"
                  }`}
                >
                  {scribble.approved ? "Approved" : "Pending"}
                </span>
                {scribble.isFeatured && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-yellow-500/20 text-yellow-200 border border-yellow-500/30">
                    Featured
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-white truncate">
                    {scribble.nickname}
                  </p>
                  <p className="text-xs text-white/45 mt-0.5">
                    {new Date(scribble.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-white/55 tabular-nums shrink-0">
                  <Heart size={13} className="text-red-400/80" aria-hidden="true" />
                  {scribble.likes}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-auto pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => handleToggleApproval(scribble.id, !scribble.approved)}
                  className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    scribble.approved
                      ? "bg-[#84b897]/15 text-[#84b897] hover:bg-[#84b897]/25 border border-[#84b897]/30"
                      : "bg-white/5 text-white/75 hover:bg-white/10 border border-white/10"
                  }`}
                >
                  {scribble.approved ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <X size={14} aria-hidden="true" />
                  )}
                  <span>{scribble.approved ? "Approved" : "Approve"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleFeature(scribble.id, !scribble.isFeatured)}
                  aria-label={scribble.isFeatured ? "Unfeature scribble" : "Feature scribble"}
                  aria-pressed={scribble.isFeatured}
                  className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                    scribble.isFeatured
                      ? "bg-yellow-500/15 text-yellow-300 border-yellow-500/30 hover:bg-yellow-500/25"
                      : "bg-white/5 text-white/55 border-white/10 hover:bg-white/10 hover:text-white"
                  }`}
                  title={scribble.isFeatured ? "Unfeature" : "Feature in Extras"}
                >
                  <Star
                    size={16}
                    aria-hidden="true"
                    className={scribble.isFeatured ? "fill-yellow-300" : ""}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setPendingDeleteId(scribble.id)}
                  aria-label={`Delete scribble by ${scribble.nickname}`}
                  className="p-2 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors cursor-pointer"
                  title="Delete"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredScribbles.length === 0 && (
          <div className="col-span-full py-16 text-center text-sm text-white/45 border border-dashed border-white/10 rounded-2xl">
            No scribbles match this filter.
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={handleConfirmDelete}
        busy={isDeleting}
        title="Delete Scribble?"
        description="This permanently removes this visitor scribble. This action cannot be undone."
      />
    </div>
  );
}
