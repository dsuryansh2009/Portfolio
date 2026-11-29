import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getAbout } from "@/app/actions/about";
import { getFolderBySlug, getFolders } from "@/app/actions/gallery";
import { getPosts } from "@/app/actions/blog";
import { getFeaturedScribblesAction } from "@/app/actions/scribble";

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    await new Promise((r) => setTimeout(r, 300));
    return await fn();
  }
}

export const getCachedAbout = cache(async () => {
  try {
    return await withRetry(() => getAbout());
  } catch (error) {
    console.error("Failed to fetch about:", error);
    return null;
  }
});

export const getCachedFolders = cache(async () => {
  try {
    return await withRetry(() => getFolders());
  } catch (error) {
    console.error("Failed to fetch gallery folders:", error);
    return [];
  }
});

export const getCachedFolderBySlug = cache(async (slug: string) => {
  try {
    return await withRetry(() => getFolderBySlug(slug));
  } catch (error) {
    console.error(`Failed to fetch gallery folder (${slug}):`, error);
    return null;
  }
});

export const getCachedProjects = cache(async () => {
  try {
    return await withRetry(() =>
      prisma.project.findMany({
        orderBy: { createdAt: "asc" },
      })
    );
  } catch (error) {
    console.error("Failed to fetch projects:", error);
    return [];
  }
});

export const getCachedFeaturedScribbles = cache(async () => {
  try {
    return await withRetry(() => getFeaturedScribblesAction());
  } catch (error) {
    console.error("Failed to fetch featured scribbles:", error);
    return [];
  }
});

export const getCachedPosts = cache(async (tab: "visitor" | "dsuryansh") => {
  try {
    return await withRetry(() => getPosts(tab));
  } catch (error) {
    console.error(`Failed to fetch posts (${tab}):`, error);
    return [];
  }
});

export const getRecentPostsForSchema = cache(async () => {
  try {
    return await withRetry(() =>
      prisma.post.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
      })
    );
  } catch (error) {
    console.error("Failed to fetch recent posts for schema:", error);
    return [];
  }
});

export const getPostById = cache(async (id: string) => {
  try {
    return await withRetry(() =>
      prisma.post.findUnique({
        where: { id },
      })
    );
  } catch (error) {
    console.error(`Failed to fetch post (${id}):`, error);
    return null;
  }
});
