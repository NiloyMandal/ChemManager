/**
 * Unit tests for Zod validation schemas.
 */
import { describe, it, expect } from "vitest";
import { LoginSchema, RegisterSchema } from "@/lib/validation";

describe("LoginSchema", () => {
  it("accepts valid email and password", () => {
    const result = LoginSchema.safeParse({
      email: "user@example.com",
      password: "secure123",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid email", () => {
    const result = LoginSchema.safeParse({
      email: "not-an-email",
      password: "secure123",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages.some((m) => m.toLowerCase().includes("email"))).toBe(
        true,
      );
    }
  });

  it("rejects password shorter than 6 characters", () => {
    const result = LoginSchema.safeParse({
      email: "user@example.com",
      password: "abc",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages.some((m) => m.toLowerCase().includes("6"))).toBe(true);
    }
  });
});

describe("RegisterSchema", () => {
  it("accepts valid registration data", () => {
    const result = RegisterSchema.safeParse({
      email: "student@study.com",
      password: "password123",
      fullName: "John Doe",
      role: "STUDENT",
      contactNumber: "9876543210",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid role", () => {
    const result = RegisterSchema.safeParse({
      email: "student@study.com",
      password: "password123",
      fullName: "John Doe",
      role: "SUPERADMIN",
      contactNumber: "9876543210",
    });
    expect(result.success).toBe(false);
  });

  it("rejects fullName shorter than 2 characters", () => {
    const result = RegisterSchema.safeParse({
      email: "student@study.com",
      password: "password123",
      fullName: "A",
      role: "STUDENT",
      contactNumber: "9876543210",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message);
      expect(messages.some((m) => m.includes("2"))).toBe(true);
    }
  });

  it("rejects missing contact number", () => {
    const result = RegisterSchema.safeParse({
      email: "student@study.com",
      password: "password123",
      fullName: "John Doe",
      role: "STUDENT",
    });
    expect(result.success).toBe(false);
  });

  it("rejects contact number shorter than 7 characters", () => {
    const result = RegisterSchema.safeParse({
      email: "student@study.com",
      password: "password123",
      fullName: "John Doe",
      role: "STUDENT",
      contactNumber: "123",
    });
    expect(result.success).toBe(false);
  });
});
