import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnDashboard =
        nextUrl.pathname.startsWith("/student") ||
        nextUrl.pathname.startsWith("/admin") ||
        nextUrl.pathname.startsWith("/parent");

      if (isOnDashboard) {
        if (isLoggedIn) return true;
        return false; // Redirect unauthenticated users to login page
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user && user.role) {
        token.role = user.role;
        if (user.token) {
          token.backendToken = user.token;
        }
        // Store backend token issue time for expiry tracking (24h)
        token.backendTokenIssuedAt = Date.now();
      }
      // Check if backend token has expired (24 hours)
      if (token.backendTokenIssuedAt) {
        const elapsed = Date.now() - (token.backendTokenIssuedAt as number);
        const twentyFourHours = 24 * 60 * 60 * 1000;
        if (elapsed > twentyFourHours) {
          // Token expired — clear it and mark as expired for session callback
          token.backendToken = undefined;
          token.role = undefined;
          token.expired = true;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.expired) {
        // Token has expired — signal error to client so it can redirect to login
        session.error = "TokenExpired";
      }
      if (session.user && token.role) {
        session.user.role = token.role as "STUDENT" | "ADMIN" | "PARENT";
        if (token.backendToken) {
          session.user.token = token.backendToken as string;
        }
      }
      return session;
    },
  },
  providers: [], // Add providers with an empty array for now
} satisfies NextAuthConfig;
