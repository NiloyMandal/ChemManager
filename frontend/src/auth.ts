import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";

export const { auth, signIn, signOut, handlers } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      async authorize(credentials) {
        // Simple mock authentication since there is no backend DB
        const email = credentials?.email as string;
        const password = credentials?.password as string;

        if (password !== "password") return null;

        if (email === "student@test.com") {
          return {
            id: "1",
            email: "student@test.com",
            name: "Test Student",
            role: "STUDENT" as const,
          };
        }
        if (email === "admin@test.com") {
          return {
            id: "2",
            email: "admin@test.com",
            name: "Test Admin",
            role: "ADMIN" as const,
          };
        }
        if (email === "teacher@test.com") {
          return {
            id: "3",
            email: "teacher@test.com",
            name: "Test Teacher",
            role: "TEACHER" as const,
          };
        }
        if (email === "parent@test.com") {
          return {
            id: "4",
            email: "parent@test.com",
            name: "Test Parent",
            role: "PARENT" as const,
          };
        }

        return null;
      },
    }),
  ],
});
