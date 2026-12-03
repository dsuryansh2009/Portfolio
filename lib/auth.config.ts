import GitHub from "next-auth/providers/github"
import type { NextAuthConfig } from "next-auth"

export const authConfig = {
  providers: [GitHub],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ user }) {
      const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
      const userEmail = user.email?.trim().toLowerCase()
      if (adminEmail && userEmail && userEmail === adminEmail) {
        return true
      }
      return false // Unauthorized
    },
    async session({ session }) {
      return session
    }
  },
  pages: {
    signIn: "/admin/login",
    error: "/admin/error",
  }
} satisfies NextAuthConfig
