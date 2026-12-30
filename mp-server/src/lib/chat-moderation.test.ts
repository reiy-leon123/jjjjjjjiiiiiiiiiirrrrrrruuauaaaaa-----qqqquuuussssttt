import { describe, expect, test } from "bun:test";
import {
  calculateGlobalMuteDurationMs,
  calculateRoomMuteDurationMs,
  validateChatMessage,
} from "./chat-moderation";

describe("mp-server chat-moderation mirror", () => {
  const now = 1_700_000_000_000;

  test("mengizinkan pesan Jepang & Indonesia normal tanpa false positive", () => {
    const samples = [
      "Halo semua! Yuk raid bareng di room aku.",
      "slot save aku penuh, masuk dungeon dulu ya",
      "おいしいね！がんばって！",
      "kasus kanji ini lumayan sulit",
    ];
    for (const rawText of samples) {
      const res = validateChatMessage({
        rawText,
        scope: "global",
        recentMessages: [],
        nowMs: now,
      });
      expect(res.ok).toBe(true);
    }
  });

  test("memblokir tautan, obfuscated dot, nomor telepon, judol, dan kata kasar", () => {
    const blocked: Array<{ text: string; expectedCode: string }> = [
      {
        text: "cek https://example.com sekarang",
        expectedCode: "external_link",
      },
      { text: "gabung discord(dot)gg/abc123", expectedCode: "external_link" },
      { text: "wa aku di 0812-3456-7890 ya", expectedCode: "phone_number" },
      { text: "info s10t g4c0r hari ini maxwin", expectedCode: "spam_promo" },
      { text: "dasar k o n t o l", expectedCode: "profanity" },
      { text: "死ねよ", expectedCode: "profanity" },
    ];
    for (const sample of blocked) {
      const res = validateChatMessage({
        rawText: sample.text,
        scope: "global",
        recentMessages: [],
        nowMs: now,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe(sample.expectedCode);
        expect(res.shouldStrike).toBe(true);
      }
    }
  });

  test("membedakan rate limit global (4s) vs room (1.5s)", () => {
    const recent = [{ text: "halo pertama", sentAt: now - 2_000 }];

    const globalRes = validateChatMessage({
      rawText: "pesan kedua berbeda",
      scope: "global",
      recentMessages: recent,
      nowMs: now,
    });
    expect(globalRes.ok).toBe(false);
    if (!globalRes.ok) {
      expect(globalRes.code).toBe("rate_cooldown");
    }

    const roomRes = validateChatMessage({
      rawText: "pesan kedua berbeda",
      scope: "room",
      recentMessages: recent,
      nowMs: now,
    });
    expect(roomRes.ok).toBe(true);
  });

  test("eskalasi durasi mute global & room sesuai aturan", () => {
    expect(calculateGlobalMuteDurationMs(1)).toBe(60_000);
    expect(calculateGlobalMuteDurationMs(2)).toBe(300_000);
    expect(calculateGlobalMuteDurationMs(3)).toBe(1_800_000);
    expect(calculateGlobalMuteDurationMs(4)).toBe(86_400_000);
    expect(calculateGlobalMuteDurationMs(9)).toBe(86_400_000);

    expect(calculateRoomMuteDurationMs(1)).toBe(30_000);
    expect(calculateRoomMuteDurationMs(2)).toBe(120_000);
    expect(calculateRoomMuteDurationMs(5)).toBe(120_000);
  });
});
