import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center text-white">
      <h1 className="text-3xl font-bold tracking-tight">Page Not Found</h1>
      <p className="mt-3 text-sm text-white/60">
        The page you are looking for could not be found.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-full border border-white/15 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
      >
        Back to Home
      </Link>
    </main>
  );
}
