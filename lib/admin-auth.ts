import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  if (!adminEmail || !email) return false;
  return email.trim().toLowerCase() === adminEmail.toLowerCase();
}

function isLocalhostHeader(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const hostname = hostHeader.replace(/^\[|\]$/g, "").split(":")[0].toLowerCase();
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

async function isLocalDevRequest(): Promise<boolean> {
  if (process.env.NODE_ENV !== "development") return false;
  try {
    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host");
    return isLocalhostHeader(host);
  } catch {
    return false;
  }
}

export const getAdminSession = cache(async () => {
  const session = await auth();
  if (session && isAuthorizedAdminEmail(session.user?.email)) {
    return session;
  }

  if (await isLocalDevRequest()) {
    return {
      user: {
        name: "Local Admin (Dev)",
        email: process.env.ADMIN_EMAIL?.trim() || "local-dev@localhost",
        image: null,
      },
      expires: new Date(Date.now() + 86_400_000).toISOString(),
    };
  }

  return null;
});

export async function isAdminSession(): Promise<boolean> {
  const session = await getAdminSession();
  return Boolean(session);
}

export async function requireAdmin() {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session;
}

export async function requireAdminOrRedirect() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  return session;
}
