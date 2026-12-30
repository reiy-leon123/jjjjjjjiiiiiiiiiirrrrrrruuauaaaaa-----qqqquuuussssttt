import { resolveTrustedOrigins } from "./origin-guard";

export const TURNSTILE_SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const TURNSTILE_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
export const TURNSTILE_SCRIPT_RETRY_DELAYS_MS = [1_200, 2_500] as const;
export const TURNSTILE_TOKEN_HEADER = "x-turnstile-token";
export const MAX_TURNSTILE_TOKEN_LENGTH = 2048;

export function getTurnstileScriptRetryDelayMs(
  failedAttempt: number,
): number | null {
  if (!Number.isInteger(failedAttempt) || failedAttempt < 1) return null;
  return TURNSTILE_SCRIPT_RETRY_DELAYS_MS[failedAttempt - 1] ?? null;
}

export type TurnstileAction = "login" | "register" | "forgot_password";

export interface TurnstileConfig {
  required: boolean;
  enabled: boolean;
  misconfigured: boolean;
  siteKey: string | null;
  secret: string | null;
  hostnames: Set<string>;
}

export interface TurnstilePublicConfig {
  siteKey: string | null;
  misconfigured: boolean;
}

export type TurnstileVerifyResult =
  | { ok: true; skipped?: boolean }
  | {
      ok: false;
      status: 403 | 500;
      code: "FORBIDDEN" | "INTERNAL_ERROR";
      message: string;
    };

function normalizeHostname(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const hostname = new URL(candidate).hostname.toLowerCase();
    return hostname || null;
  } catch {
    return null;
  }
}

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

function shouldDisallowLocalhost(
  env: Record<string, string | undefined>,
): boolean {
  if (env.VERCEL === "1") return true;
  if (env.NODE_ENV === "production" && env.BETTER_AUTH_URL) {
    const baseHost = normalizeHostname(env.BETTER_AUTH_URL);
    if (baseHost && !isLocalHostname(baseHost)) {
      return true;
    }
  }
  return false;
}

export function resolveTurnstileHostnames(
  env: Record<string, string | undefined> = process.env,
): Set<string> {
  const hostnames = new Set<string>();
  const rawConfigured = (env.TURNSTILE_HOSTNAMES ?? "").trim();

  if (rawConfigured.length > 0) {
    for (const part of rawConfigured.split(",")) {
      const normalized = normalizeHostname(part);
      if (normalized) hostnames.add(normalized);
    }
  } else {
    const baseUrl = (env.BETTER_AUTH_URL ?? "").trim();
    for (const origin of resolveTrustedOrigins(baseUrl, env)) {
      const normalized = normalizeHostname(origin);
      if (normalized) hostnames.add(normalized);
    }
  }

  if (shouldDisallowLocalhost(env)) {
    hostnames.delete("localhost");
    hostnames.delete("127.0.0.1");
  }

  return hostnames;
}

export function getTurnstileConfig(
  env: Record<string, string | undefined> = process.env,
): TurnstileConfig {
  const siteKey = (env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();
  const secret = (env.TURNSTILE_SECRET ?? "").trim();
  const requiredRaw = (env.TURNSTILE_REQUIRED ?? "").trim().toLowerCase();
  const explicitRequired = requiredRaw === "1" || requiredRaw === "true";
  const required =
    env.VERCEL === "1" ||
    explicitRequired ||
    siteKey.length > 0 ||
    secret.length > 0;

  if (!required) {
    return {
      required: false,
      enabled: false,
      misconfigured: false,
      siteKey: null,
      secret: null,
      hostnames: new Set<string>(),
    };
  }

  const hostnames = resolveTurnstileHostnames(env);
  const misconfigured =
    siteKey.length === 0 || secret.length === 0 || hostnames.size === 0;

  return {
    required: true,
    enabled: !misconfigured,
    misconfigured,
    siteKey: siteKey || null,
    secret: secret || null,
    hostnames,
  };
}

export function getTurnstilePublicConfig(
  env: Record<string, string | undefined> = process.env,
): TurnstilePublicConfig {
  const config = getTurnstileConfig(env);
  if (!config.required) {
    return { siteKey: null, misconfigured: false };
  }
  return {
    siteKey: config.siteKey,
    misconfigured: config.misconfigured,
  };
}

export function extractTurnstileToken(
  request: Request,
  parsedBody?: Record<string, unknown> | null,
): string {
  const headerToken = request.headers.get(TURNSTILE_TOKEN_HEADER)?.trim();
  if (headerToken) return headerToken;

  const bodyToken = parsedBody?.["cf-turnstile-response"];
  if (typeof bodyToken === "string") {
    return bodyToken.trim();
  }

  return "";
}

interface SiteverifyPayload {
  success?: unknown;
  action?: unknown;
  hostname?: unknown;
  "error-codes"?: unknown;
}

export async function verifyTurnstileRequest(params: {
  token: string;
  expectedAction: TurnstileAction;
  remoteIp?: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): Promise<TurnstileVerifyResult> {
  const env = params.env ?? process.env;
  const fetchImpl = params.fetchImpl ?? fetch;
  const config = getTurnstileConfig(env);

  if (!config.required) {
    return { ok: true, skipped: true };
  }

  if (config.misconfigured || !config.secret) {
    return {
      ok: false,
      status: 500,
      code: "INTERNAL_ERROR",
      message: "Konfigurasi verifikasi keamanan server belum lengkap.",
    };
  }

  const token = params.token.trim();
  if (token.length === 0 || token.length > MAX_TURNSTILE_TOKEN_LENGTH) {
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message:
        "Verifikasi keamanan diperlukan. Selesaikan verifikasi lalu coba lagi.",
    };
  }

  const body = new URLSearchParams({
    secret: config.secret,
    response: token,
  });
  const remoteIp = params.remoteIp?.trim();
  if (remoteIp && remoteIp !== "unknown") {
    body.set("remoteip", remoteIp);
  }

  let response: Response;
  let data: SiteverifyPayload;
  try {
    response = await fetchImpl(TURNSTILE_SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.warn(
        `[turnstile] siteverify mengembalikan HTTP ${response.status} untuk aksi ${params.expectedAction}.`,
      );
      return {
        ok: false,
        status: 403,
        code: "FORBIDDEN",
        message:
          "Verifikasi keamanan gagal dihubungi. Coba lagi beberapa saat lagi.",
      };
    }
    data = (await response.json()) as SiteverifyPayload;
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown_error";
    console.warn(
      `[turnstile] gagal menghubungi siteverify (${reason}) untuk aksi ${params.expectedAction}.`,
    );
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message:
        "Verifikasi keamanan gagal dihubungi. Coba lagi beberapa saat lagi.",
    };
  }

  const errorCodes = Array.isArray(data?.["error-codes"])
    ? data["error-codes"].filter(
        (item): item is string => typeof item === "string",
      )
    : [];

  if (data?.success !== true) {
    console.warn(
      `[turnstile] verifikasi ditolak untuk aksi ${params.expectedAction} (codes=${errorCodes.join(",") || "none"}).`,
    );
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message:
        "Verifikasi keamanan gagal atau kedaluwarsa. Muat ulang verifikasi lalu coba lagi.",
    };
  }

  if (data.action !== params.expectedAction) {
    console.warn(
      `[turnstile] ketidakcocokan action (diharapkan=${params.expectedAction}).`,
    );
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message:
        "Verifikasi keamanan gagal atau kedaluwarsa. Muat ulang verifikasi lalu coba lagi.",
    };
  }

  const responseHost =
    typeof data.hostname === "string" ? data.hostname.trim().toLowerCase() : "";
  if (!responseHost || !config.hostnames.has(responseHost)) {
    console.warn(
      `[turnstile] hostname tidak diizinkan untuk aksi ${params.expectedAction}.`,
    );
    return {
      ok: false,
      status: 403,
      code: "FORBIDDEN",
      message:
        "Verifikasi keamanan gagal atau kedaluwarsa. Muat ulang verifikasi lalu coba lagi.",
    };
  }

  return { ok: true };
}
