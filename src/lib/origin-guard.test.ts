import { describe, expect, test } from "bun:test";
import {
  assertSameOriginMutation,
  isSameOriginMutation,
  resolveTrustedOrigins,
} from "./origin-guard";

describe("origin-guard", () => {
  test("mengizinkan permintaan dengan Origin yang sama", () => {
    const req = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    });
    expect(isSameOriginMutation(req)).toBe(true);
    expect(assertSameOriginMutation(req)).toBeNull();
  });

  test("menolak permintaan lintas origin", () => {
    const req = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(isSameOriginMutation(req)).toBe(false);
    const res = assertSameOriginMutation(req);
    expect(res?.status).toBe(403);
  });

  test("menerima fallback Referer same-origin saat Origin absen dan menolak Referer asing", () => {
    const okReq = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: { referer: "http://localhost:3000/create-character" },
    });
    expect(isSameOriginMutation(okReq)).toBe(true);

    const badReq = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: { referer: "https://attacker.example/form" },
    });
    expect(isSameOriginMutation(badReq)).toBe(false);
  });

  test("menolak mutasi tanpa Origin maupun Referer", () => {
    const req = new Request("http://localhost:3000/api/character", {
      method: "POST",
    });
    expect(isSameOriginMutation(req)).toBe(false);
  });

  test("menolak spoof x-forwarded-host di luar Vercel", () => {
    const spoofed = new Request("http://localhost:3000/api/character", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "https",
      },
    });
    expect(isSameOriginMutation(spoofed, undefined, {})).toBe(false);
  });

  test("resolveTrustedOrigins otomatis mendukung apex, www, Vercel URL, dan env tambahan", () => {
    expect(resolveTrustedOrigins("http://localhost:3000", {})).toEqual([
      "http://localhost:3000",
    ]);

    expect(
      resolveTrustedOrigins("https://aruji-quest.web.id", {
        VERCEL_PROJECT_PRODUCTION_URL: "aruji-quest.vercel.app",
        VERCEL_URL: "aruji-quest-preview.vercel.app",
      }),
    ).toEqual([
      "https://aruji-quest.web.id",
      "https://www.aruji-quest.web.id",
      "https://aruji-quest.vercel.app",
      "https://aruji-quest-preview.vercel.app",
    ]);

    expect(
      resolveTrustedOrigins("https://www.aruji-quest.web.id", {
        BETTER_AUTH_TRUSTED_ORIGINS: "https://staging.aruji-quest.web.id",
      }),
    ).toEqual([
      "https://www.aruji-quest.web.id",
      "https://aruji-quest.web.id",
      "https://staging.aruji-quest.web.id",
      "https://www.staging.aruji-quest.web.id",
    ]);
  });
});
