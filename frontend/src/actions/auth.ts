"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { LoginSchema, RegisterSchema } from "@/lib/validation";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:5000";

export async function login(
  _prevState: string | undefined,
  formData: FormData,
) {
  const email = formData.get("email");
  const password = formData.get("password");

  const parsed = LoginSchema.safeParse({
    email,
    password,
  });

  if (!parsed.success) {
    const errorMsg = parsed.error.issues.map((e) => e.message).join(", ");
    return errorMsg;
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/", // Redirect to root so middleware can catch it and route appropriately
    });
    return "Success";
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return "Invalid email or password.";
        case "AccessDenied":
          return "Access denied.";
        case "OAuthSignin":
          return "OAuth sign in failed.";
        case "OAuthCallback":
          return "OAuth callback failed.";
        case "EmailSignInError":
          return "Email sign in failed.";
        case "Callback":
          return "Callback error.";
        case "Default":
          return error.message || "An error occurred during sign in.";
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
  const email = formData.get("email");
  const password = formData.get("password");
  const fullName = formData.get("fullName");
  const role = (formData.get("role") || "STUDENT") as string;

  const parsed = RegisterSchema.safeParse({
    email,
    password,
    fullName,
    role,
  });

  if (!parsed.success) {
    const errorMsg = parsed.error.issues.map((e) => e.message).join(", ");
    return errorMsg;
  }

  try {
    // Server action runs server-side — must use absolute URL (proxy only handles client requests)
    const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: parsed.data.fullName,
        email: parsed.data.email,
        password: parsed.data.password,
        role: parsed.data.role,
      }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      return errorData.message || "Registration failed.";
    }

    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/", // Redirect to root so middleware can catch it and route appropriately
    });
    return "Success";
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // Check for connection errors
    if (errorMessage.includes("ECONNREFUSED") || errorMessage.includes("fetch failed")) {
      return "Backend server is not running. Please start the backend with: cd backend && python -m flask run";
    }
    
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return "Registration successful but login failed. Please try logging in manually.";
        default:
          return "Something went wrong during registration.";
      }
    }
    throw error; // Re-throw redirect
  }
}
