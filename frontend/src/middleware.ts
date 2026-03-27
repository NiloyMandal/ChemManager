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
};

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Public exact routes (e.g. landing page) - redirect logged-in users to their dashboard
  if (PUBLIC_EXACT_ROUTES.includes(pathname)) {
    if (req.auth?.user) {
      const userRole = (
        (req.auth.user as { role?: string }).role || "STUDENT"
      ).toUpperCase();
      const roleRedirects: Record<string, string> = {
        STUDENT: "/student",
        PARENT: "/parent",
        ADMIN: "/admin",
      };
      const targetDashboard = roleRedirects[userRole] || "/student";
      return NextResponse.redirect(
        new URL(targetDashboard, req.nextUrl.origin),
      );
    }
    return NextResponse.next();
  }

  // Public prefix routes (login, register) - redirect to dashboard if already logged in
  if (PUBLIC_PREFIX_ROUTES.some((route) => pathname.startsWith(route))) {
    if (req.auth?.user) {
      const userRole = (
        (req.auth.user as { role?: string }).role || "STUDENT"
      ).toUpperCase();
      const roleRedirects: Record<string, string> = {
        STUDENT: "/student",
        PARENT: "/parent",
        ADMIN: "/admin",
      };

      const targetDashboard = roleRedirects[userRole] || "/student";
      // Prevent infinite redirect if somehow we are already on the target dashboard (even though this block is for login/register)
      if (pathname !== targetDashboard) {
        return NextResponse.redirect(
          new URL(targetDashboard, req.nextUrl.origin),
        );
      }
    }
    return NextResponse.next();
  }

  // Handle cross-role dashboard access (e.g., Teacher navigating to /student directly after login)
  if (req.auth?.user) {
    const userRole = (
      (req.auth.user as { role?: string }).role || "STUDENT"
    ).toUpperCase();
    const roleRedirects: Record<string, string> = {
      STUDENT: "/student",
      ADMIN: "/admin",
      PARENT: "/parent",
    };
    const correctDashboard = roleRedirects[userRole] || "/student";

    // If user is trying to access a protected route that does NOT match their role's dashboard
    if (
      (pathname.startsWith("/student") && userRole !== "STUDENT") ||
      (pathname.startsWith("/admin") && !["ADMIN"].includes(userRole)) ||
      (pathname.startsWith("/parent") && userRole !== "PARENT")
    ) {
      return NextResponse.redirect(
        new URL(correctDashboard, req.nextUrl.origin),
      );
    }
  }

  // Protected routes - must be authenticated and have correct role
  const matchedRoute = Object.keys(ROLE_ROUTES).find((route) =>
    pathname.startsWith(route),
  );

  if (matchedRoute) {
    if (!req.auth?.user) {
      // Redirect unauthenticated users to login
      const loginUrl = new URL("/login", req.nextUrl.origin);
      loginUrl.searchParams.set("callbackUrl", pathname + req.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }

    // Check role-based access
    const userRole = (
      (req.auth.user as { role?: string }).role || "STUDENT"
    ).toUpperCase();
    const allowedRoles = ROLE_ROUTES[matchedRoute];
    if (!allowedRoles.includes(userRole)) {
      // Redirect unauthorized users to their appropriate dashboard
      const roleRedirects: Record<string, string> = {
        STUDENT: "/student",
        PARENT: "/parent",
        ADMIN: "/admin",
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/auth|backend/).*)"],
};
