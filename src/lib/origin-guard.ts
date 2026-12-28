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

function normalizeOriginInput(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  return parseOrigin(withProto);
}

function getWwwCounterpartOrigin(origin: string): string | null {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".vercel.app") ||
      !host.includes(".") ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host)
    ) {
      return null;
    }
    const altHost = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
    const portSuffix = url.port ? `:${url.port}` : "";
    return `${url.protocol}//${altHost}${portSuffix}`;
  } catch {
    return null;
  }
}

export function resolveTrustedOrigins(
  baseURL: string,
  env: Record<string, string | undefined> = process.env,
): string[] {
  const origins = new Set<string>();

  const addWithWwwPair = (raw: string | undefined | null) => {
    const origin = normalizeOriginInput(raw);
    if (!origin) return;
    origins.add(origin);
    const counterpart = getWwwCounterpartOrigin(origin);
    if (counterpart) origins.add(counterpart);
  };

  addWithWwwPair(baseURL);
  addWithWwwPair(env.VERCEL_PROJECT_PRODUCTION_URL);
  addWithWwwPair(env.VERCEL_URL);

  const extra = env.BETTER_AUTH_TRUSTED_ORIGINS;
  if (extra) {
    for (const part of extra.split(",")) {
      addWithWwwPair(part);
    }
  }

  return Array.from(origins);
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
