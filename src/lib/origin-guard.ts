import type { NextResponse } from "next/server";
import { apiError } from "./api-response";

function parseOrigin(raw: string | null): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function collectAllowedOrigins(
  request: Request,
  trustedOrigin?: string,
): Set<string> {
  const allowed = new Set<string>();

  const reqOrigin = parseOrigin(request.url);
  if (reqOrigin) allowed.add(reqOrigin);

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) {
    const proto =
      request.headers.get("x-forwarded-proto") ??
      (reqOrigin?.startsWith("https://") ? "https" : "http");
    const hostOrigin = parseOrigin(`${proto}://${host}`);
    if (hostOrigin) allowed.add(hostOrigin);
  }

  const configured = parseOrigin(
    trustedOrigin ?? process.env.BETTER_AUTH_URL ?? null,
  );
  if (configured) allowed.add(configured);

  return allowed;
}

export function isSameOriginMutation(
  request: Request,
  trustedOrigin?: string,
): boolean {
  const allowed = collectAllowedOrigins(request, trustedOrigin);
  if (allowed.size === 0) return false;

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    const parsedOrigin = parseOrigin(originHeader);
    return parsedOrigin !== null && allowed.has(parsedOrigin);
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    const parsedReferer = parseOrigin(refererHeader);
    return parsedReferer !== null && allowed.has(parsedReferer);
  }

  return false;
}

export function assertSameOriginMutation(
  request: Request,
  trustedOrigin?: string,
): NextResponse | null {
  if (!isSameOriginMutation(request, trustedOrigin)) {
    return apiError(
      403,
      "FORBIDDEN",
      "Permintaan lintas origin tidak diizinkan.",
    );
  }
  return null;
}
