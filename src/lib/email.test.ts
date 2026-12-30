import { describe, expect, spyOn, test } from "bun:test";
import {
  buildPasswordResetEmailContent,
  escapeHtml,
  RESEND_API_URL,
  sendPasswordResetEmail,
} from "./email";

describe("escapeHtml & buildPasswordResetEmailContent", () => {
  test("meng-escape karakter HTML berbahaya pada nama dan URL", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;",
    );

    const content = buildPasswordResetEmailContent({
      name: `<img src=x onerror="alert(1)">`,
      resetUrl:
        "https://aruji-quest.web.id/api/auth/reset-password/tok?a=1&b=2",
      expiresMinutes: 30,
    });

    expect(content.html).not.toContain("<img");
    expect(content.html).toContain(
      "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
    );
    expect(content.html).toContain("tok?a=1&amp;b=2");
    expect(content.text).toContain("tok?a=1&b=2");
    expect(content.text).toContain("30 menit");
  });
});

describe("sendPasswordResetEmail", () => {
  test("mencetak tautan ke console pada mode dev tanpa RESEND_API_KEY", async () => {
    const infoSpy = spyOn(console, "info").mockImplementation(() => {});
    try {
      const result = await sendPasswordResetEmail({
        to: "player@example.com",
        name: "Kenji",
        resetUrl: "http://localhost:3000/api/auth/reset-password/dev-tok",
        env: { NODE_ENV: "development" },
      });

      expect(result).toEqual({
        delivered: true,
        mode: "console",
        messageId: null,
      });
      expect(infoSpy).toHaveBeenCalledTimes(1);
    } finally {
      infoSpy.mockRestore();
    }
  });

  test("melempar error saat mode disabled di produksi tanpa key", async () => {
    await expect(
      sendPasswordResetEmail({
        to: "player@example.com",
        name: "Kenji",
        resetUrl: "https://aruji-quest.web.id/api/auth/reset-password/tok",
        env: { NODE_ENV: "production" },
      }),
    ).rejects.toThrow("tidak aktif");
  });

  test("mengirim payload yang benar ke Resend API", async () => {
    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    const result = await sendPasswordResetEmail({
      to: "player@example.com",
      name: "Yuki",
      resetUrl: "https://aruji-quest.web.id/api/auth/reset-password/tok123",
      expiresMinutes: 30,
      env: {
        NODE_ENV: "production",
        RESEND_API_KEY: "re_live_secret_123",
        EMAIL_FROM: "Aruji Quest <noreply@aruji-quest.web.id>",
      },
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = String(url);
        capturedHeaders = Object.fromEntries(
          new Headers(init?.headers).entries(),
        );
        capturedBody = JSON.parse(String(init?.body ?? "{}"));
        return Response.json({ id: "msg_abc123" });
      }) as unknown as typeof fetch,
    });

    expect(result).toEqual({
      delivered: true,
      mode: "resend",
      messageId: "msg_abc123",
    });
    expect(capturedUrl).toBe(RESEND_API_URL);
    expect(capturedHeaders.authorization).toBe("Bearer re_live_secret_123");
    expect(capturedBody.from).toBe("Aruji Quest <noreply@aruji-quest.web.id>");
    expect(capturedBody.to).toEqual(["player@example.com"]);
    expect(typeof capturedBody.html).toBe("string");
    expect(typeof capturedBody.text).toBe("string");
  });

  test("menyamarkan detail sensitif pada error HTTP non-2xx dan gagal jaringan", async () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(
        sendPasswordResetEmail({
          to: "player@example.com",
          name: "Yuki",
          resetUrl:
            "https://aruji-quest.web.id/api/auth/reset-password/SECRET_TOKEN",
          env: {
            NODE_ENV: "production",
            RESEND_API_KEY: "re_secret_api_key",
          },
          fetchImpl: (async () =>
            new Response("unauthorized", {
              status: 401,
            })) as unknown as typeof fetch,
        }),
      ).rejects.toThrow("Gagal mengirim email");

      await expect(
        sendPasswordResetEmail({
          to: "player@example.com",
          name: "Yuki",
          resetUrl:
            "https://aruji-quest.web.id/api/auth/reset-password/SECRET_TOKEN",
          env: {
            NODE_ENV: "production",
            RESEND_API_KEY: "re_secret_api_key",
          },
          fetchImpl: (async () => {
            throw new Error("ECONNRESET");
          }) as unknown as typeof fetch,
        }),
      ).rejects.toThrow("Gagal mengirim email");

      const loggedText = errorSpy.mock.calls.flat().join(" ");
      expect(loggedText).not.toContain("re_secret_api_key");
      expect(loggedText).not.toContain("SECRET_TOKEN");
    } finally {
      errorSpy.mockRestore();
    }
  });
});
