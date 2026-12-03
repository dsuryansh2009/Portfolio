"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";

export async function getProjects() {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { createdAt: "asc" },
    });
    return projects;
  } catch (error) {
    console.error("Error fetching projects:", error);
    return [];
  }
}

export async function createProjectAction(data: {
  title: string;
  description: string;
  tags: string[];
  imageUrl: string;
  link?: string;
  github?: string;
}) {
  await requireAdmin();

  try {
    const project = await prisma.project.create({
      data: {
        title: data.title.trim(),
        description: data.description.trim(),
        tags: data.tags.map((t) => t.trim()).filter(Boolean),
        imageUrl: data.imageUrl.trim(),
        link: data.link?.trim() || null,
        github: data.github?.trim() || null,
      },
    });
    revalidatePath("/admin/projects");
    revalidatePath("/admin");
    revalidatePath("/");
    return { success: true as const, project };
  } catch (error) {
    console.error("Error creating project:", error);
    return { success: false as const, error: "Failed to create project" };
  }
}

export async function updateProjectAction(
  id: string,
  data: {
    title: string;
    description: string;
    tags: string[];
    imageUrl: string;
    link?: string;
    github?: string;
  }
) {
  await requireAdmin();

  try {
    const project = await prisma.project.update({
      where: { id },
      data: {
        title: data.title.trim(),
        description: data.description.trim(),
        tags: data.tags.map((t) => t.trim()).filter(Boolean),
        imageUrl: data.imageUrl.trim(),
        link: data.link?.trim() || null,
        github: data.github?.trim() || null,
      },
    });
    revalidatePath("/admin/projects");
    revalidatePath("/admin");
    revalidatePath("/");
    return { success: true as const, project };
  } catch (error) {
    console.error("Error updating project:", error);
    return { success: false as const, error: "Failed to update project" };
  }
}

export async function deleteProjectAction(id: string) {
  await requireAdmin();

  try {
    await prisma.project.delete({
      where: { id },
    });
    revalidatePath("/admin/projects");
    revalidatePath("/admin");
    revalidatePath("/");
    return { success: true as const };
  } catch (error) {
    console.error("Error deleting project:", error);
    return { success: false as const, error: "Failed to delete project" };
  }
}
