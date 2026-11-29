import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import PortfolioClient from "@/app/(portfolio)/portfolio-client";
import {
  getCachedAbout,
  getCachedFeaturedScribbles,
  getCachedFolderBySlug,
  getCachedFolders,
  getCachedProjects,
} from "@/lib/queries";
import {
  AUTHOR_HANDLE,
  AUTHOR_NAME,
  PERSON_ID,
  SITE_NAME,
  SITE_URL,
  TWITTER_HANDLE,
  WEBSITE_ID,
  serializeJsonLd,
  toAbsoluteUrl,
} from "@/lib/seo";

export const revalidate = 60;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata(
  { params }: Props,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { slug } = await params;
  const folder = await getCachedFolderBySlug(slug);

  if (!folder) {
    return {
      title: "Gallery Not Found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const parentMetadata = await parent;
  const fallbackImages = parentMetadata.openGraph?.images || [];
  const firstImage = folder.images?.[0]?.imageUrl
    ? [{ url: toAbsoluteUrl(folder.images[0].imageUrl), alt: folder.images[0].title || folder.name }]
    : fallbackImages;

  const title = `${folder.name} Gallery`;
  const fullTitle = `${title} | ${SITE_NAME}`;
  const description =
    folder.description ||
    `Explore the ${folder.name} gallery curated by ${AUTHOR_NAME} (${AUTHOR_HANDLE}).`;

  return {
    title,
    description,
    alternates: {
      canonical: `/gallery/${slug}`,
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      url: `${SITE_URL}/gallery/${slug}`,
      images: firstImage,
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      creator: TWITTER_HANDLE,
      images: folder.images?.[0]?.imageUrl
        ? [toAbsoluteUrl(folder.images[0].imageUrl)]
        : fallbackImages.map((img) => (typeof img === "string" ? img : img.url)),
    },
  };
}

export default async function GalleryPage({ params }: Props) {
  const { slug } = await params;
  const [folder, folders, about, scribbles, projects] = await Promise.all([
    getCachedFolderBySlug(slug),
    getCachedFolders(),
    getCachedAbout(),
    getCachedFeaturedScribbles(),
    getCachedProjects(),
  ]);

  if (!folder) {
    notFound();
  }

  const defaultAbout = `Hi, I'm dsuryansh a student from India with a deep curiosity for AI, technology, and building things that leave an impression.\n\nI come from a small town, but I've never believed that ambition is defined by where you start. While preparing for competitive exams in high school, I spend every spare moment exploring artificial intelligence, experimenting with new ideas, and turning them into projects and experiences.\n\nThis website is a collection of that journey—my work, my thoughts, and the things I'm learning along the way. It's not a showcase of perfection; it's a record of progress.\n\nThanks for stopping by. I hope you find something here that inspires you as much as creating it inspires me.`;

  const galleryUrl = `${SITE_URL}/gallery/${slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ImageGallery",
        "@id": `${galleryUrl}#gallery`,
        name: folder.name,
        description:
          folder.description ||
          `${folder.name} gallery by ${AUTHOR_NAME} (${AUTHOR_HANDLE})`,
        url: galleryUrl,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        creator: { "@id": PERSON_ID },
        associatedMedia: (folder.images || []).map((img) => ({
          "@type": "ImageObject",
          contentUrl: toAbsoluteUrl(img.imageUrl),
          name: img.title || folder.name,
          ...(img.description ? { caption: img.description } : {}),
        })),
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
            name: folder.name,
            item: galleryUrl,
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
      <PortfolioClient
        initialActiveFolder={slug}
        initialFolders={folders}
        initialAboutContent={about ? about.paragraphs.join("\n\n") : defaultAbout}
        initialScribbles={scribbles}
        initialProjects={projects}
        heading={`${folder.name} Gallery — ${AUTHOR_NAME} (${AUTHOR_HANDLE})`}
      />
    </>
  );
}
