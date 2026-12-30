import { describe, expect, test } from "bun:test";
import { requireInternalMultiplayerHmac } from "../../../src/lib/mp-internal-guard";
import { signMultiplayerTicket } from "../../../src/lib/mp-ticket";
import {
  isAllowedOrigin,
  readBoundedJson,
  signS2sHeaders,
  verifyTicketJwt,
} from "./security";

const SECRET = "shared-secret-min-32-chars-for-cross-runtime";

describe("mp-server security & cross-runtime compatibility", () => {
  test("JWT yang ditandatangani Next.js valid diverifikasi Web Crypto Worker", async () => {
    const nowSec = 1_700_000_000;
    const signed = signMultiplayerTicket(
      {
        userId: "u-99",
        characterId: "c-99",
        name: "Yuki",
        gender: "female",
        level: 4,
        weaponBonus: 4,
        cosmetics: {
          titleId: null,
          titleLabel: null,
          titleBadgeClass: null,
          frameId: null,
          frameMeta: null,
          auraId: null,
          auraColorHex: null,
          unlockedEmotePacks: [],
        },
        consumables: { onigiri: 2, timeScroll: 1 },
      },
      nowSec,
      SECRET,
    );
    expect(signed).not.toBeNull();
    if (!signed) return;

    const verified = await verifyTicketJwt(signed.ticket, SECRET, nowSec + 10);
    expect(verified.valid).toBe(true);
    if (verified.valid) {
      expect(verified.payload.characterId).toBe("c-99");
      expect(verified.payload.consumables.onigiri).toBe(2);
    }
  });

  test("HMAC S2S yang ditandatangani Worker valid diverifikasi Next.js guard", async () => {
    const rawBody = JSON.stringify({ jlptLevel: "N5", count: 12 });
    const nowMs = 1_700_000_000_000;
    const headers = await signS2sHeaders(rawBody, SECRET, nowMs);
    const req = new Request(
      "http://localhost/api/internal/multiplayer/questions",
      {
        method: "POST",
        headers,
        body: rawBody,
      },
    );

    const guard = requireInternalMultiplayerHmac(
      req,
      rawBody,
      nowMs + 1000,
      SECRET,
    );
    expect(guard.ok).toBe(true);
  });

  test("whitelist Origin hanya menerima daftar APP_ORIGIN", () => {
    expect(
      isAllowedOrigin(
        "https://aruji-quest.web.id",
        "https://aruji-quest.web.id,https://www.aruji-quest.web.id",
      ),
    ).toBe(true);
    expect(
      isAllowedOrigin("https://evil.example.com", "https://aruji-quest.web.id"),
    ).toBe(false);
  });

  test("fail-closed saat MULTIPLAYER_SECRET kosong dan menolak JSON melebihi batas", async () => {
    const verifyMissing = await verifyTicketJwt("a.b.c", "");
    expect(verifyMissing).toEqual({ valid: false, reason: "missing_secret" });

    await expect(signS2sHeaders("{}", "")).rejects.toThrow();

    const oversizedReq = new Request("https://mp.example/rooms/coop", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ junk: "x".repeat(4000) }),
    });
    const res = await readBoundedJson(oversizedReq, 512);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(413);
    }
  });
});
