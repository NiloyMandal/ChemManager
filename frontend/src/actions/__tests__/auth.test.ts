/**
 * Tests for the login and register server actions.
 *
 * These are "server action" functions that use signIn + fetch internally.
 * We mock both to test logic in isolation.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock @/auth (must be before import) ───────────────────────────
vi.mock("@/auth", () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
  auth: vi.fn(),
  handlers: {},
}));

// ── Mock next-auth (prevents next/server import chain) ────────────
vi.mock("next-auth", () => {
  class AuthError extends Error {
    type: string;
    constructor(message?: string) {
      super(message);
      this.type = "Default";
    }
  }
  return { AuthError };
});

import { login, register } from "@/actions/auth";
import { signIn } from "@/auth";

// ── Helpers ────────────────────────────────────────────────────────

function makeFormData(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.append(k, v);
  return fd;
}

// ── Tests ──────────────────────────────────────────────────────────

describe("login action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("calls signIn with valid credentials", async () => {
    vi.mocked(signIn).mockResolvedValue("Success");
    const fd = makeFormData({ email: "user@study.com", password: "password123" });

    await login(undefined, fd);
    expect(signIn).toHaveBeenCalledWith("credentials", {
      email: "user@study.com",
      password: "password123",
      redirectTo: "/",
    });
  });

  it("returns error for invalid email without calling signIn", async () => {
    const fd = makeFormData({ email: "not-email", password: "password123" });
    const result = await login(undefined, fd);
    expect(result).toContain("email");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("returns error for short password without calling signIn", async () => {
    const fd = makeFormData({ email: "user@study.com", password: "ab" });
    const result = await login(undefined, fd);
    expect(result).toContain("6");
    expect(signIn).not.toHaveBeenCalled();
  });
});

describe("register action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: registration backend call succeeds
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ message: "OK" }), { status: 201 })),
    );
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it("registers and returns Success without auto-sign-in", async () => {
    const fd = makeFormData({
      email: "new@study.com",
      password: "secure123",
      fullName: "New Student",
      role: "STUDENT",
      contactNumber: "9876543210",
    });

    const result = await register(undefined, fd);

    // Should have called backend register endpoint
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const fetchMock = global.fetch as unknown as ReturnType<typeof vi.fn>;
    const [fetchUrl] = fetchMock.mock.calls[0] as [string];
    expect(fetchUrl).toContain("/api/auth/register");

    // Should NOT auto-sign-in — user must log in manually
    expect(signIn).not.toHaveBeenCalled();
    expect(result).toBe("Success");
  });

  it("returns error message when backend rejects registration", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ message: "User already exists" }), { status: 409 }),
      ),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const fd = makeFormData({
      email: "dup@study.com",
      password: "secure123",
      fullName: "Dup User",
      role: "STUDENT",
      contactNumber: "9876543210",
    });

    const result = await register(undefined, fd);
    expect(result).toBe("User already exists");
    expect(signIn).not.toHaveBeenCalled();
  });
});
