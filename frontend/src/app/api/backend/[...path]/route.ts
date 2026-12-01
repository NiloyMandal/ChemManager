import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

function getBackendUrl(): string {
  return (process.env.BACKEND_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");
}

/**
 * Proxy API route for ChemManager backend calls.
 * Reads JWT token server-side and forwards requests to the Flask backend.
 * This keeps the JWT off the client, improving security.
 *
 * Path: /api/backend/[...path]
 * All requests to /api/backend/* are proxied to BACKEND_URL/api/*
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyRequest(req, params.path, "GET");
}

export async function POST(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyRequest(req, params.path, "POST");
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyRequest(req, params.path, "PUT");
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyRequest(req, params.path, "DELETE");
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  return proxyRequest(req, params.path, "PATCH");
}

async function proxyRequest(
  req: NextRequest,
  pathSegments: string[],
  method: string
) {
  try {
    // Get JWT token from session server-side
    const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
    const isSecure =
      req.cookies.has("__Secure-authjs.session-token") ||
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:";

    const token = await getToken({
      req,
      secret,
      secureCookie: isSecure,
    });

    if (!token || !token.backendToken) {
      return NextResponse.json(
        { message: "Unauthorized: No valid session token" },
        { status: 401 }
      );
    }

    // Construct the backend URL path
    const urlPath = `/api/${pathSegments.join("/")}`;
    const backendUrl = new URL(urlPath, getBackendUrl());

    // Forward query parameters
    backendUrl.search = req.nextUrl.search;

    // Parse request body if present
    let body: unknown = undefined;
    if (method !== "GET" && method !== "DELETE") {
      try {
        body = await req.json();
      } catch {
        // No body for this request
      }
    }

    // Make the backend request with the JWT token
    const backendResponse = await fetch(backendUrl.toString(), {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token.backendToken}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    // Parse and return backend response without masking backend error statuses.
    const rawBody = await backendResponse.text();
    const contentType = backendResponse.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      try {
        const responseData = rawBody ? JSON.parse(rawBody) : {};
        return NextResponse.json(responseData, {
          status: backendResponse.status,
        });
      } catch {
        // Fall through to return plain text when backend sends invalid JSON.
      }
    }

    return new NextResponse(rawBody, {
      status: backendResponse.status,
      headers: {
        "content-type": contentType || "text/plain; charset=utf-8",
      },
    });
  } catch (error) {
    console.error("Proxy error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
