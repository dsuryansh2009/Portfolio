"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";

export async function getAbout() {
  const about = await prisma.about.findFirst({
    orderBy: { createdAt: "desc" },
  });
  return about;
}

export async function updateAbout(title: string, paragraphs: string[]) {
  await requireAdmin();

  const cleanedParagraphs = paragraphs.map((p) => p.trim()).filter(Boolean);
  const about = await prisma.about.create({
    data: {
      title: title.trim() || "About Me",
      paragraphs: cleanedParagraphs,
    },
  });

  revalidatePath("/");
  revalidatePath("/admin/about");
  revalidatePath("/admin");
  return about;
}
