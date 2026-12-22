"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  FolderPlus,
  GripVertical,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Reorder } from "framer-motion";
import { optimizeCloudinaryUrl } from "@/lib/utils";
import {
  createFolderAction,
  updateFolderAction,
  deleteFolderAction,
  getCloudinarySignatureAction,
  saveGalleryImageAction,
  updateImageAction,
  deleteImageAction,
  reorderFoldersAction,
  reorderImagesAction,
} from "@/app/actions/gallery";
import { useRouter } from "next/navigation";
import {
  AdminModal,
  AdminPageHeader,
  ConfirmDialog,
  useAdminToast,
} from "@/components/admin/admin-ui";

interface GalleryImageItem {
  id: string;
  title?: string | null;
  description?: string | null;
  imageUrl: string;
  cloudinaryPublicId: string;
}

interface GalleryFolderItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  coverImage?: string | null;
  images: GalleryImageItem[];
  _count?: { images: number };
}

export default function GalleryAdmin({
  folders: initialFolders,
}: {
  folders: GalleryFolderItem[];
}) {
  const router = useRouter();
  const { pushToast } = useAdminToast();
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [folders, setFolders] = useState<GalleryFolderItem[]>(initialFolders);

  // Create Folder modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderDesc, setNewFolderDesc] = useState("");
  const [newFolderCover, setNewFolderCover] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);

  // Delete Confirm state
  const [deleteTarget, setDeleteTarget] = useState<
    { type: "folder" | "image"; id: string; label: string } | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [prevInitialFolders, setPrevInitialFolders] = useState<GalleryFolderItem[]>(initialFolders);

  if (initialFolders !== prevInitialFolders) {
    setPrevInitialFolders(initialFolders);
    setFolders(initialFolders);
  }

  const onRefresh = () => {
    router.refresh();
  };

  const activeFolder = folders.find((f) => f.id === activeFolderId);

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      await createFolderAction({
        name: newFolderName.trim(),
        description: newFolderDesc.trim() || undefined,
        coverImage: newFolderCover.trim() || undefined,
      });
      setNewFolderName("");
      setNewFolderDesc("");
      setNewFolderCover("");
      setCreateOpen(false);
      pushToast("Gallery folder created");
      onRefresh();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to create folder";
      pushToast(message, "error");
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === "folder") {
        await deleteFolderAction(deleteTarget.id);
        if (activeFolderId === deleteTarget.id) setActiveFolderId(null);
        setFolders((prev) => prev.filter((f) => f.id !== deleteTarget.id));
        pushToast("Folder deleted");
      } else {
        await deleteImageAction(deleteTarget.id);
        setFolders((prev) =>
          prev.map((f) =>
            f.id === activeFolderId
              ? { ...f, images: f.images.filter((img) => img.id !== deleteTarget.id) }
              : f
          )
        );
        pushToast("Image deleted");
      }
      setDeleteTarget(null);
      onRefresh();
    } catch {
      pushToast(`Failed to delete ${deleteTarget.type}`, "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!activeFolderId || !e.target.files || e.target.files.length === 0) return;
    setIsUploading(true);

    try {
      const { timestamp, signature, cloudName, apiKey } =
        await getCloudinarySignatureAction();

      for (let i = 0; i < e.target.files.length; i++) {
        const file = e.target.files[i];
        const formData = new FormData();
        formData.append("file", file);
        formData.append("api_key", apiKey!);
        formData.append("timestamp", timestamp.toString());
        formData.append("signature", signature);
        formData.append("folder", "portfolio_gallery");

        const uploadRes = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
          { method: "POST", body: formData }
        );

        if (!uploadRes.ok) throw new Error("Upload failed");
        const uploadData = await uploadRes.json();

        await saveGalleryImageAction({
          folderId: activeFolderId,
          cloudinaryPublicId: uploadData.public_id,
          imageUrl: uploadData.secure_url,
          width: uploadData.width || 0,
          height: uploadData.height || 0,
        });
      }
      pushToast("Media uploaded to folder");
      onRefresh();
    } catch (err) {
      console.error("Upload failed", err);
      pushToast("Failed to upload media. Check Cloudinary configuration.", "error");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleReorderFolders = async (newOrder: GalleryFolderItem[]) => {
    setFolders(newOrder);
    try {
      await reorderFoldersAction(newOrder.map((f) => f.id));
      pushToast("Folder order saved", "info");
    } catch {
      pushToast("Failed to save folder order", "error");
    }
  };

  const handleReorderImages = async (newOrder: GalleryImageItem[]) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === activeFolderId ? { ...f, images: newOrder } : f))
    );
    try {
      await reorderImagesAction(newOrder.map((img) => img.id));
      pushToast("Image order saved", "info");
    } catch {
      pushToast("Failed to save image order", "error");
    }
  };

  return (
    <div className="text-white pb-20 space-y-6">
      {!activeFolderId ? (
        <>
          <AdminPageHeader
            eyebrow="Visual Archive"
            title="Gallery"
            description="Create collections, reorder folders via drag-and-drop, and manage uploaded artwork and photos."
            actions={
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="bg-[#84b897] hover:bg-[#95cca8] text-black px-4 py-2 rounded-xl flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus size={15} aria-hidden="true" />
                <span>New Folder</span>
              </button>
            }
          />

          <Reorder.Group
            axis="y"
            values={folders}
            onReorder={handleReorderFolders}
            className="flex flex-col gap-3"
          >
            {folders.map((folder) => {
              const imageCount = folder._count?.images ?? folder.images?.length ?? 0;
              return (
                <Reorder.Item
                  key={folder.id}
                  value={folder}
                  className="bg-[#0b0d0c] border border-white/10 p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 group"
                >
                  <div className="flex items-start md:items-center gap-3 flex-1 min-w-0">
                    <div
                      className="cursor-grab active:cursor-grabbing p-2 text-white/30 hover:text-white transition-colors shrink-0"
                      title="Drag to reorder"
                    >
                      <GripVertical size={18} aria-hidden="true" />
                    </div>

                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-black/60 border border-white/10 shrink-0 flex items-center justify-center">
                      {folder.coverImage || folder.images?.[0]?.imageUrl ? (
                        <img
                          src={optimizeCloudinaryUrl(folder.coverImage || folder.images[0].imageUrl, 200)}
                          alt={folder.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon size={18} className="text-white/25" aria-hidden="true" />
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          aria-label="Folder name"
                          defaultValue={folder.name}
                          placeholder="Folder Name"
                          className="bg-transparent font-semibold text-base border-b border-transparent focus:border-[#84b897] outline-none transition-colors px-1 min-w-0 flex-1"
                          onBlur={async (e) => {
                            const val = e.target.value.trim();
                            if (val && val !== folder.name) {
                              await updateFolderAction(folder.id, { name: val });
                              pushToast("Folder renamed");
                              onRefresh();
                            }
                          }}
                        />
                        <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/60 tabular-nums shrink-0">
                          {imageCount} {imageCount === 1 ? "item" : "items"}
                        </span>
                      </div>
                      <input
                        type="text"
                        aria-label="Cover image URL"
                        defaultValue={folder.coverImage || ""}
                        placeholder="Cover Image URL (Optional)"
                        className="bg-[#050505] text-white/75 text-xs px-3 py-1.5 rounded-lg border border-white/10 focus:border-[#84b897] outline-none w-full max-w-md"
                        onBlur={async (e) => {
                          const val = e.target.value.trim();
                          if (val !== (folder.coverImage || "")) {
                            await updateFolderAction(folder.id, { coverImage: val });
                            pushToast("Cover image updated");
                            onRefresh();
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 justify-end">
                    <button
                      type="button"
                      onClick={() => setActiveFolderId(folder.id)}
                      className="bg-[#84b897] hover:bg-[#95cca8] text-black px-4 py-2 rounded-xl font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Manage Images
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteTarget({
                          type: "folder",
                          id: folder.id,
                          label: folder.name,
                        })
                      }
                      aria-label={`Delete folder ${folder.name}`}
                      className="bg-red-500/10 text-red-400 border border-red-500/20 p-2 rounded-xl hover:bg-red-500/20 transition-colors cursor-pointer"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </Reorder.Item>
              );
            })}
          </Reorder.Group>

          {folders.length === 0 && (
            <div className="py-14 text-center text-white/45 border border-dashed border-white/10 rounded-2xl text-sm">
              No folders found. Create one to get started.
            </div>
          )}
        </>
      ) : (
        <>
          <AdminPageHeader
            eyebrow="Gallery Folder"
            title={activeFolder?.name || "Folder"}
            description="Drag images to adjust display order. Edits to titles and descriptions save automatically on blur."
            actions={
              <>
                <button
                  type="button"
                  onClick={() => setActiveFolderId(null)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white cursor-pointer"
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>All Folders</span>
                </button>
                <label className="bg-[#84b897] hover:bg-[#95cca8] text-black px-4 py-2 rounded-xl flex items-center gap-2 text-xs font-semibold cursor-pointer transition-colors">
                  {isUploading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload size={14} aria-hidden="true" />
                      <span>Upload Media</span>
                    </>
                  )}
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    className="hidden"
                    onChange={handleUploadImage}
                    disabled={isUploading}
                  />
                </label>
              </>
            }
          />

          <Reorder.Group
            axis="y"
            values={activeFolder?.images || []}
            onReorder={handleReorderImages}
            className="flex flex-col gap-4"
          >
            {activeFolder?.images?.map((img) => (
              <Reorder.Item
                key={img.id}
                value={img}
                className="bg-[#0b0d0c] border border-white/10 p-4 rounded-2xl flex flex-col md:flex-row items-center gap-5 group"
              >
                <div className="cursor-grab active:cursor-grabbing p-2 text-white/30 hover:text-white transition-colors hidden md:block">
                  <GripVertical size={18} aria-hidden="true" />
                </div>

                <div className="w-full md:w-44 aspect-video md:aspect-square md:shrink-0 bg-black/60 rounded-xl overflow-hidden border border-white/10 relative">
                  <img
                    src={optimizeCloudinaryUrl(img.imageUrl, 500)}
                    alt={img.title || "Gallery image"}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="flex flex-col gap-3 flex-1 w-full">
                  <div>
                    <label className="text-xs text-white/55 font-medium">Title</label>
                    <input
                      type="text"
                      defaultValue={img.title || ""}
                      placeholder="Add a title..."
                      className="w-full bg-[#050505] text-white text-sm p-2.5 rounded-xl mt-1 border border-white/10 focus:border-[#84b897] outline-none transition-colors"
                      onBlur={async (e) => {
                        if (e.target.value !== (img.title || "")) {
                          await updateImageAction(img.id, { title: e.target.value });
                          pushToast("Image title saved");
                          onRefresh();
                        }
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/55 font-medium">
                      Description
                    </label>
                    <textarea
                      defaultValue={img.description || ""}
                      placeholder="Add a description..."
                      rows={2}
                      className="w-full bg-[#050505] text-white text-sm p-2.5 rounded-xl mt-1 border border-white/10 focus:border-[#84b897] outline-none transition-colors resize-none"
                      onBlur={async (e) => {
                        if (e.target.value !== (img.description || "")) {
                          await updateImageAction(img.id, {
                            description: e.target.value,
                          });
                          pushToast("Image description saved");
                          onRefresh();
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="self-end md:self-center">
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        type: "image",
                        id: img.id,
                        label: img.title || "this image",
                      })
                    }
                    aria-label={`Delete ${img.title || "image"}`}
                    className="bg-red-500/10 text-red-400 border border-red-500/20 p-2.5 rounded-xl hover:bg-red-500/20 transition-colors cursor-pointer"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </Reorder.Item>
            ))}
          </Reorder.Group>

          {(!activeFolder?.images || activeFolder.images.length === 0) && (
            <div className="py-16 text-center text-white/45 border border-dashed border-white/10 rounded-2xl text-sm">
              No media in this folder yet.
            </div>
          )}
        </>
      )}

      {/* Create Folder Modal */}
      <AdminModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Gallery Folder"
        description="Create a new collection to organize artwork, screenshots, or photography."
      >
        <form onSubmit={handleCreateFolderSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1.5">
              Folder Name
            </label>
            <input
              autoFocus
              required
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="e.g. DIGITAL ART"
              className="w-full bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1.5">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={newFolderDesc}
              onChange={(e) => setNewFolderDesc(e.target.value)}
              placeholder="Short description for SEO and folder cards..."
              className="w-full bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897] resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1.5">
              Cover Image URL (Optional)
            </label>
            <input
              type="text"
              value={newFolderCover}
              onChange={(e) => setNewFolderCover(e.target.value)}
              placeholder="https://... or /images/..."
              className="w-full bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897]"
            />
          </div>
          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-sm text-white/75 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingFolder || !newFolderName.trim()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#84b897] hover:bg-[#95cca8] text-black text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <FolderPlus size={15} aria-hidden="true" />
              <span>{creatingFolder ? "Creating..." : "Create Folder"}</span>
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        busy={isDeleting}
        title={
          deleteTarget?.type === "folder"
            ? `Delete Folder "${deleteTarget.label}"?`
            : "Delete Gallery Image?"
        }
        description={
          deleteTarget?.type === "folder"
            ? "This permanently deletes the folder and every image inside it from the database and Cloudinary."
            : "This permanently deletes the image from the gallery and Cloudinary."
        }
      />
    </div>
  );
}
