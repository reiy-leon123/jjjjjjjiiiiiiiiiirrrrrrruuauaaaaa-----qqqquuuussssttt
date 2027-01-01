import { describe, expect, test } from "bun:test";
import {
  requireInternalMultiplayerHmac,
  signInternalMultiplayerPayload,
} from "../../../src/lib/mp-internal-guard";
import { signMultiplayerTicket } from "../../../src/lib/mp-ticket";
import {
  isAllowedOrigin,
  readBoundedJson,
  signS2sHeaders,
  verifyS2sHeaders,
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

  test("JWT dengan chat claims valid diterima dan malformed ditolak", async () => {
    const nowSec = 1_700_000_000;
    const signedValid = signMultiplayerTicket(
      {
        userId: "u-chat",
        characterId: "c-chat",
        name: "Sora",
        gender: "male",
        level: 3,
        weaponBonus: 2,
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
        consumables: { onigiri: 1, timeScroll: 0 },
        chat: {
          canGlobalChat: true,
          isModerator: true,
          mutedUntil: null,
          isChatBanned: false,
        },
      },
      nowSec,
      SECRET,
    );
    expect(signedValid).not.toBeNull();
    if (!signedValid) return;
    const okRes = await verifyTicketJwt(signedValid.ticket, SECRET, nowSec + 5);
    expect(okRes.valid).toBe(true);
    if (okRes.valid) {
      expect(okRes.payload.chat?.isModerator).toBe(true);
    }

    const signedBad = signMultiplayerTicket(
      {
        userId: "u-chat-bad",
        characterId: "c-chat-bad",
        name: "Sora",
        gender: "male",
        level: 3,
        weaponBonus: 2,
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
        consumables: { onigiri: 1, timeScroll: 0 },
        chat: {
          canGlobalChat: true,
          isModerator: false,
          mutedUntil: "invalid" as unknown as number,
          isChatBanned: false,
        },
      },
      nowSec,
      SECRET,
    );
    expect(signedBad).not.toBeNull();
    if (!signedBad) return;
    const badRes = await verifyTicketJwt(signedBad.ticket, SECRET, nowSec + 5);
    expect(badRes).toEqual({ valid: false, reason: "malformed" });
  });

  test("HMAC S2S dari Next.js valid diverifikasi Web Crypto verifyS2sHeaders di Worker", async () => {
    const rawBody = JSON.stringify({
      characterId: "c-1",
      action: "mute",
      mutedUntil: 1_700_000_060_000,
      isChatBanned: false,
      reason: "Spam berulang",
    });
    const nowMs = 1_700_000_000_000;
    const sig = signInternalMultiplayerPayload(nowMs, rawBody, SECRET);
    const req = new Request(
      "https://mp.example/internal/global-chat/sanction",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-MP-Timestamp": String(nowMs),
          "X-MP-Signature": sig,
        },
        body: rawBody,
      },
    );

    const ok = await verifyS2sHeaders(req, rawBody, SECRET, nowMs + 1_000);
    expect(ok).toEqual({ ok: true });

    const expired = await verifyS2sHeaders(
      req,
      rawBody,
      SECRET,
      nowMs + 60_000,
    );
    expect(expired).toEqual({ ok: false, reason: "expired" });

    const tampered = await verifyS2sHeaders(
      req,
      `${rawBody} `,
      SECRET,
      nowMs + 1_000,
    );
    expect(tampered).toEqual({ ok: false, reason: "bad_sig" });
  });

  test("verifyTicketJwt menerima heroId valid (fist/onmyouji), legacy tanpa heroId, dan menolak invalid", async () => {
    const nowSec = 1_700_000_000;
    const base = {
      userId: "u-hero",
      characterId: "c-hero",
      name: "Hero",
      gender: "male" as const,
      level: 3,
      weaponBonus: 0,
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
      consumables: { onigiri: 0, timeScroll: 0 },
    };

    const fist = signMultiplayerTicket(
      { ...base, heroId: "fist" },
      nowSec,
      SECRET,
    );
    expect(fist).not.toBeNull();
    if (fist) {
      const res = await verifyTicketJwt(fist.ticket, SECRET, nowSec + 5);
      expect(res.valid).toBe(true);
      if (res.valid) expect(res.payload.heroId).toBe("fist");
    }

    const onmyouji = signMultiplayerTicket(
      { ...base, gender: "female", heroId: "onmyouji" },
      nowSec,
      SECRET,
    );
    expect(onmyouji).not.toBeNull();
    if (onmyouji) {
      const res = await verifyTicketJwt(onmyouji.ticket, SECRET, nowSec + 5);
      expect(res.valid).toBe(true);
      if (res.valid) expect(res.payload.heroId).toBe("onmyouji");
    }

    const legacy = signMultiplayerTicket(base, nowSec, SECRET);
    expect(legacy).not.toBeNull();
    if (legacy) {
      const res = await verifyTicketJwt(legacy.ticket, SECRET, nowSec + 5);
      expect(res.valid).toBe(true);
      if (res.valid) expect(res.payload.heroId).toBeUndefined();
    }

    const invalid = signMultiplayerTicket(
      { ...base, heroId: "ninja" as "kenji" },
      nowSec,
      SECRET,
    );
    expect(invalid).not.toBeNull();
    if (invalid) {
      const res = await verifyTicketJwt(invalid.ticket, SECRET, nowSec + 5);
      expect(res).toEqual({ valid: false, reason: "malformed" });
    }
  });
});
