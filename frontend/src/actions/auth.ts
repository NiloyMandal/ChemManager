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

  try {
    await signIn("credentials", {
      ...Object.fromEntries(formData),
      redirectTo: "/", // Redirect to root so middleware can catch it and route appropriately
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

  try {
    // Server action runs server-side — must use absolute URL (proxy only handles client requests)
    const res = await fetch("http://127.0.0.1:5000/api/auth/register", {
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
      redirectTo: "/student", // Middleware will redirect to correct role dashboard
    });
    return "Success";
  } catch (error) {
    if (error instanceof AuthError) {
      return "Something went wrong during login after registration.";
    }
    throw error;
  }
}
