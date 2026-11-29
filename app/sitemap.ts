import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { getFolders } from "@/app/actions/gallery";
import { getProjects } from "@/app/actions/project";
import { SITE_URL, toAbsoluteUrl } from "@/lib/seo";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [foldersResult, postsResult, projectsResult] = await Promise.allSettled([
    getFolders(),
    prisma.post.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true, updatedAt: true },
    }),
    getProjects(),
  ]);

  const folders = foldersResult.status === "fulfilled" ? foldersResult.value : [];
  const posts = postsResult.status === "fulfilled" ? postsResult.value : [];
  const projects = projectsResult.status === "fulfilled" ? projectsResult.value : [];

  const latestPostDate =
    posts[0]?.updatedAt || posts[0]?.createdAt || new Date();

  const homeImages = projects
    .map((p) => p.imageUrl)
    .filter(Boolean)
    .map(toAbsoluteUrl);

  const routes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
      ...(homeImages.length > 0 ? { images: homeImages } : {}),
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: latestPostDate,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const folderRoutes: MetadataRoute.Sitemap = folders.map((folder) => {
    const folderImages = (folder.images || [])
      .map((img) => img.imageUrl)
      .filter(Boolean)
      .map(toAbsoluteUrl);

    return {
      url: `${SITE_URL}/gallery/${folder.slug}`,
      lastModified: folder.updatedAt || folder.createdAt || new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
      ...(folderImages.length > 0 ? { images: folderImages } : {}),
    };
  });

  const postRoutes: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${SITE_URL}/blog/post/${post.id}`,
    lastModified: post.updatedAt || post.createdAt,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  return [...routes, ...folderRoutes, ...postRoutes];
}
