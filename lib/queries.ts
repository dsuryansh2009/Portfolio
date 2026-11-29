import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getAbout } from "@/app/actions/about";
import { getFolderBySlug, getFolders } from "@/app/actions/gallery";
import { getPosts } from "@/app/actions/blog";
import { getProjects } from "@/app/actions/project";
import { getFeaturedScribblesAction } from "@/app/actions/scribble";

export const getCachedAbout = cache(async () => {
  try {
    return await getAbout();
  } catch (error) {
    console.error("Failed to fetch about:", error);
    return null;
  }
});

export const getCachedFolders = cache(async () => {
  try {
    return await getFolders();
  } catch (error) {
    console.error("Failed to fetch gallery folders:", error);
    return [];
  }
});

export const getCachedFolderBySlug = cache(async (slug: string) => {
  try {
    return await getFolderBySlug(slug);
  } catch (error) {
    console.error(`Failed to fetch gallery folder (${slug}):`, error);
    return null;
  }
});

export const getCachedProjects = cache(async () => {
  try {
    return await getProjects();
  } catch (error) {
    console.error("Failed to fetch projects:", error);
    return [];
  }
});

export const getCachedFeaturedScribbles = cache(async () => {
  try {
    return await getFeaturedScribblesAction();
  } catch (error) {
    console.error("Failed to fetch featured scribbles:", error);
    return [];
  }
});

export const getCachedPosts = cache(async (tab: "visitor" | "dsuryansh") => {
  try {
    return await getPosts(tab);
  } catch (error) {
    console.error(`Failed to fetch posts (${tab}):`, error);
    return [];
  }
});

export const getRecentPostsForSchema = cache(async () => {
  try {
    return await prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
    });
  } catch (error) {
    console.error("Failed to fetch recent posts for schema:", error);
    return [];
  }
});

export const getPostById = cache(async (id: string) => {
  try {
    return await prisma.post.findUnique({
      where: { id },
    });
  } catch (error) {
    console.error(`Failed to fetch post (${id}):`, error);
    return null;
  }
});
