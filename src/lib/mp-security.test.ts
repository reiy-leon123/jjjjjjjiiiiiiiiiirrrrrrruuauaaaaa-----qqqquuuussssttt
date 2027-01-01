import { describe, expect, test } from "bun:test";
import { EMPTY_EQUIPPED_COSMETICS } from "./mp-cosmetics";
import {
  requireInternalMultiplayerHmac,
  signInternalMultiplayerPayload,
} from "./mp-internal-guard";
import { signMultiplayerTicket, verifyMultiplayerTicket } from "./mp-ticket";

const TEST_SECRET = "test-multiplayer-secret-at-least-32-chars-long";

describe("mp-internal-guard (S2S HMAC-SHA256)", () => {
  test("menerima request dengan timestamp & signature valid", () => {
    const rawBody = JSON.stringify({ jlptLevel: "N5", count: 12 });
    const nowMs = 1_700_000_000_000;
    const sig = signInternalMultiplayerPayload(nowMs, rawBody, TEST_SECRET);
    const req = new Request(
      "http://localhost/api/internal/multiplayer/questions",
      {
        method: "POST",
        headers: {
          "x-mp-timestamp": String(nowMs),
          "x-mp-signature": sig,
        },
        body: rawBody,
      },
    );

    const result = requireInternalMultiplayerHmac(
      req,
      rawBody,
      nowMs + 5_000,
      TEST_SECRET,
    );
    expect(result.ok).toBe(true);
  });

  test("menolak signature palsu dan timestamp kedaluwarsa > 30 detik", () => {
    const rawBody = JSON.stringify({ matchId: "m-1" });
    const nowMs = 1_700_000_000_000;
    const validSig = signInternalMultiplayerPayload(
      nowMs,
      rawBody,
      TEST_SECRET,
    );

    const badSigReq = new Request(
      "http://localhost/api/internal/multiplayer/finalize",
      {
        method: "POST",
        headers: {
          "x-mp-timestamp": String(nowMs),
          "x-mp-signature": "a".repeat(64),
        },
        body: rawBody,
      },
    );
    expect(
      requireInternalMultiplayerHmac(badSigReq, rawBody, nowMs, TEST_SECRET).ok,
    ).toBe(false);

    const expiredReq = new Request(
      "http://localhost/api/internal/multiplayer/finalize",
      {
        method: "POST",
        headers: {
          "x-mp-timestamp": String(nowMs - 31_000),
          "x-mp-signature": validSig,
        },
        body: rawBody,
      },
    );
    expect(
      requireInternalMultiplayerHmac(expiredReq, rawBody, nowMs, TEST_SECRET)
        .ok,
    ).toBe(false);
  });
});

describe("mp-ticket (Short-Lived JWT HS256)", () => {
  test("menandatangani dan memverifikasi tiket valid 60 detik", () => {
    const nowSec = 1_700_000_000;
    const signed = signMultiplayerTicket(
      {
        userId: "u-1",
        characterId: "c-1",
        name: "Kenji",
        gender: "male",
        level: 5,
        weaponBonus: 9,
        cosmetics: EMPTY_EQUIPPED_COSMETICS,
        consumables: { onigiri: 3, timeScroll: 2 },
      },
      nowSec,
      TEST_SECRET,
    );
    expect(signed).not.toBeNull();
    if (!signed) return;
    const verified = verifyMultiplayerTicket(
      signed.ticket,
      nowSec + 30,
      TEST_SECRET,
    );
    expect(verified.valid).toBe(true);
    if (verified.valid) {
      expect(verified.payload.characterId).toBe("c-1");
      expect(verified.payload.exp - verified.payload.iat).toBe(60);
    }
  });

  test("menolak tiket yang kedaluwarsa atau diubah", () => {
    const nowSec = 1_700_000_000;
    const signed = signMultiplayerTicket(
      {
        userId: "u-1",
        characterId: "c-1",
        name: "Yuki",
        gender: "female",
        level: 3,
        weaponBonus: 4,
        cosmetics: EMPTY_EQUIPPED_COSMETICS,
        consumables: { onigiri: 1, timeScroll: 0 },
      },
      nowSec,
      TEST_SECRET,
    );
    expect(signed).not.toBeNull();
    if (!signed) return;

    const expired = verifyMultiplayerTicket(
      signed.ticket,
      nowSec + 61,
      TEST_SECRET,
    );
    expect(expired.valid).toBe(false);
    if (!expired.valid) expect(expired.reason).toBe("expired");

    const parts = signed.ticket.split(".");
    const tampered = `${parts[0]}.${parts[1]}.${parts[2]?.slice(0, -1)}${parts[2]?.endsWith("a") ? "b" : "a"}`;
    const bad = verifyMultiplayerTicket(tampered, nowSec + 10, TEST_SECRET);
    expect(bad.valid).toBe(false);
  });

  test("mendukung round-trip klaim chat valid dan menolak klaim chat rusak", () => {
    const nowSec = 1_700_000_000;
    const signed = signMultiplayerTicket(
      {
        userId: "u-1",
        characterId: "c-1",
        name: "Kenji",
        gender: "male",
        level: 4,
        weaponBonus: 5,
        cosmetics: EMPTY_EQUIPPED_COSMETICS,
        consumables: { onigiri: 1, timeScroll: 1 },
        chat: {
          canGlobalChat: true,
          isModerator: false,
          mutedUntil: nowSec * 1000 + 60_000,
          isChatBanned: false,
        },
      },
      nowSec,
      TEST_SECRET,
    );
    expect(signed).not.toBeNull();
    if (!signed) return;

    const verified = verifyMultiplayerTicket(
      signed.ticket,
      nowSec + 5,
      TEST_SECRET,
    );
    expect(verified.valid).toBe(true);
    if (verified.valid) {
      expect(verified.payload.chat?.canGlobalChat).toBe(true);
      expect(verified.payload.chat?.isModerator).toBe(false);
      expect(verified.payload.chat?.isChatBanned).toBe(false);
      expect(verified.payload.chat?.mutedUntil).toBe(nowSec * 1000 + 60_000);
    }

    const malformedSigned = signMultiplayerTicket(
      {
        userId: "u-1",
        characterId: "c-1",
        name: "Kenji",
        gender: "male",
        level: 4,
        weaponBonus: 5,
        cosmetics: EMPTY_EQUIPPED_COSMETICS,
        consumables: { onigiri: 1, timeScroll: 1 },
        chat: {
          canGlobalChat: true,
          isModerator: false,
          mutedUntil: "not-a-timestamp" as unknown as number,
          isChatBanned: false,
        },
      },
      nowSec,
      TEST_SECRET,
    );
    expect(malformedSigned).not.toBeNull();
    if (!malformedSigned) return;

    const rejected = verifyMultiplayerTicket(
      malformedSigned.ticket,
      nowSec + 5,
      TEST_SECRET,
    );
    expect(rejected.valid).toBe(false);
    if (!rejected.valid) expect(rejected.reason).toBe("malformed");
  });

  test("mendukung heroId opsional valid (fist/onmyouji), legacy tanpa heroId, dan menolak heroId invalid", () => {
    const nowSec = 1_700_000_000;
    const base = {
      userId: "u-h",
      characterId: "c-h",
      name: "Hero",
      gender: "male" as const,
      level: 2,
      weaponBonus: 0,
      cosmetics: EMPTY_EQUIPPED_COSMETICS,
      consumables: { onigiri: 0, timeScroll: 0 },
    };

    const fistTicket = signMultiplayerTicket(
      { ...base, heroId: "fist" },
      nowSec,
      TEST_SECRET,
    );
    expect(fistTicket).not.toBeNull();
    if (fistTicket) {
      const res = verifyMultiplayerTicket(
        fistTicket.ticket,
        nowSec + 5,
        TEST_SECRET,
      );
      expect(res.valid).toBe(true);
      if (res.valid) expect(res.payload.heroId).toBe("fist");
    }

    const onmyoujiTicket = signMultiplayerTicket(
      { ...base, gender: "female", heroId: "onmyouji" },
      nowSec,
      TEST_SECRET,
    );
    expect(onmyoujiTicket).not.toBeNull();
    if (onmyoujiTicket) {
      const res = verifyMultiplayerTicket(
        onmyoujiTicket.ticket,
        nowSec + 5,
        TEST_SECRET,
      );
      expect(res.valid).toBe(true);
      if (res.valid) expect(res.payload.heroId).toBe("onmyouji");
    }

    const legacyTicket = signMultiplayerTicket(base, nowSec, TEST_SECRET);
    expect(legacyTicket).not.toBeNull();
    if (legacyTicket) {
      const res = verifyMultiplayerTicket(
        legacyTicket.ticket,
        nowSec + 5,
        TEST_SECRET,
      );
      expect(res.valid).toBe(true);
      if (res.valid) expect(res.payload.heroId).toBeUndefined();
    }

    const invalidTicket = signMultiplayerTicket(
      { ...base, heroId: "ninja" as "kenji" },
      nowSec,
      TEST_SECRET,
    );
    expect(invalidTicket).not.toBeNull();
    if (invalidTicket) {
      const res = verifyMultiplayerTicket(
        invalidTicket.ticket,
        nowSec + 5,
        TEST_SECRET,
      );
      expect(res.valid).toBe(false);
      if (!res.valid) expect(res.reason).toBe("malformed");
    }
  });
});
