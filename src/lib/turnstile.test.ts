import { describe, expect, test } from "bun:test";
import {
  extractTurnstileToken,
  formatTurnstileClientError,
  getTurnstileConfig,
  getTurnstilePublicConfig,
  getTurnstileScriptRetryDelayMs,
  isTransientTurnstileErrorCode,
  MAX_TURNSTILE_TOKEN_LENGTH,
  resolveTurnstileHostnames,
  sanitizeTurnstileErrorCode,
  TURNSTILE_TOKEN_HEADER,
  verifyTurnstileRequest,
} from "./turnstile";

describe("turnstile configuration & hostname policy", () => {
  test("nonaktif bersih saat kunci kosong di luar Vercel tanpa TURNSTILE_REQUIRED", async () => {
    const env = {
      NODE_ENV: "development",
      BETTER_AUTH_URL: "http://localhost:3000",
    };

    expect(getTurnstileConfig(env)).toEqual({
      required: false,
      enabled: false,
      misconfigured: false,
      siteKey: null,
      secret: null,
      hostnames: new Set<string>(),
    });
    expect(getTurnstilePublicConfig(env)).toEqual({
      siteKey: null,
      misconfigured: false,
    });

    const res = await verifyTurnstileRequest({
      token: "",
      expectedAction: "login",
      env,
    });
    expect(res).toEqual({ ok: true, skipped: true });
  });

  test("fail-closed 500 saat VERCEL=1 atau TURNSTILE_REQUIRED=1 namun kunci belum lengkap", async () => {
    for (const env of [
      { VERCEL: "1", BETTER_AUTH_URL: "https://aruji-quest.web.id" },
      {
        TURNSTILE_REQUIRED: "1",
        BETTER_AUTH_URL: "https://aruji-quest.web.id",
      },
      {
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAA_sitekey",
        BETTER_AUTH_URL: "https://aruji-quest.web.id",
      },
      {
        TURNSTILE_SECRET: "0x4AAAAAAA_secret",
        BETTER_AUTH_URL: "https://aruji-quest.web.id",
      },
    ]) {
      const cfg = getTurnstileConfig(env);
      expect(cfg.required).toBe(true);
      expect(cfg.misconfigured).toBe(true);

      const res = await verifyTurnstileRequest({
        token: "valid-token",
        expectedAction: "register",
        env,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.status).toBe(500);
        expect(res.code).toBe("INTERNAL_ERROR");
      }
    }
  });

  test("menghapus localhost dan 127.0.0.1 di Vercel/produksi tetapi mengizinkannya di dev lokal", () => {
    const devHosts = resolveTurnstileHostnames({
      NODE_ENV: "development",
      BETTER_AUTH_URL: "http://localhost:3000",
      TURNSTILE_HOSTNAMES: "localhost, 127.0.0.1",
    });
    expect(devHosts.has("localhost")).toBe(true);
    expect(devHosts.has("127.0.0.1")).toBe(true);

    const vercelHosts = resolveTurnstileHostnames({
      VERCEL: "1",
      NODE_ENV: "production",
      BETTER_AUTH_URL: "https://aruji-quest.web.id",
      TURNSTILE_HOSTNAMES: "aruji-quest.web.id,localhost,127.0.0.1",
    });
    expect(vercelHosts.has("aruji-quest.web.id")).toBe(true);
    expect(vercelHosts.has("localhost")).toBe(false);
    expect(vercelHosts.has("127.0.0.1")).toBe(false);

    const prodHosts = resolveTurnstileHostnames({
      NODE_ENV: "production",
      BETTER_AUTH_URL: "https://aruji-quest.web.id",
      TURNSTILE_HOSTNAMES: "localhost,127.0.0.1",
    });
    expect(prodHosts.size).toBe(0);
  });

  test("fallback hostname mengambil BETTER_AUTH_URL beserta pasangan www.", () => {
    const hosts = resolveTurnstileHostnames({
      VERCEL: "1",
      BETTER_AUTH_URL: "https://aruji-quest.web.id",
    });
    expect(hosts.has("aruji-quest.web.id")).toBe(true);
    expect(hosts.has("www.aruji-quest.web.id")).toBe(true);
    expect(hosts.has("localhost")).toBe(false);
  });
});

describe("extractTurnstileToken & verifyTurnstileRequest", () => {
  const configuredEnv = {
    VERCEL: "1",
    NODE_ENV: "production",
    BETTER_AUTH_URL: "https://aruji-quest.web.id",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAA_sitekey",
    TURNSTILE_SECRET: "0x4AAAAAAA_secret",
    TURNSTILE_HOSTNAMES: "aruji-quest.web.id,www.aruji-quest.web.id",
  };

  test("memprioritaskan header x-turnstile-token lalu fallback cf-turnstile-response", () => {
    const reqWithHeader = new Request(
      "https://aruji-quest.web.id/api/auth/sign-in/email",
      {
        method: "POST",
        headers: { [TURNSTILE_TOKEN_HEADER]: " header-tok " },
      },
    );
    expect(
      extractTurnstileToken(reqWithHeader, {
        "cf-turnstile-response": "body-tok",
      }),
    ).toBe("header-tok");

    const reqWithoutHeader = new Request(
      "https://aruji-quest.web.id/api/auth/sign-in/email",
      { method: "POST" },
    );
    expect(
      extractTurnstileToken(reqWithoutHeader, {
        "cf-turnstile-response": " body-tok ",
      }),
    ).toBe("body-tok");
  });

  test("menolak token kosong, token terlalu panjang, HTTP 500, dan error jaringan", async () => {
    const emptyRes = await verifyTurnstileRequest({
      token: "   ",
      expectedAction: "login",
      env: configuredEnv,
    });
    expect(emptyRes.ok).toBe(false);
    if (!emptyRes.ok) expect(emptyRes.status).toBe(403);

    const tooLongRes = await verifyTurnstileRequest({
      token: "a".repeat(MAX_TURNSTILE_TOKEN_LENGTH + 1),
      expectedAction: "login",
      env: configuredEnv,
    });
    expect(tooLongRes.ok).toBe(false);
    if (!tooLongRes.ok) expect(tooLongRes.status).toBe(403);

    const httpErrRes = await verifyTurnstileRequest({
      token: "tok-123",
      expectedAction: "login",
      env: configuredEnv,
      fetchImpl: (async () =>
        new Response("error", { status: 500 })) as unknown as typeof fetch,
    });
    expect(httpErrRes.ok).toBe(false);
    if (!httpErrRes.ok) expect(httpErrRes.status).toBe(403);

    const netErrRes = await verifyTurnstileRequest({
      token: "tok-123",
      expectedAction: "login",
      env: configuredEnv,
      fetchImpl: (async () => {
        throw new Error("ECONNRESET");
      }) as unknown as typeof fetch,
    });
    expect(netErrRes.ok).toBe(false);
    if (!netErrRes.ok) expect(netErrRes.status).toBe(403);
  });

  test("menolak success:false, action berbeda, dan hostname berbeda", async () => {
    for (const payload of [
      {
        success: false,
        action: "register",
        hostname: "aruji-quest.web.id",
        "error-codes": ["timeout-or-duplicate"],
      },
      {
        success: true,
        action: "login",
        hostname: "aruji-quest.web.id",
      },
      {
        success: true,
        action: "register",
        hostname: "evil.example.com",
      },
    ]) {
      const res = await verifyTurnstileRequest({
        token: "tok-abc",
        expectedAction: "register",
        env: configuredEnv,
        fetchImpl: (async () =>
          Response.json(payload)) as unknown as typeof fetch,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(403);
    }
  });

  test("lolos untuk token valid dan tidak mengirim remoteip bila unknown", async () => {
    let capturedBody = "";
    const res = await verifyTurnstileRequest({
      token: "tok-valid",
      expectedAction: "login",
      remoteIp: "unknown",
      env: configuredEnv,
      fetchImpl: (async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = String(init?.body ?? "");
        return Response.json({
          success: true,
          action: "login",
          hostname: "WWW.ARUJI-QUEST.WEB.ID",
        });
      }) as unknown as typeof fetch,
    });

    expect(res).toEqual({ ok: true });
    expect(capturedBody).toContain("secret=0x4AAAAAAA_secret");
    expect(capturedBody).toContain("response=tok-valid");
    expect(capturedBody).not.toContain("remoteip=");
  });

  test("lolos untuk action forgot_password yang valid dan menolak action mismatch", async () => {
    const okRes = await verifyTurnstileRequest({
      token: "tok-forgot",
      expectedAction: "forgot_password",
      env: configuredEnv,
      fetchImpl: (async () =>
        Response.json({
          success: true,
          action: "forgot_password",
          hostname: "aruji-quest.web.id",
        })) as unknown as typeof fetch,
    });
    expect(okRes).toEqual({ ok: true });

    const mismatchRes = await verifyTurnstileRequest({
      token: "tok-forgot",
      expectedAction: "forgot_password",
      env: configuredEnv,
      fetchImpl: (async () =>
        Response.json({
          success: true,
          action: "login",
          hostname: "aruji-quest.web.id",
        })) as unknown as typeof fetch,
    });
    expect(mismatchRes.ok).toBe(false);
    if (!mismatchRes.ok) expect(mismatchRes.status).toBe(403);
  });

  test("backoff retry skrip Turnstile mencoba 2 kali lalu berhenti", () => {
    expect(getTurnstileScriptRetryDelayMs(0)).toBeNull();
    expect(getTurnstileScriptRetryDelayMs(1)).toBe(1_200);
    expect(getTurnstileScriptRetryDelayMs(2)).toBe(2_500);
    expect(getTurnstileScriptRetryDelayMs(3)).toBeNull();
  });

  test("diagnostik kode error klien Turnstile membedakan transien dan memformat pesan aman", () => {
    expect(sanitizeTurnstileErrorCode("600010")).toBe("600010");
    expect(sanitizeTurnstileErrorCode(300030)).toBe("300030");
    expect(sanitizeTurnstileErrorCode("<script>")).toBeNull();
    expect(sanitizeTurnstileErrorCode("")).toBeNull();

    expect(isTransientTurnstileErrorCode("110600")).toBe(true);
    expect(isTransientTurnstileErrorCode("300030")).toBe(true);
    expect(isTransientTurnstileErrorCode("600010")).toBe(true);
    expect(isTransientTurnstileErrorCode("110200")).toBe(false);

    expect(formatTurnstileClientError("110200")).toContain("110200");
    expect(formatTurnstileClientError("110600")).toContain("jaringan lambat");
    expect(formatTurnstileClientError("300030")).toContain("DNS Pribadi");
    expect(formatTurnstileClientError("600010")).toContain("600010");
    expect(formatTurnstileClientError("999999")).toContain("(Kode: 999999)");
    expect(formatTurnstileClientError("<invalid>")).not.toContain("Kode:");
    expect(formatTurnstileClientError(undefined)).not.toContain("Kode:");
  });
});
