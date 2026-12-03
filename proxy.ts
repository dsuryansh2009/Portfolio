import { NextResponse } from "next/server";
import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

function isLocalDevHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return (
    process.env.NODE_ENV === "development" &&
    (normalized === "localhost" || normalized === "127.0.0.1" || normalized === "::1")
  );
}

export const proxy = auth((req) => {
  const { pathname, search, hostname } = req.nextUrl;

  if (isLocalDevHost(hostname)) {
    return NextResponse.next();
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const userEmail = req.auth?.user?.email?.trim().toLowerCase();
  const isAuthorized = Boolean(
    req.auth && adminEmail && userEmail && userEmail === adminEmail
  );

  const isAuthPage =
    pathname.startsWith("/admin/login") || pathname.startsWith("/admin/error");

  if (isAuthPage) {
    if (isAuthorized && pathname.startsWith("/admin/login")) {
      return NextResponse.redirect(new URL("/admin", req.url));
    }
    return NextResponse.next();
  }

  if (!isAuthorized) {
    const from = search ? `${pathname}${search}` : pathname;
    return NextResponse.redirect(
      new URL(`/admin/login?callbackUrl=${encodeURIComponent(from)}`, req.url)
    );
  }

  return NextResponse.next();
});

export default proxy;

export const config = {
  matcher: ["/admin/:path*"],
};
