"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { LoginSchema, RegisterSchema } from "@/lib/validation";

export async function login(
  _prevState: string | undefined,
  formData: FormData,
) {
  const parsed = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return parsed.error.issues.map((e) => e.message).join(", ");
  }

  // Determine the dashboard redirect based on email (demo accounts)
  const email = parsed.data.email;
  const roleDashboards: Record<string, string> = {
    "student@test.com": "/student",
    "admin@test.com": "/admin",
    "teacher@test.com": "/teacher",
    "parent@test.com": "/parent",
  };
  const redirectTo = roleDashboards[email] || "/student";

  try {
    await signIn("credentials", {
      ...Object.fromEntries(formData),
      redirectTo,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return "Invalid email or password.";
        default:
          return "Something went wrong.";
      }
    }
    throw error; // Re-throw redirect
  }
}

export async function register(
  _prevState: string | undefined,
  formData: FormData,
) {
  const parsed = RegisterSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
    role: formData.get("role") || "STUDENT",
  });

  if (!parsed.success) {
    return parsed.error.issues.map((e) => e.message).join(", ");
  }

  // For demo purposes, attempt login with provided credentials
  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
    });
    return "Success";
  } catch (error) {
    if (error instanceof AuthError) {
      return "Registration is not available in demo mode. Please use an existing test account.";
    }
    throw error;
  }
}
