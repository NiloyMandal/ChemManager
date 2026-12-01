import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("next/server", () => {
  class MockNextResponse extends Response {
    static json(data: unknown, init?: ResponseInit) {
      const headers = new Headers(init?.headers);
      if (!headers.has("content-type")) {
        headers.set("content-type", "application/json");
      }
      return new MockNextResponse(JSON.stringify(data), {
        ...init,
        headers,
      });
    }
  }

  class MockNextRequest {
    headers: Headers;
    nextUrl: URL;
    cookies: { has: (name: string) => boolean };
    private rawBody?: string;

    constructor(url: string, init?: { headers?: HeadersInit; body?: string }) {
      this.headers = new Headers(init?.headers);
      this.nextUrl = new URL(url);
      this.rawBody = init?.body;
      const cookieHeader = this.headers.get("cookie") || "";
      const cookieNames = new Set(
        cookieHeader
          .split(";")
          .map((c) => c.trim().split("=")[0])
          .filter(Boolean),
      );
      this.cookies = {
        has: (name: string) => cookieNames.has(name),
      };
    }

    async json() {
      return this.rawBody ? JSON.parse(this.rawBody) : undefined;
    }
  }

  return {
    NextRequest: MockNextRequest,
    NextResponse: MockNextResponse,
  };
});

vi.mock("next-auth/jwt", () => ({
  getToken: vi.fn(),
}));

import { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { GET } from "@/app/api/backend/[...path]/route";

describe("/api/backend/[...path] proxy", () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.NEXTAUTH_SECRET;
    delete process.env.AUTH_SECRET;
    delete process.env.BACKEND_URL;
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  it("sets secureCookie=true when x-forwarded-proto is https and uses AUTH_SECRET", async () => {
    process.env.AUTH_SECRET = "auth-secret-value";
    process.env.BACKEND_URL = "https://api.example.com/";

    vi.mocked(getToken).mockResolvedValue({ backendToken: "jwt-123" } as never);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/backend/profile/", {
      headers: { "x-forwarded-proto": "https" },
    });

    const res = await GET(req, { params: { path: ["profile", ""] } });

    expect(res.status).toBe(200);
    expect(getToken).toHaveBeenCalledWith({
      req,
      secret: "auth-secret-value",
      secureCookie: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/api/profile/",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-123",
        }),
      }),
    );
  });

  it("sets secureCookie=true when __Secure-authjs.session-token cookie is present", async () => {
    process.env.NEXTAUTH_SECRET = "nextauth-secret-value";
    vi.mocked(getToken).mockResolvedValue({ backendToken: "jwt-456" } as never);
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    ) as unknown as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/backend/fees/my", {
      headers: { cookie: "__Secure-authjs.session-token=encrypted-token" },
    });

    const res = await GET(req, { params: { path: ["fees", "my"] } });

    expect(res.status).toBe(200);
    expect(getToken).toHaveBeenCalledWith({
      req,
      secret: "nextauth-secret-value",
      secureCookie: true,
    });
  });

  it("sets secureCookie=false on plain HTTP without secure cookie", async () => {
    process.env.NEXTAUTH_SECRET = "local-secret";
    vi.mocked(getToken).mockResolvedValue(null);

    const req = new NextRequest("http://localhost:3000/api/backend/fees/my");
    const res = await GET(req, { params: { path: ["fees", "my"] } });

    expect(res.status).toBe(401);
    expect(getToken).toHaveBeenCalledWith({
      req,
      secret: "local-secret",
      secureCookie: false,
    });
  });
});
