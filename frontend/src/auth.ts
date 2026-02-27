import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";

export const { auth, signIn, signOut, handlers } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email", placeholder: "user@example.com" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string;
        const password = credentials?.password as string;

        // Validate credentials are provided
        if (!email || !password) {
          console.error("Missing email or password");
          return null;
        }

        try {
          console.log("[Auth] Attempting login for email:", email);
          
          // Server-side fetch requires absolute URL (Next.js rewrite proxy only handles client requests)
          const res = await fetch("http://127.0.0.1:5000/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });

          console.log("[Auth] Backend response status:", res.status);

          if (!res.ok) {
            const errorData = await res.json().catch(() => ({ message: "Unknown error" }));
            console.error("[Auth] Login failed:", res.status, errorData);
            return null;
          }

          const data = await res.json();
          console.log("[Auth] Login successful for:", data.email);

          // Validate response has required fields
          if (!data.id || !data.email || !data.name || !data.role || !data.token) {
            console.error("[Auth] Invalid response structure:", { id: !!data.id, email: !!data.email, name: !!data.name, role: !!data.role, token: !!data.token });
            return null;
          }

          // Map backend role to frontend role
          // Backend uses "teacher" but frontend uses "ADMIN"
          const roleMapping: Record<string, "STUDENT" | "ADMIN" | "PARENT"> = {
            student: "STUDENT",
            teacher: "ADMIN",  // Map teacher to ADMIN
            admin: "ADMIN",    // Also support admin for compatibility
            parent: "PARENT",
          };
          
          const backendRole = data.role.toLowerCase();
          const frontendRole = roleMapping[backendRole] || "STUDENT";

          return {
            id: String(data.id),
            email: data.email,
            name: data.name,
            role: frontendRole,
            token: data.token,
          };
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          if (errorMessage.includes("ECONNREFUSED") || errorMessage.includes("fetch failed")) {
            console.error("[Auth] Backend server is not running on http://127.0.0.1:5000");
            console.error("[Auth] Please start the backend with: cd backend && python -m flask run");
          } else {
            console.error("[Auth] Unexpected error during login:", errorMessage);
          }
          return null;
        }
      },
    }),
  ],
});
