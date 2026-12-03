"use server";

import { prisma } from "@/lib/prisma";
import { v2 as cloudinary } from "cloudinary";
import { requireAdmin } from "@/lib/admin-auth";
import { revalidatePath } from "next/cache";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

let hasCheckedSeedFolders = false;

async function ensureSeedFolders() {
  if (hasCheckedSeedFolders) return;
  const count = await prisma.galleryFolder.count();
  if (count === 0) {
    const defaultFolders = [
      { name: "U WANT ME ?", images: [{ title: "snapchat", url: "/images/u-want-me/1.jpg" }] },
      { name: "PHOTOGRAPHY", images: [{ title: "Beautiful landscape.", url: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/08f4d1ae-43ca-4879-80f4-c1e7969eef00/w=800" }] },
      { name: "SCREENSHOTS", images: [{ title: "Captured moment.", url: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/75367195-8fa6-4ff1-d0ce-68df4694a700/w=800" }] },
      { name: "MISCELLANEOUS", images: [{ title: "", url: "/images/miscellaneous/1791308248200.jpg" }] },
      { name: "MY SKETCHES", images: [
        { title: "Sketch of Asa Mitaka from Chainsaw Man I made it when I was in 9th grade, I was so addicted to her back then >.<.", url: "/images/my-sketches/asa.jpg" },
        { title: "Thought to paint this one but got too lazy lol", url: "/images/my-sketches/Luffy.jpg" },
        { title: "This was my Profile Picture everywhere at that time (8th 9th grade) this was my identity back then. Well guess who is she?                     shes Jinx from Arcane :>  ", url: "/images/my-sketches/jinx.jpg" },
        { title: "Well I drew many sketches on a sticky note but many got lost or sticjed somewhere else .. sad.", url: "/images/my-sketches/L.jpg" }
      ] },
    ];

    for (let i = 0; i < defaultFolders.length; i++) {
      const f = defaultFolders[i];
      const folder = await prisma.galleryFolder.create({
        data: {
          name: f.name,
          slug: f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
          displayOrder: i,
        }
      });
      for (let j = 0; j < f.images.length; j++) {
        const img = f.images[j];
        await prisma.galleryImage.create({
          data: {
            folderId: folder.id,
            title: img.title,
            imageUrl: img.url,
            cloudinaryPublicId: "seeded", // placeholder
            displayOrder: j,
          }
        });
      }
    }
  }
  hasCheckedSeedFolders = true;
}

export async function getFolders() {
  await ensureSeedFolders();
  return prisma.galleryFolder.findMany({
    orderBy: { displayOrder: "asc" },
    include: {
      images: {
        orderBy: { displayOrder: "asc" }
      },
      _count: {
        select: { images: true }
      }
    }
  });
}

export async function getFolderBySlug(slug: string) {
  return prisma.galleryFolder.findUnique({
    where: { slug },
    include: {
      images: {
        orderBy: { displayOrder: "asc" }
      }
    }
  });
}

export async function createFolderAction(data: { name: string, description?: string, coverImage?: string }) {
  await requireAdmin();

  const slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  if (!slug) {
    throw new Error("Folder name must contain letters or numbers");
  }

  // check if slug exists
  const existing = await prisma.galleryFolder.findUnique({ where: { slug } });
  if (existing) {
    throw new Error("Folder with this name already exists");
  }

  const folder = await prisma.galleryFolder.create({
    data: {
      name: data.name.trim(),
      slug,
      description: data.description?.trim() || null,
      coverImage: data.coverImage?.trim() || null,
    }
  });
  revalidatePath("/");
  revalidatePath("/admin/gallery");
  revalidatePath("/admin");
  revalidatePath("/sitemap.xml");
  return folder;
}

export async function updateFolderAction(id: string, data: { name?: string, description?: string, coverImage?: string }) {
  await requireAdmin();

  let slug;
  if (data.name) {
    slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  }

  const updated = await prisma.galleryFolder.update({
    where: { id },
    data: {
      ...data,
      slug: slug || undefined,
    }
  });
  revalidatePath("/");
  revalidatePath("/admin/gallery");
  revalidatePath("/admin");
  revalidatePath("/sitemap.xml");
  return updated;
}

export async function deleteFolderAction(id: string) {
  await requireAdmin();

  // Cloudinary image deletion should ideally happen here, but for now we'll just delete from DB.
  // We can fetch all images first to delete from Cloudinary.
  const images = await prisma.galleryImage.findMany({ where: { folderId: id } });
  for (const img of images) {
    if (img.cloudinaryPublicId === "seeded") continue;
    try {
      await cloudinary.uploader.destroy(img.cloudinaryPublicId);
    } catch (e) {
      console.error("Failed to delete from cloudinary", e);
    }
  }

  const deleted = await prisma.galleryFolder.delete({ where: { id } });
  revalidatePath("/");
  revalidatePath("/admin/gallery");
  revalidatePath("/admin");
  revalidatePath("/sitemap.xml");
  return deleted;
}

export async function getCloudinarySignatureAction() {
  await requireAdmin();

  const timestamp = Math.round(new Date().getTime() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder: "portfolio_gallery" },
    process.env.CLOUDINARY_API_SECRET!
  );

  return {
    timestamp,
    signature,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
  };
}

export async function saveGalleryImageAction(data: {
  folderId: string;
  title?: string;
  description?: string;
  cloudinaryPublicId: string;
  imageUrl: string;
  width: number;
  height: number;
}) {
  await requireAdmin();

  const img = await prisma.galleryImage.create({ data });
  revalidatePath("/");
  revalidatePath("/admin/gallery");
  revalidatePath("/admin");
  return img;
}

export async function updateImageAction(id: string, data: { title?: string, description?: string }) {
  await requireAdmin();

  const img = await prisma.galleryImage.update({
    where: { id },
    data
  });
  revalidatePath("/");
  revalidatePath("/admin/gallery");
  return img;
}

export async function deleteImageAction(id: string) {
  await requireAdmin();

  const image = await prisma.galleryImage.findUnique({ where: { id } });
  if (!image) throw new Error("Image not found");

  if (image.cloudinaryPublicId !== "seeded") {
    try {
      await cloudinary.uploader.destroy(image.cloudinaryPublicId);
    } catch (e) {
      console.error("Failed to delete from cloudinary", e);
    }
  }

  const deleted = await prisma.galleryImage.delete({ where: { id } });
  revalidatePath("/");
  revalidatePath("/admin/gallery");
  revalidatePath("/admin");
  return deleted;
}

export async function reorderFoldersAction(folderIds: string[]) {
  await requireAdmin();

  // Update displayOrder based on array index
  for (let i = 0; i < folderIds.length; i++) {
    await prisma.galleryFolder.update({
      where: { id: folderIds[i] },
      data: { displayOrder: i }
    });
  }
  revalidatePath("/");
  revalidatePath("/admin/gallery");
}

export async function reorderImagesAction(imageIds: string[]) {
  await requireAdmin();

  for (let i = 0; i < imageIds.length; i++) {
    await prisma.galleryImage.update({
      where: { id: imageIds[i] },
      data: { displayOrder: i }
    });
  }
  revalidatePath("/");
  revalidatePath("/admin/gallery");
}
