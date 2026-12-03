"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createProjectAction,
  deleteProjectAction,
  updateProjectAction,
} from "@/app/actions/project";
import {
  Edit2,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { FaGithub } from "react-icons/fa";
import {
  AdminPageHeader,
  ConfirmDialog,
  useAdminToast,
} from "@/components/admin/admin-ui";

interface AdminProject {
  id: string;
  title: string;
  description: string;
  tags: string[];
  imageUrl: string;
  link?: string | null;
  github?: string | null;
}

export default function ProjectsClient({
  initialProjects,
}: {
  initialProjects: AdminProject[];
}) {
  const router = useRouter();
  const { pushToast } = useAdminToast();
  const [projects, setProjects] = useState<AdminProject[]>(initialProjects);
  const [isEditing, setIsEditing] = useState(false);
  const [currentProject, setCurrentProject] = useState<AdminProject | null>(null);
  const [search, setSearch] = useState("");
  const [pendingDelete, setPendingDelete] = useState<AdminProject | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [prevInitialProjects, setPrevInitialProjects] = useState<AdminProject[]>(initialProjects);

  if (initialProjects !== prevInitialProjects) {
    setPrevInitialProjects(initialProjects);
    setProjects(initialProjects);
  }

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    tags: "",
    imageUrl: "",
    link: "",
    github: "",
  });
  const [loading, setLoading] = useState(false);

  const filteredProjects = useMemo(() => {
    if (!search.trim()) return projects;
    const q = search.trim().toLowerCase();
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [projects, search]);

  const openNew = () => {
    setFormData({
      title: "",
      description: "",
      tags: "",
      imageUrl: "",
      link: "",
      github: "",
    });
    setCurrentProject(null);
    setIsEditing(true);
  };

  const openEdit = (project: AdminProject) => {
    setFormData({
      title: project.title,
      description: project.description,
      tags: project.tags.join(", "),
      imageUrl: project.imageUrl,
      link: project.link || "",
      github: project.github || "",
    });
    setCurrentProject(project);
    setIsEditing(true);
  };

  const closeForm = () => {
    setIsEditing(false);
    setCurrentProject(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const payload = {
      title: formData.title,
      description: formData.description,
      tags: formData.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      imageUrl: formData.imageUrl,
      link: formData.link || undefined,
      github: formData.github || undefined,
    };

    try {
      if (currentProject) {
        const res = await updateProjectAction(currentProject.id, payload);
        if (!res.success) throw new Error(res.error);
        setProjects((prev) =>
          prev.map((p) => (p.id === currentProject.id ? res.project : p))
        );
        pushToast("Project updated");
      } else {
        const res = await createProjectAction(payload);
        if (!res.success) throw new Error(res.error);
        setProjects((prev) => [...prev, res.project]);
        pushToast("Project created");
      }
      closeForm();
      router.refresh();
    } catch {
      pushToast("Failed to save project", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      const res = await deleteProjectAction(pendingDelete.id);
      if (!res.success) throw new Error(res.error);
      setProjects((prev) => prev.filter((p) => p.id !== pendingDelete.id));
      setPendingDelete(null);
      pushToast("Project deleted");
      router.refresh();
    } catch {
      pushToast("Failed to delete project", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isEditing) {
    return (
      <div className="space-y-6 pb-16">
        <AdminPageHeader
          eyebrow="Portfolio"
          title={currentProject ? `Edit: ${currentProject.title}` : "New Project"}
          description="Configure the project title, stack tags, preview image, and external links."
          actions={
            <button
              type="button"
              onClick={closeForm}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-medium text-white cursor-pointer"
            >
              <X size={14} aria-hidden="true" />
              <span>Cancel</span>
            </button>
          }
        />

        <div className="bg-[#0b0d0c] border border-white/10 p-6 sm:p-8 rounded-2xl">
          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-5">
                <div>
                  <label className="block text-xs font-medium mb-2 text-white/70">
                    Title
                  </label>
                  <input
                    required
                    value={formData.title}
                    onChange={(e) =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                    className="w-full bg-[#050505] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897]"
                    placeholder="Project Title"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-2 text-white/70">
                    Description
                  </label>
                  <textarea
                    required
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    rows={4}
                    className="w-full bg-[#050505] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897] resize-none"
                    placeholder="Short description..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-2 text-white/70">
                    Tags (comma separated)
                  </label>
                  <input
                    required
                    value={formData.tags}
                    onChange={(e) =>
                      setFormData({ ...formData, tags: e.target.value })
                    }
                    className="w-full bg-[#050505] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897]"
                    placeholder="Next.js, Tailwind CSS, Prisma..."
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-medium text-white/70">
                  Image Preview
                </label>
                <div className="aspect-[4/3] rounded-2xl bg-[#050505] border border-white/10 overflow-hidden flex items-center justify-center">
                  {formData.imageUrl.trim() ? (
                    <img
                      src={formData.imageUrl.trim()}
                      alt="Project preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-white/25 text-xs">
                      <ImageIcon size={32} aria-hidden="true" />
                      <span>Preview appears here</span>
                    </div>
                  )}
                </div>
                <input
                  required
                  value={formData.imageUrl}
                  onChange={(e) =>
                    setFormData({ ...formData, imageUrl: e.target.value })
                  }
                  className="w-full bg-[#050505] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-[#84b897]"
                  placeholder="/images/projects/portfolio.png"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium mb-2 text-white/70">
                  Live URL (Optional)
                </label>
                <input
                  value={formData.link}
                  onChange={(e) =>
                    setFormData({ ...formData, link: e.target.value })
                  }
                  className="w-full bg-[#050505] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897]"
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-2 text-white/70">
                  GitHub URL (Optional)
                </label>
                <input
                  value={formData.github}
                  onChange={(e) =>
                    setFormData({ ...formData, github: e.target.value })
                  }
                  className="w-full bg-[#050505] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#84b897]"
                  placeholder="https://github.com/..."
                />
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-sm font-medium text-white/75 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 bg-[#84b897] hover:bg-[#95cca8] text-black rounded-xl text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Saving..." : "Save Project"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16">
      <AdminPageHeader
        eyebrow="Portfolio"
        title="Projects"
        description="Add, update, and organize the projects rendered on your portfolio showcase."
        actions={
          <button
            type="button"
            onClick={openNew}
            className="bg-[#84b897] hover:bg-[#95cca8] text-black px-4 py-2 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Project</span>
          </button>
        }
      />

      {projects.length > 0 && (
        <div className="flex justify-between items-center gap-3">
          <span className="text-xs text-white/45 tabular-nums">
            {filteredProjects.length} of {projects.length} projects
          </span>
          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              aria-hidden="true"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
            />
            <input
              type="search"
              aria-label="Search projects"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or tag..."
              className="w-full bg-[#0b0d0c] border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#84b897]"
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProjects.map((project) => (
          <div
            key={project.id}
            className="bg-[#0b0d0c] border border-white/10 rounded-2xl overflow-hidden flex flex-col group"
          >
            <div className="aspect-[4/3] bg-black/60 relative">
              {project.imageUrl ? (
                <img
                  src={project.imageUrl}
                  alt={project.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/20">
                  <ImageIcon size={40} aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <h2 className="font-semibold text-lg text-white mb-1.5">
                {project.title}
              </h2>
              <p className="text-white/55 text-xs leading-relaxed line-clamp-2 mb-4">
                {project.description}
              </p>

              <div className="flex flex-wrap gap-1.5 mb-5">
                {project.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="text-[11px] px-2.5 py-0.5 bg-white/5 border border-white/10 rounded-full text-white/75"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-3.5">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(project)}
                    aria-label={`Edit ${project.title}`}
                    className="p-2 bg-white/5 text-white/75 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
                  >
                    <Edit2 size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(project)}
                    aria-label={`Delete ${project.title}`}
                    className="p-2 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl hover:bg-red-500/20 transition-colors cursor-pointer"
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2.5 text-white/45">
                  {project.github && (
                    <a
                      href={project.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`GitHub repository for ${project.title}`}
                      className="hover:text-white transition-colors"
                    >
                      <FaGithub size={15} aria-hidden="true" />
                    </a>
                  )}
                  {project.link && (
                    <a
                      href={project.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Live URL for ${project.title}`}
                      className="hover:text-[#84b897] transition-colors"
                    >
                      <ExternalLink size={15} aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}

        {filteredProjects.length === 0 && (
          <div className="col-span-full py-16 text-center border border-dashed border-white/10 rounded-2xl">
            <p className="text-white/45 text-sm mb-4">
              {projects.length === 0
                ? "No projects added yet."
                : "No projects match your search."}
            </p>
            {projects.length === 0 && (
              <button
                type="button"
                onClick={openNew}
                className="bg-[#84b897] hover:bg-[#95cca8] text-black px-5 py-2 rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus size={15} aria-hidden="true" />
                <span>Add Your First Project</span>
              </button>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        busy={isDeleting}
        title={pendingDelete ? `Delete "${pendingDelete.title}"?` : "Delete Project?"}
        description="This permanently removes the project from your portfolio showcase."
      />
    </div>
  );
}
