import { DefaultSession } from "next-auth";
import { UserRole } from "./index";

declare module "next-auth" {
  interface Session {
    user: {
      role: UserRole;
      token?: string;
      id?: string;
    } & DefaultSession["user"];
    error?: string;
  }

  interface User {
    role: UserRole;
    token?: string;
    id?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: UserRole;
    backendToken?: string;
    expired?: boolean;
  }
}
