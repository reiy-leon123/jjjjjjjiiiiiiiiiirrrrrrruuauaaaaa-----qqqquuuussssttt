import { toNextJsHandler } from "better-auth/next-js";
import { type ApiErrorCode, toApiErrorResponse } from "@/lib/api-response";
import { auth, isProductionAuthSecretValid } from "@/lib/auth";
import { getEmailResetConfig, getGoogleOAuthConfig } from "@/lib/auth-features";
import { readBoundedTextBody } from "@/lib/http-body";
import { isSameOriginMutation } from "@/lib/origin-guard";
import { validateNewPasswordStrength } from "@/lib/password-policy";
import {
  consumeRateLimit,
  getClientAddress,
  RATE_LIMIT_POLICIES,
  relaxRateLimitByOne,
} from "@/lib/rate-limit";
import { extractTurnstileToken, verifyTurnstileRequest } from "@/lib/turnstile";

const MAX_AUTH_BODY_BYTES = 16_384;
const authHandler = toNextJsHandler(auth);

function authErrorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  extraHeaders?: HeadersInit,
): Response {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", "application/json");
  headers.set("Cache-Control", "no-store");
  return new Response(
    JSON.stringify({ code, message, error: { code, message } }),
    { status, headers },
  );
}

function withNoStore(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function getAuthActionPath(request: Request): string {
  try {
    return new URL(request.url).pathname.toLowerCase();
  } catch {
    return "";
  }
}

export async function GET(request: Request): Promise<Response> {
  if (!isProductionAuthSecretValid()) {
    return authErrorResponse(
      500,
      "INTERNAL_ERROR",
      "Konfigurasi rahasia autentikasi server belum valid.",
    );
  }
  const response = await authHandler.GET(request);
  return withNoStore(response);
}

export async function POST(request: Request): Promise<Response> {
  if (!isProductionAuthSecretValid()) {
    return authErrorResponse(
      500,
      "INTERNAL_ERROR",
      "Konfigurasi rahasia autentikasi server belum valid.",
    );
  }

  if (!isSameOriginMutation(request)) {
    return authErrorResponse(
      403,
      "FORBIDDEN",
      "Permintaan lintas origin tidak diizinkan.",
    );
  }

  let rawBody: string;
  try {
    rawBody = await readBoundedTextBody(request, MAX_AUTH_BODY_BYTES);
  } catch (error) {
    return toApiErrorResponse(error);
  }

  const pathname = getAuthActionPath(request);
  const isSignIn = pathname.endsWith("/sign-in/email");
  const isSignUp = pathname.endsWith("/sign-up/email");
  const isRequestPasswordReset = pathname.endsWith("/request-password-reset");
  const isResetPassword = pathname.endsWith("/reset-password");
  const isChangePassword = pathname.endsWith("/change-password");
  const isSocialSignIn = pathname.endsWith("/sign-in/social");
  const isLinkSocial = pathname.endsWith("/link-social");
  const clientIp = getClientAddress(request);

  let parsedBody: Record<string, unknown> | null = null;
  if (rawBody.trim().length > 0) {
    try {
      const candidate: unknown = JSON.parse(rawBody);
      if (
        candidate &&
        typeof candidate === "object" &&
        !Array.isArray(candidate)
      ) {
        parsedBody = candidate as Record<string, unknown>;
      }
    } catch {
      if (
        isSignIn ||
        isSignUp ||
        isRequestPasswordReset ||
        isResetPassword ||
        isChangePassword
      ) {
        return authErrorResponse(
          400,
          "VALIDATION_ERROR",
          "Format JSON tidak valid.",
        );
      }
    }
  }

  if (isRequestPasswordReset) {
    if (!getEmailResetConfig().enabled) {
      return authErrorResponse(
        503,
        "SERVICE_UNAVAILABLE",
        "Pemulihan kata sandi lewat email belum diaktifkan pada server ini.",
      );
    }

    const ipLimit = await consumeRateLimit({
      policy: RATE_LIMIT_POLICIES.authForgotIp,
      subject: clientIp,
    });
    if (!ipLimit.allowed) {
      return authErrorResponse(
        429,
        "RATE_LIMITED",
        `Terlalu banyak permintaan atur ulang kata sandi dari jaringan ini. Coba lagi dalam ${ipLimit.retryAfterSec} detik.`,
        { "Retry-After": String(ipLimit.retryAfterSec) },
      );
    }

    if (typeof parsedBody?.email === "string" && parsedBody.email.trim()) {
      const emailLimit = await consumeRateLimit({
        policy: RATE_LIMIT_POLICIES.authForgotEmail,
        subject: parsedBody.email.trim().toLowerCase(),
      });
      if (!emailLimit.allowed) {
        return authErrorResponse(
          429,
          "RATE_LIMITED",
          `Terlalu banyak permintaan atur ulang untuk email ini. Coba lagi dalam ${emailLimit.retryAfterSec} detik.`,
          { "Retry-After": String(emailLimit.retryAfterSec) },
        );
      }
    }

    const turnstileResult = await verifyTurnstileRequest({
      token: extractTurnstileToken(request, parsedBody),
      expectedAction: "forgot_password",
      remoteIp: clientIp,
    });
    if (!turnstileResult.ok) {
      return authErrorResponse(
        turnstileResult.status,
        turnstileResult.code,
        turnstileResult.message,
      );
    }
  }

  if (isResetPassword) {
    const ipLimit = await consumeRateLimit({
      policy: RATE_LIMIT_POLICIES.authResetIp,
      subject: clientIp,
    });
    if (!ipLimit.allowed) {
      return authErrorResponse(
        429,
        "RATE_LIMITED",
        `Terlalu banyak percobaan pengaturan ulang kata sandi. Coba lagi dalam ${ipLimit.retryAfterSec} detik.`,
        { "Retry-After": String(ipLimit.retryAfterSec) },
      );
    }

    const newPassword =
      typeof parsedBody?.newPassword === "string" ? parsedBody.newPassword : "";
    const strength = validateNewPasswordStrength(newPassword);
    if (!strength.ok) {
      return authErrorResponse(400, "VALIDATION_ERROR", strength.message);
    }
  }

  if (isChangePassword) {
    const currentSession = await auth.api.getSession({
      headers: request.headers,
    });
    const limitResult = await consumeRateLimit({
      policy: RATE_LIMIT_POLICIES.authPasswordChange,
      subject: currentSession?.user.id ?? clientIp,
    });
    if (!limitResult.allowed) {
      return authErrorResponse(
        429,
        "RATE_LIMITED",
        `Terlalu banyak percobaan ubah kata sandi. Coba lagi dalam ${limitResult.retryAfterSec} detik.`,
        { "Retry-After": String(limitResult.retryAfterSec) },
      );
    }

    const newPassword =
      typeof parsedBody?.newPassword === "string" ? parsedBody.newPassword : "";
    const strength = validateNewPasswordStrength(newPassword, {
      email: currentSession?.user.email,
      name: currentSession?.user.name,
    });
    if (!strength.ok) {
      return authErrorResponse(400, "VALIDATION_ERROR", strength.message);
    }
  }

  if (isSocialSignIn || isLinkSocial) {
    if (!getGoogleOAuthConfig().enabled) {
      return authErrorResponse(
        503,
        "SERVICE_UNAVAILABLE",
        "Masuk dengan Google belum diaktifkan pada server ini.",
      );
    }

    const ipLimit = await consumeRateLimit({
      policy: RATE_LIMIT_POLICIES.authSocialIp,
      subject: clientIp,
    });
    if (!ipLimit.allowed) {
      return authErrorResponse(
        429,
        "RATE_LIMITED",
        `Terlalu banyak permintaan autentikasi Google. Coba lagi dalam ${ipLimit.retryAfterSec} detik.`,
        { "Retry-After": String(ipLimit.retryAfterSec) },
      );
    }
  }

  if (isSignUp) {
    const ipLimit = await consumeRateLimit({
      policy: RATE_LIMIT_POLICIES.authRegisterIp,
      subject: clientIp,
    });
    if (!ipLimit.allowed) {
      return authErrorResponse(
        429,
        "RATE_LIMITED",
        `Terlalu banyak percobaan pendaftaran dari jaringan ini. Coba lagi dalam ${ipLimit.retryAfterSec} detik.`,
        { "Retry-After": String(ipLimit.retryAfterSec) },
      );
    }

    const turnstileResult = await verifyTurnstileRequest({
      token: extractTurnstileToken(request, parsedBody),
      expectedAction: "register",
      remoteIp: clientIp,
    });
    if (!turnstileResult.ok) {
      return authErrorResponse(
        turnstileResult.status,
        turnstileResult.code,
        turnstileResult.message,
      );
    }

    const password =
      typeof parsedBody?.password === "string" ? parsedBody.password : "";
    const email =
      typeof parsedBody?.email === "string" ? parsedBody.email : undefined;
    const name =
      typeof parsedBody?.name === "string" ? parsedBody.name : undefined;

    const strength = validateNewPasswordStrength(password, { email, name });
    if (!strength.ok) {
      return authErrorResponse(400, "VALIDATION_ERROR", strength.message);
    }
  }

  let loginEmailNormalized: string | null = null;
  if (isSignIn) {
    const ipLimit = await consumeRateLimit({
      policy: RATE_LIMIT_POLICIES.authLoginIp,
      subject: clientIp,
    });
    if (!ipLimit.allowed) {
      return authErrorResponse(
        429,
        "RATE_LIMITED",
        `Terlalu banyak percobaan masuk dari jaringan ini. Coba lagi dalam ${ipLimit.retryAfterSec} detik.`,
        { "Retry-After": String(ipLimit.retryAfterSec) },
      );
    }

    if (typeof parsedBody?.email === "string" && parsedBody.email.trim()) {
      loginEmailNormalized = parsedBody.email.trim().toLowerCase();
      const emailLimit = await consumeRateLimit({
        policy: RATE_LIMIT_POLICIES.authLoginEmail,
        subject: loginEmailNormalized,
      });
      if (!emailLimit.allowed) {
        return authErrorResponse(
          429,
          "RATE_LIMITED",
          `Terlalu banyak percobaan masuk untuk akun ini. Coba lagi dalam ${emailLimit.retryAfterSec} detik.`,
          { "Retry-After": String(emailLimit.retryAfterSec) },
        );
      }
    }

    const turnstileResult = await verifyTurnstileRequest({
      token: extractTurnstileToken(request, parsedBody),
      expectedAction: "login",
      remoteIp: clientIp,
    });
    if (!turnstileResult.ok) {
      return authErrorResponse(
        turnstileResult.status,
        turnstileResult.code,
        turnstileResult.message,
      );
    }
  }

  const forwardedRequest = new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: rawBody,
  });

  const response = await authHandler.POST(forwardedRequest);

  if (isSignIn && response.ok) {
    await relaxRateLimitByOne(RATE_LIMIT_POLICIES.authLoginIp, clientIp).catch(
      (err) => {
        console.error("[auth] gagal mengurangi kuota rate-limit IP:", err);
      },
    );
    if (loginEmailNormalized) {
      await relaxRateLimitByOne(
        RATE_LIMIT_POLICIES.authLoginEmail,
        loginEmailNormalized,
      ).catch((err) => {
        console.error("[auth] gagal mengurangi kuota rate-limit email:", err);
      });
    }
  }

  return withNoStore(response);
}
