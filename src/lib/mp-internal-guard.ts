import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import { apiError } from "./api-response";

const MAX_TIMESTAMP_SKEW_MS = 30_000;
const DEV_FALLBACK_MP_SECRET = "aruji-quest-dev-mp-secret-min-32-chars-local";

export function resolveMultiplayerSecret(
  secretOverride?: string,
): string | null {
  const configured = (
    secretOverride ??
    process.env.MULTIPLAYER_SECRET ??
    ""
  ).trim();
  if (configured.length > 0) return configured;
  if (process.env.NODE_ENV === "production") return null;
  return DEV_FALLBACK_MP_SECRET;
}

export function signInternalMultiplayerPayload(
  timestampMs: number,
  rawBody: string,
  secret: string,
): string {
  return createHmac("sha256", secret)
    .update(`${timestampMs}.${rawBody}`)
    .digest("hex");
}

export type InternalHmacGuardResult =
  { ok: true } | { ok: false; response: NextResponse };

/**
 * Penjaga kriptografis server-to-server (S2S) khusus endpoint `/api/internal/multiplayer/*`.
 * Memverifikasi `X-MP-Timestamp` (anti-replay <= 30 detik) dan `X-MP-Signature`
 * memakai `crypto.timingSafeEqual` terhadap HMAC-SHA256(timestamp + "." + rawBody).
 */
export function requireInternalMultiplayerHmac(
  request: Request,
  rawBody: string,
  nowMs = Date.now(),
  secretOverride?: string,
): InternalHmacGuardResult {
  const secret = resolveMultiplayerSecret(secretOverride);
  if (!secret) {
    return {
      ok: false,
      response: apiError(
        500,
        "INTERNAL_ERROR",
        "Konfigurasi rahasia multiplayer belum siap.",
      ),
    };
  }

  const tsHeader = request.headers.get("x-mp-timestamp")?.trim() ?? "";
  const sigHeader =
    request.headers.get("x-mp-signature")?.trim().toLowerCase() ?? "";

  if (!/^\d{10,16}$/.test(tsHeader)) {
    return {
      ok: false,
      response: apiError(
        401,
        "UNAUTHORIZED",
        "Timestamp S2S tidak valid atau hilang.",
      ),
    };
  }

  const ts = Number(tsHeader);
  if (!Number.isFinite(ts) || Math.abs(nowMs - ts) > MAX_TIMESTAMP_SKEW_MS) {
    return {
      ok: false,
      response: apiError(401, "UNAUTHORIZED", "Timestamp S2S kedaluwarsa."),
    };
  }

  if (!/^[0-9a-f]{64}$/.test(sigHeader)) {
    return {
      ok: false,
      response: apiError(401, "UNAUTHORIZED", "Tanda tangan S2S tidak valid."),
    };
  }

  const expectedHex = signInternalMultiplayerPayload(ts, rawBody, secret);
  const providedBuf = Buffer.from(sigHeader, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return {
      ok: false,
      response: apiError(401, "UNAUTHORIZED", "Tanda tangan S2S tidak cocok."),
    };
  }

  return { ok: true };
}
