import type { Metadata, ResolvingMetadata } from "next";
import { redirect } from "next/navigation";
import BlogClient from "@/app/(blog)/blog/blog-client";
import { auth } from "@/lib/auth";
import { getCachedPosts, getPostById } from "@/lib/queries";
import {
  AUTHOR_HANDLE,
  PERSON_ID,
  SITE_NAME,
  SITE_URL,
  TWITTER_HANDLE,
  WEBSITE_ID,
  buildPostExcerpt,
  buildPostTitle,
  serializeJsonLd,
  toAbsoluteUrl,
} from "@/lib/seo";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata(
  { params }: Props,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { id } = await params;
  const post = await getPostById(id);

  if (!post) {
    return {
      title: "Post Not Found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const parentMetadata = await parent;
  const fallbackImages = parentMetadata.openGraph?.images || [];
  const mediaList = Array.isArray(post.media)
    ? (post.media as { type?: string; url?: string; name?: string }[])
    : [];
  const firstImage = mediaList.find((m) => m.type === "image" && m.url);
  const imageUrl = firstImage?.url ? toAbsoluteUrl(firstImage.url) : undefined;

  const linkObj = post.link as { title?: string; url?: string } | null;
  const title = buildPostTitle(
    post.content,
    post.authorName,
    post.createdAt,
    linkObj?.title
  );
  const fullTitle = `${title} | ${SITE_NAME}`;
  const excerpt = buildPostExcerpt(post.content, post.authorName, linkObj?.title);

  return {
    title,
    description: excerpt,
    alternates: {
      canonical: `/blog/post/${post.id}`,
    },
    openGraph: {
      title: fullTitle,
      description: excerpt,
      url: `${SITE_URL}/blog/post/${post.id}`,
      siteName: SITE_NAME,
      locale: "en_IN",
      images: imageUrl
        ? [{ url: imageUrl, alt: firstImage?.name || title }]
        : fallbackImages,
      type: "article",
      publishedTime: post.createdAt.toISOString(),
      modifiedTime: (post.updatedAt || post.createdAt).toISOString(),
      authors: post.authorName ? [post.authorName] : [AUTHOR_HANDLE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: excerpt,
      creator: TWITTER_HANDLE,
      images: imageUrl
        ? [imageUrl]
        : fallbackImages.map((img) => (typeof img === "string" ? img : img.url)),
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { id } = await params;
  const post = await getPostById(id);

  if (!post) {
    return redirect("/blog");
  }

  const tab: "visitor" | "dsuryansh" =
    post.authorName === "dsuryansh" ? "dsuryansh" : "visitor";

  const [session, initialPosts] = await Promise.all([
    auth(),
    getCachedPosts(tab),
  ]);

  const isAdmin = !!(
    session?.user?.email && session.user.email === process.env.ADMIN_EMAIL
  );

  const linkObj = post.link as { title?: string; url?: string } | null;
  const mediaList = Array.isArray(post.media)
    ? (post.media as { type?: string; url?: string }[])
    : [];
  const firstImage = mediaList.find((m) => m.type === "image" && m.url);

  const headline = buildPostTitle(
    post.content,
    post.authorName,
    post.createdAt,
    linkObj?.title
  );
  const postUrl = `${SITE_URL}/blog/post/${post.id}`;
  const isSiteOwner =
    !post.authorName ||
    post.authorName.toLowerCase() === AUTHOR_HANDLE ||
    post.authorName.toLowerCase() === "suryansh";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${postUrl}#article`,
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": postUrl,
        },
        isPartOf: { "@id": WEBSITE_ID },
        headline,
        articleBody: post.content,
        datePublished: post.createdAt.toISOString(),
        dateModified: (post.updatedAt || post.createdAt).toISOString(),
        ...(firstImage?.url
          ? { image: toAbsoluteUrl(firstImage.url) }
          : {}),
        author: isSiteOwner
          ? { "@id": PERSON_ID }
          : {
              "@type": "Person",
              name: post.authorName || "Anonymous",
            },
        publisher: { "@id": PERSON_ID },
        url: postUrl,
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
            item: `${SITE_URL}/blog`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: headline,
            item: postUrl,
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
        initialTab={tab}
        heading={`${headline} — ${SITE_NAME}`}
      />
    </>
  );
}
