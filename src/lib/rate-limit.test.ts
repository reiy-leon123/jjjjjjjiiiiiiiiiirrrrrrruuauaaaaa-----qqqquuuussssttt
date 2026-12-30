import { describe, expect, test } from "bun:test";
import { buildRateLimitKey, getClientAddress } from "./rate-limit";

describe("rate-limit helpers", () => {
  test("getClientAddress membaca entri X-Forwarded-For paling kanan sesuai proxy hops", () => {
    const spoofed = new Request(
      "http://localhost:3000/api/auth/sign-in/email",
      {
        headers: {
          "x-forwarded-for": "1.2.3.4, 203.0.113.55",
        },
      },
    );
    expect(getClientAddress(spoofed, {})).toBe("203.0.113.55");
    expect(getClientAddress(spoofed, { ARUJI_TRUSTED_PROXY_HOPS: "2" })).toBe(
      "1.2.3.4",
    );
    expect(getClientAddress(spoofed, { ARUJI_TRUSTED_PROXY_HOPS: "0" })).toBe(
      "unknown",
    );
  });

  test("buildRateLimitKey menormalisasi huruf dan meng-hash subject", () => {
    const k1 = buildRateLimitKey("auth:login:email", "Kenji@Example.com ");
    const k2 = buildRateLimitKey("auth:login:email", "kenji@example.com");
    expect(k1).toBe(k2);
    expect(k1).not.toContain("kenji@example.com");
    expect(k1.startsWith("auth:login:email:")).toBe(true);
  });
});
