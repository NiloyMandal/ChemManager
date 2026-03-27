"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { isRedirectError } from "next/dist/client/components/redirect";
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
        case "OAuthSignInError":
          return "OAuth sign in failed.";
        case "OAuthCallbackError":
          return "OAuth callback failed.";
        case "EmailSignInError":
          return "Email sign in failed.";
        case "CallbackRouteError":
          return "Callback error.";
        default:
          return error.message || "Something went wrong.";
      }
    }
    if (isRedirectError(error)) {
      throw error; // Re-throw NextAuth redirect
    }
    return "Something went wrong.";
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
  const contactNumber = formData.get("contactNumber");

  const parsed = RegisterSchema.safeParse({
    email,
    password,
    fullName,
    role,
    contactNumber,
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
        phone: parsed.data.contactNumber,
      }),
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      return errorData.message || "Registration failed.";
    }

    return "Success";
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // Check for connection errors
    if (errorMessage.includes("ECONNREFUSED") || errorMessage.includes("fetch failed")) {
      return "Backend server is not running. Please start the backend with: cd backend && python -m flask run";
    }
    
    return "Something went wrong during registration.";
  }
}
