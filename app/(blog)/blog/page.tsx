import type { Metadata, ResolvingMetadata } from "next";
import BlogClient from "./blog-client";
import { auth } from "@/lib/auth";
import { getCachedPosts, getRecentPostsForSchema } from "@/lib/queries";
import {
  AUTHOR_HANDLE,
  AUTHOR_NAME,
  PERSON_ID,
  SITE_NAME,
  SITE_URL,
  TWITTER_HANDLE,
  WEBSITE_ID,
  buildPostTitle,
  serializeJsonLd,
} from "@/lib/seo";

const BLOG_TITLE = "Blog & Thoughts";
const BLOG_FULL_TITLE = `${BLOG_TITLE} | ${SITE_NAME}`;
const BLOG_DESCRIPTION =
  "Thoughts, updates, and experiments by Suryansh Kumar (dsuryansh) on AI, technology, and building projects.";

export async function generateMetadata(
  _props: unknown,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const parentMeta = await parent;
  const ogImages = parentMeta.openGraph?.images ?? [];

  return {
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    alternates: {
      canonical: "/blog",
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: SITE_NAME,
      title: BLOG_FULL_TITLE,
      description: BLOG_DESCRIPTION,
      url: `${SITE_URL}/blog`,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: BLOG_FULL_TITLE,
      description: BLOG_DESCRIPTION,
      creator: TWITTER_HANDLE,
      images: ogImages.map((img) => (typeof img === "string" ? img : img.url)),
    },
  };
}

export default async function BlogPage() {
  const [session, initialPosts, schemaPosts] = await Promise.all([
    auth(),
    getCachedPosts("dsuryansh"),
    getRecentPostsForSchema(),
  ]);

  const isAdmin = !!(
    session?.user?.email && session.user.email === process.env.ADMIN_EMAIL
  );

  const blogUrl = `${SITE_URL}/blog`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        "@id": `${blogUrl}#blog`,
        name: `${AUTHOR_NAME} (${AUTHOR_HANDLE}) — Blog & Thoughts`,
        url: blogUrl,
        description: BLOG_DESCRIPTION,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        author: { "@id": PERSON_ID },
        publisher: { "@id": PERSON_ID },
        blogPost: schemaPosts.map((post) => {
          const isSiteOwner =
            !post.authorName ||
            post.authorName.toLowerCase() === AUTHOR_HANDLE ||
            post.authorName.toLowerCase() === "suryansh";
          const linkObj = post.link as { title?: string; url?: string } | null;

          return {
            "@type": "BlogPosting",
            headline: buildPostTitle(
              post.content,
              post.authorName,
              post.createdAt,
              linkObj?.title
            ),
            articleBody: post.content,
            datePublished: post.createdAt.toISOString(),
            dateModified: (post.updatedAt || post.createdAt).toISOString(),
            author: isSiteOwner
              ? { "@id": PERSON_ID }
              : {
                  "@type": "Person",
                  name: post.authorName || "Anonymous",
                },
            url: `${SITE_URL}/blog/post/${post.id}`,
          };
        }),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Blog",
            item: blogUrl,
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <BlogClient
        initialIsAdmin={isAdmin}
        initialPosts={initialPosts}
        heading={`${BLOG_TITLE} — ${SITE_NAME}`}
      />
    </>
  );
}
