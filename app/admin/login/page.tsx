import Link from "next/link";
import { signIn } from "@/lib/auth";
import { ArrowLeft, Lock } from "lucide-react";
import { FaGithub } from "react-icons/fa";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const { callbackUrl, error } = await searchParams;
  const safeRedirectTo =
    callbackUrl && callbackUrl.startsWith("/admin") ? callbackUrl : "/admin";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050505] text-white px-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[540px] h-[540px] rounded-full bg-[#84b897]/10 blur-[120px]" />

      <div className="relative w-full max-w-md rounded-3xl bg-[#0c0d0c] border border-white/10 p-8 shadow-2xl">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#84b897] text-black flex items-center justify-center font-bold text-lg">
              S
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#84b897] font-semibold">
                dsuryansh
              </p>
              <h1 className="text-xl font-semibold tracking-tight">Admin Studio</h1>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-white/50 bg-white/5 border border-white/10 px-2.5 py-1 rounded-full">
            <Lock size={12} aria-hidden="true" />
            Protected
          </span>
        </div>

        <p className="text-sm text-white/60 leading-relaxed mb-6">
          Sign in with the authorized GitHub administrator account to manage content,
          moderate scribbles, and inspect live site analytics.
        </p>

        {error && (
          <div className="mb-5 rounded-xl bg-red-500/10 border border-red-500/25 px-4 py-3 text-xs text-red-300">
            Authentication failed ({error}). Ensure you sign in with the configured admin
            account.
          </div>
        )}

        <form
          action={async () => {
            "use server";
            await signIn("github", { redirectTo: safeRedirectTo });
          }}
        >
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2.5 bg-white text-black px-6 py-3 rounded-xl font-semibold text-sm hover:bg-[#84b897] transition-colors cursor-pointer"
          >
            <FaGithub size={18} aria-hidden="true" />
            <span>Continue with GitHub</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/10 flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs text-white/50 hover:text-white transition-colors"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Return to portfolio</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
