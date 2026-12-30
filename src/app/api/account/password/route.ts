import { APIError } from "better-auth/api";
import { z } from "zod";
import {
  apiError,
  noStoreJson,
  parseJsonBodySafe,
  toApiErrorResponse,
} from "@/lib/api-response";
import { auth } from "@/lib/auth";
import { requireSession } from "@/lib/auth-guard";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import {
  MAX_PASSWORD_LENGTH,
  validateNewPasswordStrength,
} from "@/lib/password-policy";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";

const setPasswordBodySchema = z
  .object({
    newPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH),
  })
  .strict();

export async function POST(request: Request) {
  const originError = assertSameOriginMutation(request);
  if (originError) return originError;

  const authResult = await requireSession(request);
  if (!authResult.ok) return authResult.response;

  const rateLimited = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.authPasswordChange,
    subject: authResult.user.id,
    message:
      "Terlalu banyak percobaan pengaturan kata sandi. Tunggu beberapa saat lagi.",
  });
  if (rateLimited) return rateLimited;

  const bodyResult = await parseJsonBodySafe<unknown>(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = setPasswordBodySchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Format permintaan kata sandi tidak valid.",
    );
  }

  const strength = validateNewPasswordStrength(parsed.data.newPassword, {
    email: authResult.user.email,
    name: authResult.user.name,
  });
  if (!strength.ok) {
    return apiError(400, "VALIDATION_ERROR", strength.message);
  }

  try {
    await auth.api.setPassword({
      body: { newPassword: parsed.data.newPassword },
      headers: request.headers,
    });
    return noStoreJson({ status: true });
  } catch (error) {
    if (error instanceof APIError) {
      const code =
        typeof error.body?.code === "string" ? error.body.code : undefined;
      if (code === "PASSWORD_ALREADY_SET") {
        return apiError(
          409,
          "CONFLICT",
          "Kata sandi sudah diatur pada akun ini. Gunakan menu Ubah Kata Sandi.",
        );
      }
      if (error.statusCode === 401 || code === "FRESH_SESSION_REQUIRED") {
        return apiError(
          401,
          "UNAUTHORIZED",
          "Sesi Anda perlu diperbarui. Silakan keluar lalu masuk kembali sebelum mengatur kata sandi.",
        );
      }
    }
    return toApiErrorResponse(error);
  }
}
