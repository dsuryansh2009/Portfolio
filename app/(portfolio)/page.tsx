import type { Metadata, ResolvingMetadata } from "next";
import PortfolioClient from "./portfolio-client";
import {
  getCachedAbout,
  getCachedFeaturedScribbles,
  getCachedFolders,
  getCachedProjects,
} from "@/lib/queries";
import {
  AUTHOR_HANDLE,
  AUTHOR_NAME,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  PERSON_ID,
  SITE_NAME,
  SITE_URL,
  TWITTER_HANDLE,
  WEBSITE_ID,
  serializeJsonLd,
  toAbsoluteUrl,
} from "@/lib/seo";

export const revalidate = 60;

export async function generateMetadata(
  _props: unknown,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const parentMeta = await parent;
  const ogImages = parentMeta.openGraph?.images ?? [];

  return {
    title: {
      absolute: DEFAULT_TITLE,
    },
    description: DEFAULT_DESCRIPTION,
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      url: SITE_URL,
      siteName: SITE_NAME,
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      creator: TWITTER_HANDLE,
      images: ogImages.map((img) => (typeof img === "string" ? img : img.url)),
    },
  };
}

export default async function PortfolioPage() {
  const [folders, about, scribbles, projects] = await Promise.all([
    getCachedFolders(),
    getCachedAbout(),
    getCachedFeaturedScribbles(),
    getCachedProjects(),
  ]);

  const defaultAbout = `Hi, I'm dsuryansh a student from India with a deep curiosity for AI, technology, and building things that leave an impression.\n\nI come from a small town, but I've never believed that ambition is defined by where you start. While preparing for competitive exams in high school, I spend every spare moment exploring artificial intelligence, experimenting with new ideas, and turning them into projects and experiences.\n\nThis website is a collection of that journey—my work, my thoughts, and the things I'm learning along the way. It's not a showcase of perfection; it's a record of progress.\n\nThanks for stopping by. I hope you find something here that inspires you as much as creating it inspires me.`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${SITE_URL}/#profilepage`,
        url: SITE_URL,
        name: DEFAULT_TITLE,
        description: DEFAULT_DESCRIPTION,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: { "@id": PERSON_ID },
        about: { "@id": PERSON_ID },
      },
      ...(projects.length > 0
        ? [
            {
              "@type": "ItemList",
              "@id": `${SITE_URL}/#projects`,
              name: `${AUTHOR_NAME} (${AUTHOR_HANDLE}) Projects`,
              itemListElement: projects.map((project, index) => ({
                "@type": "ListItem",
                position: index + 1,
                item: {
                  "@type": "CreativeWork",
                  name: project.title,
                  description: project.description,
                  ...(project.imageUrl
                    ? { image: toAbsoluteUrl(project.imageUrl) }
                    : {}),
                  ...(project.link ? { url: project.link } : {}),
                  ...(project.github ? { codeRepository: project.github } : {}),
                  keywords: project.tags.join(", "),
                  author: { "@id": PERSON_ID },
                },
              })),
            },
          ]
        : []),
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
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
        initialFolders={folders}
        initialAboutContent={about ? about.paragraphs.join("\n\n") : defaultAbout}
        initialScribbles={scribbles}
        initialProjects={projects}
        heading="Suryansh Kumar (dsuryansh) — AI Developer & Student Portfolio"
      />
    </>
  );
}
