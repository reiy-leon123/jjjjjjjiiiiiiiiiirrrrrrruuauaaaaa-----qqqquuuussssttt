import type { VerifiedTicketPayload } from "../types";

export const MP_MAX_JSON_BODY_BYTES = 16_384;

/**
 * Fail-closed: tidak pernah memakai fallback secret hardcoded di Worker.
 * Baik produksi maupun dev wajib menyetel `MULTIPLAYER_SECRET` (.dev.vars / Wrangler secret).
 */
export function resolveWorkerSecret(secret?: string): string | null {
  const trimmed = (secret ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function readBoundedJson<T>(
  request: Request,
  maxBytes = MP_MAX_JSON_BODY_BYTES,
): Promise<
  { ok: true; data: T } | { ok: false; status: 400 | 413; error: string }
> {
  const rawLength = request.headers.get("content-length");
  if (rawLength !== null && rawLength.trim() !== "") {
    const declared = Number(rawLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: "Payload terlalu besar." };
    }
  }

  if (!request.body) {
    return { ok: true, data: {} as T };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, error: "Payload terlalu besar." };
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }

  if (total === 0) {
    return { ok: true, data: {} as T };
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder("utf-8", {
      fatal: true,
      ignoreBOM: false,
    }).decode(merged);
    if (text.trim().length === 0) {
      return { ok: true, data: {} as T };
    }
    return { ok: true, data: JSON.parse(text) as T };
  } catch {
    return { ok: false, status: 400, error: "Format JSON tidak valid." };
  }
}

function parseOrigins(raw?: string): string[] {
  const source = (raw ?? "http://localhost:3000,http://127.0.0.1:3000").trim();
  const out: string[] = [];
  for (const part of source.split(",")) {
    const item = part.trim();
    if (!item) continue;
    try {
      out.push(new URL(item).origin);
    } catch {
      // Abaikan entri origin yang tidak valid
    }
  }
  return out;
}

export function isAllowedOrigin(
  originHeader: string | null,
  appOriginEnv?: string,
): boolean {
  if (!originHeader) return false;
  let parsed: string;
  try {
    parsed = new URL(originHeader).origin;
  } catch {
    return false;
  }
  return parseOrigins(appOriginEnv).includes(parsed);
}

export function buildCorsHeaders(
  originHeader: string | null,
  appOriginEnv?: string,
): Record<string, string> {
  if (!isAllowedOrigin(originHeader, appOriginEnv) || !originHeader) {
    return {};
  }
  return {
    "Access-Control-Allow-Origin": new URL(originHeader).origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
}

function base64UrlDecodeToBytes(input: string): Uint8Array {
  const padded = input
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(input.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (const b of bytes) {
    hex += b.toString(16).padStart(2, "0");
  }
  return hex;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function signS2sHeaders(
  rawBody: string,
  secretEnv?: string,
  nowMs = Date.now(),
): Promise<{ "X-MP-Timestamp": string; "X-MP-Signature": string }> {
  const secret = resolveWorkerSecret(secretEnv);
  if (!secret) {
    throw new Error("MULTIPLAYER_SECRET belum dikonfigurasi pada Worker.");
  }
  const key = await importHmacKey(secret);
  const enc = new TextEncoder();
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode(`${nowMs}.${rawBody}`),
  );
  return {
    "X-MP-Timestamp": String(nowMs),
    "X-MP-Signature": bytesToHex(new Uint8Array(sigBuf)),
  };
}

export type VerifyWorkerTicketResult =
  | { valid: true; payload: VerifiedTicketPayload }
  | {
      valid: false;
      reason: "missing_secret" | "malformed" | "bad_sig" | "expired";
    };

export async function verifyTicketJwt(
  token: string,
  secretEnv?: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<VerifyWorkerTicketResult> {
  const secret = resolveWorkerSecret(secretEnv);
  if (!secret) return { valid: false, reason: "missing_secret" };

  const parts = token.split(".");
  if (parts.length !== 3) return { valid: false, reason: "malformed" };
  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg || !payloadSeg || !sigSeg) {
    return { valid: false, reason: "malformed" };
  }

  try {
    const headerJson = new TextDecoder().decode(
      base64UrlDecodeToBytes(headerSeg),
    );
    const header = JSON.parse(headerJson) as { alg?: string };
    if (header.alg !== "HS256") return { valid: false, reason: "malformed" };

    const key = await importHmacKey(secret);
    const sigBytes = base64UrlDecodeToBytes(sigSeg);
    const dataBytes = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer.slice(
        sigBytes.byteOffset,
        sigBytes.byteOffset + sigBytes.byteLength,
      ) as ArrayBuffer,
      dataBytes,
    );
    if (!ok) return { valid: false, reason: "bad_sig" };

    const payloadJson = new TextDecoder().decode(
      base64UrlDecodeToBytes(payloadSeg),
    );
    const parsed = JSON.parse(payloadJson) as Partial<VerifiedTicketPayload>;
    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.characterId !== "string" ||
      typeof parsed.name !== "string" ||
      (parsed.gender !== "male" && parsed.gender !== "female") ||
      typeof parsed.level !== "number" ||
      typeof parsed.weaponBonus !== "number" ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number" ||
      !parsed.cosmetics ||
      !parsed.consumables
    ) {
      return { valid: false, reason: "malformed" };
    }

    if (parsed.exp < nowSec || parsed.iat > nowSec + 15) {
      return { valid: false, reason: "expired" };
    }

    return { valid: true, payload: parsed as VerifiedTicketPayload };
  } catch {
    return { valid: false, reason: "malformed" };
  }
}
