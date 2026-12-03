import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter, Lora, Martel } from "next/font/google";
import "@/styles/globals.css";
import GlobalEffects from "@/components/layout/global-effects";
import SmoothScroll from "@/components/layout/smooth-scroll";
import MobileDeviceWarning from "@/components/common/mobile-device-warning";
import PreloadResources from "@/components/common/preload-resources";
import SiteAnalytics from "@/components/analytics/site-analytics";
import { Analytics } from "@vercel/analytics/react";
import {
  AUTHOR_NAME,
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  SITE_NAME,
  SITE_URL,
  TWITTER_HANDLE,
  getPersonJsonLd,
  getWebSiteJsonLd,
  serializeJsonLd,
} from "@/lib/seo";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const martel = Martel({
  variable: "--font-martel",
  weight: ["700", "800"],
  subsets: ["devanagari", "latin"],
  display: "swap",
});

const verificationGoogle = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
const verificationBing = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "Suryansh Kumar",
    "Suryansh",
    "dsuryansh",
    "dsuryansh portfolio",
    "Suryansh Kumar portfolio",
    "dsuryansh AI",
    "AI developer India",
    "Student developer portfolio",
  ],
  authors: [{ name: AUTHOR_NAME, url: SITE_URL }],
  creator: AUTHOR_NAME,
  publisher: AUTHOR_NAME,
  referrer: "origin-when-cross-origin",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    creator: TWITTER_HANDLE,
  },
  manifest: "/manifest.webmanifest",
  ...(verificationGoogle || verificationBing
    ? {
        verification: {
          ...(verificationGoogle ? { google: verificationGoogle } : {}),
          ...(verificationBing
            ? { other: { "msvalidate.01": verificationBing } }
            : {}),
        },
      }
    : {}),
};

export const viewport: Viewport = {
  themeColor: "#050505",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const baseJsonLd = {
    "@context": "https://schema.org",
    "@graph": [getPersonJsonLd(), getWebSiteJsonLd()],
  };

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} ${lora.variable} ${martel.variable} antialiased`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#050505] overflow-x-hidden min-h-screen"
      >
        <PreloadResources />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(baseJsonLd) }}
        />
        <SmoothScroll>
          <GlobalEffects />
          <MobileDeviceWarning />
          <SiteAnalytics />
          {children}
          <Analytics />
        </SmoothScroll>
      </body>
    </html>
  );
}
