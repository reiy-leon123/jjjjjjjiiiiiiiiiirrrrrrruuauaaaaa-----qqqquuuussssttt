import { NextResponse } from "next/server";
import {
  DEFAULT_MAX_JSON_BYTES,
  JsonBodyError,
  readBoundedJsonBody,
} from "./http-body";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INSUFFICIENT_COINS"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export function noStoreJson<T>(
  data: T,
  init?: number | ResponseInit,
): NextResponse<T> {
  const responseInit: ResponseInit =
    typeof init === "number" ? { status: init } : { ...init };
  const headers = new Headers(responseInit.headers);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(data, { ...responseInit, headers });
}

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  extraHeaders?: HeadersInit,
): NextResponse {
  const headers = new Headers(extraHeaders);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json({ error: { code, message } }, { status, headers });
}

export async function parseJsonBodySafe<T = unknown>(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BYTES,
  options?: { allowEmpty?: boolean },
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  try {
    const data = await readBoundedJsonBody<T>(request, maxBytes, options);
    return { ok: true, data };
  } catch (error) {
    if (error instanceof JsonBodyError) {
      const code: ApiErrorCode =
        error.status === 413
          ? "PAYLOAD_TOO_LARGE"
          : error.status === 415
            ? "UNSUPPORTED_MEDIA_TYPE"
            : "VALIDATION_ERROR";
      return {
        ok: false,
        response: apiError(error.status, code, error.message),
      };
    }
    return { ok: false, response: toApiErrorResponse(error) };
  }
}

function isUnexpectedSystemError(error: unknown): boolean {
  if (
    error instanceof TypeError ||
    error instanceof RangeError ||
    error instanceof ReferenceError ||
    error instanceof SyntaxError
  ) {
    return true;
  }
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^E[A-Z_]+$/.test(code);
}

/**
 * Menyamarkan galat database (SQLite/libSQL) dan galat sistem Node agar nama
 * tabel, kolom, query, atau path berkas server tidak pernah bocor ke klien.
 */
export function toApiErrorResponse(
  error: unknown,
  fallbackMessage = "Terjadi kesalahan pada server. Silakan coba lagi.",
): NextResponse {
  if (error instanceof JsonBodyError) {
    const code: ApiErrorCode =
      error.status === 413
        ? "PAYLOAD_TOO_LARGE"
        : error.status === 415
          ? "UNSUPPORTED_MEDIA_TYPE"
          : "VALIDATION_ERROR";
    return apiError(error.status, code, error.message);
  }

  const message = error instanceof Error ? error.message : "";
  if (
    /SQLITE_|SQLite error|LibsqlError|no such (table|column)|constraint failed/i.test(
      message,
    )
  ) {
    console.error("[api] galat database:", error);
    return apiError(
      500,
      "INTERNAL_ERROR",
      "Operasi gagal karena kesalahan database. Silakan coba lagi.",
    );
  }

  if (isUnexpectedSystemError(error)) {
    console.error("[api] galat sistem:", error);
    return apiError(500, "INTERNAL_ERROR", fallbackMessage);
  }

  console.error("[api] galat tak terduga:", error);
  return apiError(500, "INTERNAL_ERROR", fallbackMessage);
}
