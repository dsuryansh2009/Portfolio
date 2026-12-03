"use client";

import { useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  createPostAction,
  deleteCommentAction,
  deletePostAction,
  getCloudinarySignatureForBlogAction,
  getPostInteractions,
  resolveGifUrlAction,
  updatePostAction,
} from "@/app/actions/blog";
import {
  Edit,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  MessageCircle,
  Music,
  Paperclip,
  Search,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Video,
  X,
} from "lucide-react";
import {
  AdminModal,
  AdminPageHeader,
  ConfirmDialog,
  useAdminToast,
} from "@/components/admin/admin-ui";

interface AdminPostItem {
  id: string;
  content: string;
  authorName: string;
  date: string;
  createdAtIso?: string;
  media?: { type: "image" | "video" | "audio" | "pdf"; url: string; name?: string }[];
  link?: { title: string; url: string };
  likes: number;
  dislikes: number;
  commentCount: number;
}

interface PostComment {
  id: string;
  authorName: string;
  text: string;
  timestamp: string;
  likes: number;
  dislikes: number;
}

export default function BlogClient({
  initialPosts,
}: {
  initialPosts: AdminPostItem[];
}) {
  const router = useRouter();
  const { pushToast } = useAdminToast();
  const [posts, setPosts] = useState<AdminPostItem[]>(initialPosts);
  const [prevInitialPosts, setPrevInitialPosts] = useState<AdminPostItem[]>(initialPosts);

  if (initialPosts !== prevInitialPosts) {
    setPrevInitialPosts(initialPosts);
    setPosts(initialPosts);
  }

  // Compose state
  const [content, setContent] = useState("");
  const [media, setMedia] = useState<
    { type: "image" | "video" | "audio" | "pdf"; url: string; name?: string }[]
  >([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [gifUrl, setGifUrl] = useState("");
  const [showGifInput, setShowGifInput] = useState(false);
  const [isResolvingGif, setIsResolvingGif] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState("");
  const [linkTitleInput, setLinkTitleInput] = useState("");
  const [attachedLink, setAttachedLink] = useState<{ title: string; url: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter & search
  const [authorFilter, setAuthorFilter] = useState<"all" | "dsuryansh" | "visitors">(
    "all"
  );
  const [search, setSearch] = useState("");

  // Edit, Delete & Comments modals
  const [editingPost, setEditingPost] = useState<AdminPostItem | null>(null);
  const [editContent, setEditContent] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [commentsPost, setCommentsPost] = useState<AdminPostItem | null>(null);
  const [commentsList, setCommentsList] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);

  const onRefresh = () => {
    router.refresh();
  };

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (authorFilter === "dsuryansh" && post.authorName !== "dsuryansh") return false;
      if (authorFilter === "visitors" && post.authorName === "dsuryansh") return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          post.content.toLowerCase().includes(q) ||
          post.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [posts, authorFilter, search]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);

    try {
      const { timestamp, signature, cloudName, apiKey } =
        await getCloudinarySignatureForBlogAction();

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        let type: "image" | "video" | "audio" | "pdf" = "pdf";
        if (file.type.startsWith("image/")) type = "image";
        else if (file.type.startsWith("video/")) type = "video";
        else if (file.type.startsWith("audio/")) type = "audio";

        if (type === "image" || type === "video") {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("api_key", apiKey!);
          formData.append("timestamp", timestamp.toString());
          formData.append("signature", signature);
          formData.append("folder", "portfolio_blog");

          const res = await fetch(
            `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
            { method: "POST", body: formData }
          );
          if (!res.ok) throw new Error("Upload failed");
          const data = await res.json();
          setMedia((prev) => [
            ...prev,
            { type, url: data.secure_url, name: file.name },
          ]);
        } else {
          await new Promise<void>((resolve) => {
            const reader = new FileReader();
            reader.onload = (ev) => {
              const url = ev.target?.result as string;
              setMedia((prev) => [...prev, { type, url, name: file.name }]);
              resolve();
            };
            reader.readAsDataURL(file);
          });
        }
      }
      pushToast("Media attached");
    } catch (err) {
      console.error("Upload failed", err);
      pushToast("Failed to upload file. Check Cloudinary configuration.", "error");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddGif = async () => {
    if (!gifUrl.trim()) return;
    setIsResolvingGif(true);
    try {
      const resolved = await resolveGifUrlAction(gifUrl);
      if (!resolved) throw new Error("Could not resolve GIF");
      setMedia((prev) => [...prev, { type: "image", url: resolved, name: "GIF" }]);
      setGifUrl("");
      setShowGifInput(false);
      pushToast("GIF attached");
    } catch {
      pushToast("Could not resolve GIF URL. Paste a direct .gif link.", "error");
    } finally {
      setIsResolvingGif(false);
    }
  };

  const handleAddLink = () => {
    if (!linkUrlInput.trim()) return;
    let url = linkUrlInput.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = `https://${url}`;
    }
    setAttachedLink({ url, title: linkTitleInput.trim() || url });
    setLinkUrlInput("");
    setLinkTitleInput("");
    setShowLinkInput(false);
  };

  const handleCreate = async () => {
    if (!content.trim() && media.length === 0 && !attachedLink) return;
    setIsPublishing(true);
    try {
      await createPostAction({
        content: content.trim(),
        authorName: "dsuryansh",
        media: media.length > 0 ? media : undefined,
        link: attachedLink || undefined,
      });
      setContent("");
      setMedia([]);
      setAttachedLink(null);
      pushToast("Post published");
      onRefresh();
    } catch (err) {
      console.error(err);
      pushToast("Failed to publish post", "error");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteId) return;
    setIsDeleting(true);
    try {
      await deletePostAction(pendingDeleteId);
      setPosts((prev) => prev.filter((p) => p.id !== pendingDeleteId));
      setPendingDeleteId(null);
      pushToast("Post deleted");
      onRefresh();
    } catch (err) {
      console.error(err);
      pushToast("Failed to delete post", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUpdate = async () => {
    if (!editingPost) return;
    setIsSavingEdit(true);
    try {
      await updatePostAction(editingPost.id, { content: editContent });
      setPosts((prev) =>
        prev.map((p) => (p.id === editingPost.id ? { ...p, content: editContent } : p))
      );
      setEditingPost(null);
      setEditContent("");
      pushToast("Post updated");
      onRefresh();
    } catch (err) {
      console.error(err);
      pushToast("Failed to update post", "error");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const openCommentsModal = async (post: AdminPostItem) => {
    setCommentsPost(post);
    setLoadingComments(true);
    try {
      const data = await getPostInteractions(post.id);
      setCommentsList(data.comments);
    } catch {
      pushToast("Failed to load comments", "error");
    } finally {
      setLoadingComments(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteCommentAction(commentId);
      setCommentsList((prev) => prev.filter((c) => c.id !== commentId));
      if (commentsPost) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === commentsPost.id
              ? { ...p, commentCount: Math.max(0, p.commentCount - 1) }
              : p
          )
        );
      }
      pushToast("Comment deleted");
    } catch {
      pushToast("Failed to delete comment", "error");
    }
  };

  return (
    <div className="pb-20 space-y-8">
      <AdminPageHeader
        eyebrow="Content"
        title="Blog Posts"
        description="Publish thoughts, media, and links, or edit posts and moderate reader comments."
        actions={
          <a
            href="/blog"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white transition-colors"
          >
            <ExternalLink size={14} aria-hidden="true" />
            <span>Open Live Blog</span>
          </a>
        }
      />

      {/* Compose Card */}
      <div className="bg-[#0b0d0c] border border-white/10 p-6 rounded-2xl">
        <h2 className="text-base font-semibold mb-3 text-white">Create New Post</h2>
        <textarea
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${e.target.scrollHeight}px`;
          }}
          placeholder="What's on your mind, dsuryansh?"
          className="w-full bg-transparent resize-none text-white placeholder:text-white/30 focus:outline-none min-h-[96px] py-2 text-base leading-relaxed"
        />

        {media.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {media.map((m, i) => (
              <div
                key={i}
                className="flex items-center gap-2 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full text-xs"
              >
                {m.type === "image" && <ImageIcon size={12} className="text-[#84b897]" aria-hidden="true" />}
                {m.type === "video" && <Video size={12} className="text-[#84b897]" aria-hidden="true" />}
                {m.type === "audio" && <Music size={12} className="text-[#84b897]" aria-hidden="true" />}
                {m.type === "pdf" && <FileText size={12} className="text-[#84b897]" aria-hidden="true" />}
                <span className="truncate max-w-[120px]">{m.name || m.type}</span>
                <button
                  type="button"
                  aria-label="Remove media"
                  onClick={() => setMedia((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-white/50 hover:text-red-400 cursor-pointer"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        {attachedLink && (
          <div className="mt-3 flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <LinkIcon size={13} className="text-[#84b897] shrink-0" aria-hidden="true" />
              <span className="font-medium text-white truncate">{attachedLink.title}</span>
              <span className="text-white/40 truncate">({attachedLink.url})</span>
            </div>
            <button
              type="button"
              onClick={() => setAttachedLink(null)}
              aria-label="Remove attached link"
              className="text-white/40 hover:text-red-400 cursor-pointer"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        {showLinkInput && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mt-3">
            <input
              type="url"
              value={linkUrlInput}
              onChange={(e) => setLinkUrlInput(e.target.value)}
              placeholder="https://example.com"
              className="flex-1 bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#84b897]"
            />
            <input
              type="text"
              value={linkTitleInput}
              onChange={(e) => setLinkTitleInput(e.target.value)}
              placeholder="Link title (optional)"
              className="sm:w-48 bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#84b897]"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleAddLink}
                disabled={!linkUrlInput.trim()}
                className="px-3.5 py-2 rounded-xl bg-[#84b897] hover:bg-[#95cca8] text-black text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Attach
              </button>
              <button
                type="button"
                aria-label="Close link input"
                onClick={() => setShowLinkInput(false)}
                className="p-2 text-white/40 hover:text-white cursor-pointer"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {showGifInput && (
          <div className="flex items-center gap-2 mt-3">
            <input
              autoFocus
              type="url"
              value={gifUrl}
              onChange={(e) => setGifUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddGif();
                if (e.key === "Escape") setShowGifInput(false);
              }}
              placeholder="Paste Tenor / Giphy / direct GIF URL..."
              className="flex-1 bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#84b897]"
            />
            <button
              type="button"
              onClick={handleAddGif}
              disabled={!gifUrl.trim() || isResolvingGif}
              className="px-4 py-2 bg-[#84b897] hover:bg-[#95cca8] text-black text-xs font-semibold rounded-xl disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              {isResolvingGif && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
              <span>Add</span>
            </button>
            <button
              type="button"
              aria-label="Close GIF input"
              onClick={() => {
                setShowGifInput(false);
                setGifUrl("");
              }}
              className="p-2 text-white/40 hover:text-white cursor-pointer"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`cursor-pointer transition-colors px-3.5 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl flex items-center gap-2 text-xs font-medium ${
                isUploading ? "opacity-50 pointer-events-none" : "text-white/75 hover:text-white"
              }`}
            >
              {isUploading ? (
                <Loader2 size={14} className="animate-spin text-[#84b897]" aria-hidden="true" />
              ) : (
                <Paperclip size={14} aria-hidden="true" />
              )}
              <span>{isUploading ? "Uploading..." : "Attach Media"}</span>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,image/gif,video/*,audio/*,.pdf"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isUploading}
              />
            </label>

            <button
              type="button"
              onClick={() => setShowLinkInput((v) => !v)}
              aria-expanded={showLinkInput}
              className={`cursor-pointer transition-colors px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-medium border ${
                showLinkInput || attachedLink
                  ? "text-[#84b897] bg-[#84b897]/15 border-[#84b897]/35"
                  : "text-white/75 hover:text-white bg-white/5 hover:bg-white/10 border-white/10"
              }`}
            >
              <LinkIcon size={14} aria-hidden="true" />
              <span>Link</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGifInput((v) => !v)}
              aria-expanded={showGifInput}
              className={`cursor-pointer transition-colors px-3.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-medium border ${
                showGifInput
                  ? "text-[#84b897] bg-[#84b897]/15 border-[#84b897]/35"
                  : "text-white/75 hover:text-white bg-white/5 hover:bg-white/10 border-white/10"
              }`}
            >
              <span className="text-[10px] font-bold tracking-wider">GIF</span>
              <span>Add GIF</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCreate}
            disabled={
              isPublishing ||
              isUploading ||
              (!content.trim() && media.length === 0 && !attachedLink)
            }
            className="bg-[#84b897] hover:bg-[#95cca8] text-black px-5 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isPublishing ? "Publishing..." : "Publish Post"}
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: "all", label: `All (${posts.length})` },
              {
                id: "dsuryansh",
                label: `dsuryansh (${posts.filter((p) => p.authorName === "dsuryansh").length})`,
              },
              {
                id: "visitors",
                label: `Visitors (${posts.filter((p) => p.authorName !== "dsuryansh").length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={authorFilter === tab.id}
              onClick={() => setAuthorFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                authorFilter === tab.id
                  ? "bg-[#84b897] text-black"
                  : "bg-white/5 text-white/65 hover:text-white hover:bg-white/10"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            size={14}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
          />
          <input
            type="search"
            aria-label="Search posts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search post content..."
            className="w-full bg-[#0b0d0c] border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#84b897]"
          />
        </div>
      </div>

      {/* Post List */}
      <div className="flex flex-col gap-3">
        {filteredPosts.map((post) => (
          <div
            key={post.id}
            className="bg-[#0b0d0c] border border-white/10 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:border-white/20 transition-colors"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`px-2 py-0.5 rounded-full font-semibold ${
                    post.authorName === "dsuryansh"
                      ? "bg-[#84b897]/15 text-[#84b897]"
                      : "bg-white/10 text-white/80"
                  }`}
                >
                  {post.authorName}
                </span>
                <span className="text-white/40">{post.date}</span>
                {post.media && post.media.length > 0 && (
                  <span className="text-white/45">
                    &bull; {post.media.length} attachment
                    {post.media.length === 1 ? "" : "s"}
                  </span>
                )}
              </div>

              <p className="text-sm text-white/85 leading-relaxed whitespace-pre-wrap line-clamp-3">
                {post.content || "(Media only post)"}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-white/50 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <ThumbsUp size={13} aria-hidden="true" />
                  {post.likes}
                </span>
                <span className="inline-flex items-center gap-1">
                  <ThumbsDown size={13} aria-hidden="true" />
                  {post.dislikes}
                </span>
                <button
                  type="button"
                  onClick={() => openCommentsModal(post)}
                  className="inline-flex items-center gap-1 text-[#84b897] hover:text-white transition-colors cursor-pointer"
                >
                  <MessageCircle size={13} aria-hidden="true" />
                  <span>{post.commentCount} Comments</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingPost(post);
                  setEditContent(post.content);
                }}
                aria-label="Edit post"
                className="p-2 bg-white/5 hover:bg-white/10 text-white/75 hover:text-white rounded-xl transition-colors cursor-pointer"
              >
                <Edit size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setPendingDeleteId(post.id)}
                aria-label="Delete post"
                className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl transition-colors cursor-pointer"
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
        {filteredPosts.length === 0 && (
          <div className="py-12 text-center text-sm text-white/40 border border-dashed border-white/10 rounded-2xl">
            No matching posts found.
          </div>
        )}
      </div>

      {/* Edit Post Modal */}
      <AdminModal
        open={Boolean(editingPost)}
        onClose={() => {
          setEditingPost(null);
          setEditContent("");
        }}
        title="Edit Post"
        description="Update the text content for this post."
      >
        <div className="space-y-4">
          <textarea
            autoFocus
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            rows={6}
            className="w-full bg-[#050505] border border-white/15 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-[#84b897] resize-y"
          />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEditingPost(null)}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-sm font-medium text-white/75 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSavingEdit}
              onClick={handleUpdate}
              className="px-5 py-2 rounded-xl bg-[#84b897] hover:bg-[#95cca8] text-black text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {isSavingEdit ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </AdminModal>

      {/* Comments Moderation Modal */}
      <AdminModal
        open={Boolean(commentsPost)}
        onClose={() => {
          setCommentsPost(null);
          setCommentsList([]);
        }}
        title="Moderate Comments"
        description={commentsPost ? `Comments on post by ${commentsPost.authorName}` : undefined}
      >
        {loadingComments ? (
          <div className="py-10 text-center text-sm text-white/50">Loading comments...</div>
        ) : commentsList.length === 0 ? (
          <div className="py-10 text-center text-sm text-white/45 border border-dashed border-white/10 rounded-xl">
            No comments on this post yet.
          </div>
        ) : (
          <ul className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
            {commentsList.map((c) => (
              <li
                key={c.id}
                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-white">{c.authorName}</span>
                    <span className="text-white/40">
                      {new Date(c.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-white/75 mt-1 whitespace-pre-wrap">{c.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteComment(c.id)}
                  aria-label={`Delete comment by ${c.authorName}`}
                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 shrink-0 cursor-pointer"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </AdminModal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={handleConfirmDelete}
        busy={isDeleting}
        title="Delete Blog Post?"
        description="This permanently removes the post and all of its comments. This cannot be undone."
      />
    </div>
  );
}
