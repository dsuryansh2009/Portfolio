export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://dsuryansh.com"
).replace(/\/+$/, "");

export const AUTHOR_NAME = "Suryansh Kumar";
export const AUTHOR_HANDLE = "dsuryansh";
export const SITE_NAME = "Suryansh Kumar (dsuryansh)";
export const TWITTER_HANDLE = "@dsuryansh2009";
export const CONTACT_EMAIL = "dsuryansh@proton.me";

export const DEFAULT_TITLE =
  "Suryansh Kumar (dsuryansh) — AI Developer & Portfolio";
export const DEFAULT_DESCRIPTION =
  "Portfolio of Suryansh Kumar (dsuryansh), a student and AI developer from India showcasing AI projects, writing, photography, sketches, and tech experiments.";

export const SAME_AS_PROFILES = [
  "https://github.com/dsuryansh2009",
  "https://x.com/dsuryansh2009",
  "https://substack.com/@ilikehedgehogs",
  "https://www.instagram.com/hedghog_glazer/",
  "https://www.threads.net/@hedgehog_glazer",
  "https://letterboxd.com/dsuryansh/",
  "https://anilist.co/user/Dsuryansh/",
  "https://serializd.com/user/Dsuryansh",
  "https://last.fm/user/d_suryansh",
  "https://open.spotify.com/user/314vp6s4axooafqfsu43k3tj55xm",
  "https://discord.com/users/973202333381038080",
] as const;

export const PERSON_ID = `${SITE_URL}/#person`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export function toAbsoluteUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return SITE_URL;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function getPersonJsonLd() {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: AUTHOR_NAME,
    alternateName: AUTHOR_HANDLE,
    url: SITE_URL,
    image: `${SITE_URL}/opengraph-image`,
    email: `mailto:${CONTACT_EMAIL}`,
    jobTitle: "Student & AI Developer",
    description: DEFAULT_DESCRIPTION,
    homeLocation: {
      "@type": "Country",
      name: "India",
    },
    knowsAbout: [
      "Artificial Intelligence",
      "Next.js",
      "Tailwind CSS",
      "Prisma",
      "Framer Motion",
      "Photography",
      "Sketching",
    ],
    sameAs: [...SAME_AS_PROFILES],
  };
}

export function getWebSiteJsonLd() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: `${AUTHOR_NAME} — ${AUTHOR_HANDLE} Portfolio`,
    alternateName: AUTHOR_HANDLE,
    url: SITE_URL,
    description: DEFAULT_DESCRIPTION,
    inLanguage: "en",
    author: { "@id": PERSON_ID },
    publisher: { "@id": PERSON_ID },
  };
}

export function buildPostTitle(
  content: string,
  authorName: string | null | undefined,
  createdAt: Date,
  linkTitle?: string
): string {
  const author = authorName?.trim() || "Anonymous";
  const cleaned = content.replace(/\s+/g, " ").trim();

  if (cleaned) {
    const maxLen = 46;
    const snippet =
      cleaned.length > maxLen
        ? `${cleaned.slice(0, maxLen).replace(/\s+\S*$/, "")}…`
        : cleaned;
    return `${snippet} — ${author}`;
  }

  if (linkTitle?.trim()) {
    return `${linkTitle.trim()} — ${author}`;
  }

  const formattedDate = createdAt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `Post by ${author} (${formattedDate})`;
}

export function buildPostExcerpt(
  content: string,
  authorName: string | null | undefined,
  linkTitle?: string
): string {
  const author = authorName?.trim() || "Anonymous";
  const cleaned = content.replace(/\s+/g, " ").trim();

  if (cleaned) {
    if (cleaned.length <= 155) return cleaned;
    return `${cleaned.slice(0, 152).replace(/\s+\S*$/, "")}...`;
  }

  if (linkTitle?.trim()) {
    return `${linkTitle.trim()} — shared by ${author} on Suryansh Kumar (dsuryansh)'s blog.`;
  }

  return `Read this post by ${author} on Suryansh Kumar (dsuryansh)'s blog.`;
}
