import { requireAdminOrRedirect } from "@/lib/admin-auth";
import { getAdminBlogPostsAction } from "@/app/actions/blog";
import BlogClient from "./client";

export const dynamic = "force-dynamic";

export default async function AdminBlogPage() {
  await requireAdminOrRedirect();
  const allPosts = await getAdminBlogPostsAction();

  return <BlogClient initialPosts={allPosts} />;
}
