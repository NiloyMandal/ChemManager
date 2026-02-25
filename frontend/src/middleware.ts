import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

// Public routes - exact match only
const PUBLIC_EXACT_ROUTES = ["/"];
// Public routes - prefix match (login/register sub-paths)
const PUBLIC_PREFIX_ROUTES = ["/login", "/register"];

// Protected routes with allowed roles
const ROLE_ROUTES: Record<string, string[]> = {
  "/student": ["STUDENT"],
  "/admin": ["ADMIN"],
  "/parent": ["PARENT"],
  "/teacher": ["TEACHER", "ADMIN"],
};

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Public routes - allow access (exact match for "/", prefix match for others)
  if (
    PUBLIC_EXACT_ROUTES.includes(pathname) ||
    PUBLIC_PREFIX_ROUTES.some((route) => pathname.startsWith(route))
  ) {
    return NextResponse.next();
  }

  // Protected routes - must be authenticated and have correct role
  const matchedRoute = Object.keys(ROLE_ROUTES).find((route) =>
    pathname.startsWith(route),
  );

  if (matchedRoute) {
    if (!req.auth?.user) {
      // Redirect unauthenticated users to login
      const loginUrl = new URL("/login", req.nextUrl.origin);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Check role-based access
    const userRole = (req.auth.user as { role?: string }).role || "STUDENT";
    const allowedRoles = ROLE_ROUTES[matchedRoute];
    if (!allowedRoles.includes(userRole)) {
      // Redirect unauthorized users to their appropriate dashboard
      const roleRedirects: Record<string, string> = {
        STUDENT: "/student",
        ADMIN: "/admin",
        PARENT: "/parent",
        TEACHER: "/teacher",
      };
      const redirectUrl = new URL(
        roleRedirects[userRole] || "/",
        req.nextUrl.origin,
      );
      return NextResponse.redirect(redirectUrl);
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
