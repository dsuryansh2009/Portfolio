import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default async function AdminErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  const message =
    error === "AccessDenied"
      ? "The signed-in GitHub account does not match the configured administrator email."
      : error === "Configuration"
        ? "Authentication configuration is incomplete on the server."
        : "Unable to verify administrator session.";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050505] text-white px-4">
      <div className="w-full max-w-md rounded-3xl bg-[#0c0d0c] border border-white/10 p-8 shadow-2xl">
        <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mb-6">
          <ShieldAlert size={22} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight mb-2">Access Restricted</h1>
        <p className="text-sm text-white/60 leading-relaxed mb-6">{message}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/login"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#84b897] text-black text-sm font-semibold hover:bg-[#95cca8] transition-colors"
          >
            Try Again
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:bg-white/10 text-sm font-medium transition-colors"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Site
          </Link>
        </div>
      </div>
    </div>
  );
}
