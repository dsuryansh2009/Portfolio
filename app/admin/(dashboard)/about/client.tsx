"use client";

import { useState } from "react";
import { updateAbout } from "@/app/actions/about";
import {
  CheckCircle2,
  Eye,
  GripVertical,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { Reorder } from "framer-motion";
import { AdminPageHeader, useAdminToast } from "@/components/admin/admin-ui";

interface ParagraphItem {
  id: string;
  text: string;
}

function makeParagraphItem(text: string, idx: number): ParagraphItem {
  return {
    id:
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `p-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
    text,
  };
}

export default function AboutClient({
  initialData,
}: {
  initialData: { title?: string; paragraphs?: string[] } | null;
}) {
  const { pushToast } = useAdminToast();
  const [title, setTitle] = useState(initialData?.title || "About Me");
  const [items, setItems] = useState<ParagraphItem[]>(() =>
    (initialData?.paragraphs?.length
      ? initialData.paragraphs
      : ["Hi, I'm dsuryansh..."]
    ).map((text, idx) => makeParagraphItem(text, idx))
  );
  const [saving, setSaving] = useState(false);
  const [savedRecently, setSavedRecently] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    setSavedRecently(false);
    try {
      await updateAbout(
        title,
        items.map((item) => item.text)
      );
      setSavedRecently(true);
      pushToast("About section saved");
      setTimeout(() => setSavedRecently(false), 3000);
    } catch (e) {
      console.error(e);
      pushToast("Failed to save About section", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <AdminPageHeader
        eyebrow="Identity"
        title="About Section"
        description="Edit and reorder the story paragraphs displayed in the About block reveal section."
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              aria-pressed={showPreview}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white cursor-pointer"
            >
              <Eye size={14} aria-hidden="true" />
              <span>{showPreview ? "Edit Mode" : "Preview"}</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="bg-[#84b897] hover:bg-[#95cca8] text-black px-5 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              {saving ? (
                <span>Saving...</span>
              ) : savedRecently ? (
                <>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <Save size={15} aria-hidden="true" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </>
        }
      />

      {showPreview ? (
        <div className="bg-[#0b0d0c] border border-white/10 p-6 sm:p-10 rounded-2xl space-y-5">
          <h2 className="text-xs uppercase tracking-[0.2em] text-[#84b897] font-semibold">
            {title}
          </h2>
          <div className="space-y-5 text-lg sm:text-xl text-white/80 leading-relaxed max-w-3xl">
            {items
              .filter((item) => item.text.trim())
              .map((item) => (
                <p key={item.id}>{item.text}</p>
              ))}
          </div>
        </div>
      ) : (
        <div className="bg-[#0b0d0c] border border-white/10 p-6 sm:p-8 rounded-2xl space-y-6">
          <div>
            <label
              htmlFor="about-title-input"
              className="block text-xs font-medium mb-2 text-white/70"
            >
              Section Heading
            </label>
            <input
              id="about-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full max-w-md bg-[#050505] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-white/70">
                Paragraphs ({items.length}) — drag handle to reorder
              </span>
            </div>

            <Reorder.Group
              axis="y"
              values={items}
              onReorder={setItems}
              className="flex flex-col gap-3.5"
            >
              {items.map((item, idx) => (
                <Reorder.Item
                  key={item.id}
                  value={item}
                  className="flex gap-3 group bg-[#050505] border border-white/10 rounded-2xl p-3 relative"
                >
                  <div
                    className="flex items-center justify-center px-1.5 cursor-grab active:cursor-grabbing text-white/30 hover:text-white transition-colors"
                    title="Drag to reorder"
                  >
                    <GripVertical size={18} aria-hidden="true" />
                  </div>
                  <textarea
                    aria-label={`Paragraph ${idx + 1}`}
                    value={item.text}
                    onChange={(e) => {
                      const nextText = e.target.value;
                      setItems((prev) =>
                        prev.map((x) =>
                          x.id === item.id ? { ...x, text: nextText } : x
                        )
                      );
                    }}
                    rows={4}
                    className="flex-1 bg-transparent text-sm text-white leading-relaxed focus:outline-none resize-none py-1.5"
                    placeholder="Write a paragraph here..."
                  />
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => prev.filter((x) => x.id !== item.id))
                      }
                      aria-label={`Remove paragraph ${idx + 1}`}
                      className="p-2 bg-red-500/10 text-red-400 rounded-xl hover:bg-red-500/20 transition-colors opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </Reorder.Item>
              ))}
            </Reorder.Group>

            <button
              type="button"
              onClick={() =>
                setItems((prev) => [...prev, makeParagraphItem("", prev.length)])
              }
              className="mt-5 flex items-center justify-center gap-2 w-full py-3.5 border border-dashed border-white/15 rounded-2xl text-white/55 hover:text-white hover:border-[#84b897]/50 hover:bg-white/[0.02] transition-colors text-xs font-semibold cursor-pointer"
            >
              <Plus size={16} aria-hidden="true" />
              <span>Add Paragraph</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
