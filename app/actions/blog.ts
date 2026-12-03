"use server";
import { isAdminSession, requireAdmin } from "@/lib/admin-auth";
import { v2 as cloudinary } from "cloudinary";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { blogPosts } from "@/data/blog";
import type { Prisma } from "@prisma/client";

export interface BlogMediaItem {
  type: "image" | "video" | "audio" | "pdf";
  url: string;
  name?: string;
}

export interface BlogLinkItem {
  title: string;
  url: string;
}

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

let seedChecked = false;

// Helper to seed initial posts if they don't exist (checked once per server instance)
async function ensureSeedPosts() {
  if (seedChecked) return;
  const count = await prisma.post.count({ where: { id: "post-1" } });
  if (count === 0) {
    for (const post of blogPosts) {
      await prisma.post.create({
        data: {
          id: post.id,
          content: post.content,
          authorName: post.authorName || "dsuryansh", // Seed posts are typically by admin
          createdAt: new Date(post.date),
          media: post.media ? (post.media as unknown as Prisma.InputJsonValue) : undefined,
          link: post.link ? (post.link as unknown as Prisma.InputJsonValue) : undefined,
        }
      });
    }
  }
  seedChecked = true;
}

export async function getPosts(type: "visitor" | "dsuryansh") {
  await ensureSeedPosts();

  const posts = await prisma.post.findMany({
    where: {
      authorName: type === "dsuryansh" ? "dsuryansh" : { not: "dsuryansh" }
    },
    orderBy: { createdAt: "desc" },
    include: {
      comments: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  return posts.map(p => ({
    id: p.id,
    content: p.content,
    authorName: p.authorName ?? undefined,
    createdAtIso: p.createdAt.toISOString(),
    date: p.createdAt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    }),
    media: p.media ? (p.media as unknown as BlogMediaItem[]) : undefined,
    link: p.link ? (p.link as unknown as BlogLinkItem) : undefined,
    likes: p.likes,
    dislikes: p.dislikes,
    comments: p.comments.map(c => ({
      id: c.id,
      authorName: c.authorName,
      text: c.text,
      timestamp: c.createdAt.toISOString(),
      likes: c.likes,
      dislikes: c.dislikes,
    })),
  }));
}


export async function checkIsAdminAction(): Promise<boolean> {
  return isAdminSession();
}

export async function getAdminBlogPostsAction() {
  await requireAdmin();
  await ensureSeedPosts();

  const posts = await prisma.post.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { comments: true } },
    },
  });

  return posts.map((p) => ({
    id: p.id,
    content: p.content,
    authorName: p.authorName ?? "Anonymous",
    createdAtIso: p.createdAt.toISOString(),
    date: p.createdAt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
    media: p.media ? (p.media as unknown as BlogMediaItem[]) : undefined,
    link: p.link ? (p.link as unknown as BlogLinkItem) : undefined,
    likes: p.likes,
    dislikes: p.dislikes,
    commentCount: p._count.comments,
  }));
}

export async function createPostAction(data: { content: string, authorName: string, media?: BlogMediaItem[], link?: BlogLinkItem }) {
  const isAdmin = await isAdminSession();

  let authorName = data.authorName?.trim() || "Anonymous";
  if (!isAdmin) {
    if (authorName.toLowerCase() === "dsuryansh" || authorName.toLowerCase() === "suryansh") {
      authorName = "Visitor (Anonymous)";
    }
  }

  const newPost = await prisma.post.create({
    data: {
      content: data.content,
      authorName: authorName,
      media: data.media ? (data.media as unknown as Prisma.InputJsonValue) : undefined,
      link: data.link ? (data.link as unknown as Prisma.InputJsonValue) : undefined,
    }
  });
  revalidatePath("/blog");
  revalidatePath("/admin/blog");
  revalidatePath("/admin");
  revalidatePath("/sitemap.xml");
  return newPost.id;
}

export async function updatePostAction(id: string, data: { content?: string, media?: BlogMediaItem[], link?: BlogLinkItem }) {
  await requireAdmin();

  await prisma.post.update({
    where: { id },
    data: {
      content: data.content,
      media: data.media ? (data.media as unknown as Prisma.InputJsonValue) : undefined,
      link: data.link ? (data.link as unknown as Prisma.InputJsonValue) : undefined,
    }
  });
  revalidatePath("/blog");
  revalidatePath("/admin/blog");
  revalidatePath("/admin");
  revalidatePath(`/blog/post/${id}`);
  revalidatePath("/sitemap.xml");
}

export async function deletePostAction(id: string) {
  await requireAdmin();

  await prisma.post.delete({ where: { id } });
  revalidatePath("/blog");
  revalidatePath("/admin/blog");
  revalidatePath("/admin");
  revalidatePath(`/blog/post/${id}`);
  revalidatePath("/sitemap.xml");
}

export async function getPostInteractions(postId: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      likes: true,
      dislikes: true,
      comments: {
        orderBy: { createdAt: "desc" }
      }
    }
  });

  if (!post) return { postLikes: 0, postDislikes: 0, comments: [] };

  return {
    postLikes: post.likes,
    postDislikes: post.dislikes,
    comments: post.comments.map(c => ({
      id: c.id,
      authorName: c.authorName,
      text: c.text,
      timestamp: c.createdAt.toISOString(),
      likes: c.likes,
      dislikes: c.dislikes
    }))
  };
}

export async function reactToPostAction(postId: string, type: "like" | "dislike", amount: number) {
  await prisma.post.update({
    where: { id: postId },
    data: {
      [type === "like" ? "likes" : "dislikes"]: { increment: amount }
    }
  });
}

export async function createCommentAction(postId: string, data: { authorName: string, text: string }) {
  const newComment = await prisma.comment.create({
    data: {
      authorName: data.authorName?.trim() || "Anonymous",
      text: data.text,
      postId
    }
  });
  return newComment.id;
}

export async function deleteCommentAction(id: string) {
  await requireAdmin();

  await prisma.comment.delete({ where: { id } });
  revalidatePath("/blog");
  revalidatePath("/admin/blog");
}

export async function reactToCommentAction(commentId: string, type: "like" | "dislike", amount: number) {
  await prisma.comment.update({
    where: { id: commentId },
    data: {
      [type === "like" ? "likes" : "dislikes"]: { increment: amount }
    }
  });
}

export async function getCloudinarySignatureForBlogAction() {
  await requireAdmin();

  const timestamp = Math.round(new Date().getTime() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder: "portfolio_blog" },
    process.env.CLOUDINARY_API_SECRET!
  );

  return {
    timestamp,
    signature,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
  };
}

export async function resolveGifUrlAction(raw: string): Promise<string> {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  // 1. Direct image/gif URL
  if (/\.(gif|png|jpg|jpeg|webp)(\?.*)?$/i.test(trimmed)) {
    return trimmed;
  }

  // 2. Tenor share link (e.g. https://tenor.com/view/...)
  if (trimmed.includes("tenor.com/view/")) {
    try {
      const res = await fetch(`https://tenor.com/oembed?url=${encodeURIComponent(trimmed)}`, {
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.thumbnail_url) {
          // Replace thumbnail preview (AAAAN) with animated GIF (AAAAC)
          return data.thumbnail_url.replace(/AAAA[A-Za-z0-9]/, "AAAAC").replace(/\.png$/, ".gif");
        }
      }
    } catch (e) {
      console.error("Failed to resolve Tenor URL via oEmbed", e);
    }
  }

  // 3. Tenor media link
  if (trimmed.includes("media.tenor.com") || trimmed.includes("c.tenor.com")) {
    return trimmed;
  }

  // 4. Giphy share link
  if (trimmed.includes("giphy.com")) {
    const idMatch = trimmed.match(/giphy\.com\/gifs\/(?:[^/]+-)?([a-zA-Z0-9]+)$/);
    if (idMatch && idMatch[1]) {
      return `https://media.giphy.com/media/${idMatch[1]}/giphy.gif`;
    }
  }

  return trimmed;
}
