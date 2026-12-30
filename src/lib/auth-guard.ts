import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import type { NextResponse } from "next/server";
import { type Character, characters, db } from "@/db";
import { apiError } from "./api-response";
import { type AuthSession, auth, isProductionAuthSecretValid } from "./auth";

export async function getCurrentSession(): Promise<AuthSession | null> {
  if (!isProductionAuthSecretValid()) {
    throw new Error(
      "BETTER_AUTH_SECRET pada produksi wajib dikonfigurasi minimal 32 karakter.",
    );
  }
  const requestHeaders = await headers();
  return auth.api.getSession({ headers: requestHeaders });
}

export type RequireSessionResult =
  | {
      ok: true;
      session: AuthSession["session"];
      user: AuthSession["user"];
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireSession(
  request?: Request,
): Promise<RequireSessionResult> {
  if (!isProductionAuthSecretValid()) {
    return {
      ok: false,
      response: apiError(
        500,
        "INTERNAL_ERROR",
        "Konfigurasi rahasia autentikasi server belum valid.",
      ),
    };
  }
  const hdrs = request ? request.headers : await headers();
  const result = await auth.api.getSession({ headers: hdrs });

  if (!result) {
    return {
      ok: false,
      response: apiError(
        401,
        "UNAUTHORIZED",
        "Sesi login tidak ditemukan. Silakan masuk kembali.",
      ),
    };
  }

  return {
    ok: true,
    session: result.session,
    user: result.user,
  };
}

export type RequireOwnedCharacterResult =
  | {
      ok: true;
      session: AuthSession["session"];
      user: AuthSession["user"];
      character: Character;
    }
  | {
      ok: false;
      response: NextResponse;
    };

export async function requireOwnedCharacter(
  request?: Request,
): Promise<RequireOwnedCharacterResult> {
  const authResult = await requireSession(request);
  if (!authResult.ok) return authResult;

  const [character] = await db
    .select()
    .from(characters)
    .where(eq(characters.userId, authResult.user.id))
    .limit(1);

  if (!character) {
    return {
      ok: false,
      response: apiError(
        404,
        "NOT_FOUND",
        "Karakter belum dibuat. Selesaikan pembuatan karakter terlebih dahulu.",
      ),
    };
  }

  return {
    ok: true,
    session: authResult.session,
    user: authResult.user,
    character,
  };
}

/**
 * Penanda eksplisit untuk API route publik yang diverifikasi oleh scripts/audit-route-auth.ts.
 */
export function aksesPublik(_reason: string): void {
  // Marker statis untuk audit rute publik
}
