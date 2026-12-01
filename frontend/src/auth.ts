import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";

const BACKEND_URL = (process.env.BACKEND_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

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
          return null;
        }

        try {
          // Server-side fetch requires absolute URL (Next.js rewrite proxy only handles client requests)
          const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });

          if (!res.ok) {
            return null;
          }

          const data = await res.json();

          // Validate response has required fields
          if (!data.id || !data.email || !data.name || !data.role || !data.token) {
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
          const frontendRole = roleMapping[backendRole];

          if (!frontendRole) {
            return null; // Deny auth for unknown roles
          }

          return {
            id: String(data.id),
            email: data.email,
            name: data.name,
            role: frontendRole,
            token: data.token,
          };
        } catch {
          return null;
        }
      },
    }),
  ],
});
