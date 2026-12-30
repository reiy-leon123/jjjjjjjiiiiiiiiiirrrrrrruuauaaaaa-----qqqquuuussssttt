import { describe, expect, test } from "bun:test";
import {
  calculateGlobalMuteDurationMs,
  calculateRoomMuteDurationMs,
  countEmotesInMessage,
  detectBlockedContent,
  detectExternalLinkOrContact,
  hasZalgoFlood,
  isChatModeratorEmail,
  isDuplicateOrNearDuplicate,
  validateChatMessage,
} from "./chat-moderation";

const NOW = 1_750_000_000_000;

describe("chat-moderation — teks valid & bahasa Jepang", () => {
  test("mengizinkan pesan normal Indonesia, Inggris, dan Jepang tanpa false positive", () => {
    const validSamples = [
      "ありがとうございます！",
      "がんばって！",
      "N5の漢字を勉強しています",
      "おいしいね",
      "slot save 1 sudah aman",
      "masuk room AB12CD jam 10:30",
      "boss HP 1000 ayo serangan terakhir!",
      "coklat dan teh :tea: enak sekali",
      "か\u3099んばって！", // Hiragana NFD dakuten harus dinormalisasi ke NFC
    ];

    for (const rawText of validSamples) {
      const res = validateChatMessage({
        rawText,
        scope: "global",
        recentMessages: [],
        nowMs: NOW,
      });
      expect(res.ok).toBe(true);
    }
  });
});

describe("chat-moderation — tautan, nomor telepon, & obfuscation", () => {
  test("menolak URL, domain, obfuscation (dot), undangan chat, dan nomor WA", () => {
    expect(
      detectExternalLinkOrContact("cek https://example.com sekarang"),
    ).toBe("external_link");
    expect(detectExternalLinkOrContact("buka www.situs.id")).toBe(
      "external_link",
    );
    expect(detectExternalLinkOrContact("join discord.gg/abcdef")).toBe(
      "external_link",
    );
    expect(detectExternalLinkOrContact("chat t.me/grupbelajar")).toBe(
      "external_link",
    );
    expect(detectExternalLinkOrContact("kunjungi web (dot) com")).toBe(
      "external_link",
    );
    expect(detectExternalLinkOrContact("hubungi 0812-3456-7890")).toBe(
      "phone_number",
    );
    expect(detectExternalLinkOrContact("wa +62 812 9999 0000")).toBe(
      "phone_number",
    );
  });

  test("mengizinkan kode angka pendek seperti HP, tahun, dan kode room", () => {
    expect(detectExternalLinkOrContact("boss HP 1000 di 2026")).toBeNull();
    expect(detectExternalLinkOrContact("kode room AB12CD")).toBeNull();
  });
});

describe("chat-moderation — zalgo, flood, caps, & emote", () => {
  test("mendeteksi Zalgo tetapi aman untuk kana NFD Jepang", () => {
    expect(hasZalgoFlood("か\u3099んばって")).toBe(false);
    expect(hasZalgoFlood("a\u0300\u0301\u0302\u0303halo")).toBe(true);
  });

  test("menolak char flood, CAPS berlebihan, dan >5 emote", () => {
    const flood = validateChatMessage({
      rawText: "aaaaaaahhhhhhh",
      scope: "global",
      recentMessages: [],
      nowMs: NOW,
    });
    expect(flood.ok).toBe(false);
    if (!flood.ok) {
      expect(flood.code).toBe("char_flood");
      expect(flood.shouldStrike).toBe(true);
    }

    const caps = validateChatMessage({
      rawText: "HALO SEMUANYA AYO MASUK ROOM SEKARANG",
      scope: "global",
      recentMessages: [],
      nowMs: NOW,
    });
    expect(caps.ok).toBe(false);
    if (!caps.ok) expect(caps.code).toBe("excessive_caps");

    expect(countEmotesInMessage(":fire: :swords: :oni: 🔥 ⚡ 💥")).toBe(6);
    const emotes = validateChatMessage({
      rawText: ":fire: :swords: :oni: 🔥 ⚡ 💥",
      scope: "global",
      recentMessages: [],
      nowMs: NOW,
    });
    expect(emotes.ok).toBe(false);
    if (!emotes.ok) expect(emotes.code).toBe("too_many_emotes");
  });
});

describe("chat-moderation — judol, profanity, & anti false-positive", () => {
  test("menolak promosi judol & profanity termasuk l33tspeak dan huruf berjarak", () => {
    expect(detectBlockedContent("daftar slot gacor hari ini")).toBe(
      "spam_promo",
    );
    expect(detectBlockedContent("main j u d o l yuk")).toBe("spam_promo");
    expect(detectBlockedContent("auto m@xw1n terus")).toBe("spam_promo");
    expect(detectBlockedContent("cek rtp live sekarang")).toBe("spam_promo");
    expect(detectBlockedContent("dasar k0nt0l")).toBe("profanity");
    expect(detectBlockedContent("お前は死ね")).toBe("profanity");
  });

  test("tidak memicu false positive pada kosakata normal", () => {
    expect(detectBlockedContent("masuk room kasus baru")).toBeNull();
    expect(detectBlockedContent("slot save nomor 2")).toBeNull();
    expect(detectBlockedContent("おいしいね！")).toBeNull();
    expect(detectBlockedContent("よろしくおねがいします")).toBeNull();
  });
});

describe("chat-moderation — duplikat, rate limit, eskalasi, & moderator", () => {
  test("mendeteksi duplikat persis dan mirip fuzzy dalam jendela waktu", () => {
    const recent = [
      { text: "Cari party raid N5 sekarang!", sentAt: NOW - 10_000 },
    ];
    expect(
      isDuplicateOrNearDuplicate(
        "cari party raid n5 sekarang!",
        recent,
        60_000,
        NOW,
      ),
    ).toBe(true);
    expect(
      isDuplicateOrNearDuplicate(
        "Cari party raid N5 sekarangg",
        recent,
        60_000,
        NOW,
      ),
    ).toBe(true);
    expect(
      isDuplicateOrNearDuplicate(
        "Cari party raid N5 sekarang!",
        recent,
        5_000,
        NOW,
      ),
    ).toBe(false);

    const jpRecent = [
      { text: "一緒にボスを倒しましょう", sentAt: NOW - 5_000 },
    ];
    expect(
      isDuplicateOrNearDuplicate(
        "一緒にボスを倒しましょう！",
        jpRecent,
        60_000,
        NOW,
      ),
    ).toBe(true);
  });

  test("menerapkan cooldown & batas jendela berbeda antara global dan room", () => {
    const recentOne = [{ text: "Halo semua", sentAt: NOW - 2_000 }];
    const globalCooldown = validateChatMessage({
      rawText: "Ayo main bareng",
      scope: "global",
      recentMessages: recentOne,
      nowMs: NOW,
    });
    expect(globalCooldown.ok).toBe(false);
    if (!globalCooldown.ok) {
      expect(globalCooldown.code).toBe("rate_cooldown");
      expect(globalCooldown.shouldStrike).toBe(false);
    }

    const roomAllowed = validateChatMessage({
      rawText: "Ayo main bareng",
      scope: "room",
      recentMessages: recentOne,
      nowMs: NOW,
    });
    expect(roomAllowed.ok).toBe(true);

    const sixGlobal = Array.from({ length: 6 }, (_, i) => ({
      text: `pesan unik nomor ${i + 1}`,
      sentAt: NOW - (50_000 - i * 8_000),
    }));
    const globalWindow = validateChatMessage({
      rawText: "pesan ketujuh yang berbeda total",
      scope: "global",
      recentMessages: sixGlobal,
      nowMs: NOW,
    });
    expect(globalWindow.ok).toBe(false);
    if (!globalWindow.ok) {
      expect(globalWindow.code).toBe("rate_window");
      expect(globalWindow.shouldStrike).toBe(true);
    }
  });

  test("menghitung durasi eskalasi & mengecek email moderator fail-closed", () => {
    expect(calculateGlobalMuteDurationMs(1)).toBe(60_000);
    expect(calculateGlobalMuteDurationMs(2)).toBe(300_000);
    expect(calculateGlobalMuteDurationMs(3)).toBe(1_800_000);
    expect(calculateGlobalMuteDurationMs(4)).toBe(86_400_000);
    expect(calculateGlobalMuteDurationMs(9)).toBe(86_400_000);

    expect(calculateRoomMuteDurationMs(1)).toBe(30_000);
    expect(calculateRoomMuteDurationMs(2)).toBe(120_000);
    expect(calculateRoomMuteDurationMs(5)).toBe(120_000);

    expect(isChatModeratorEmail("mod@example.com", undefined)).toBe(false);
    expect(isChatModeratorEmail("mod@example.com", "")).toBe(false);
    expect(
      isChatModeratorEmail(
        "MOD@Example.com",
        "admin@aruji.test, mod@example.com",
      ),
    ).toBe(true);
    expect(
      isChatModeratorEmail(
        "user@example.com",
        "admin@aruji.test, mod@example.com",
      ),
    ).toBe(false);
  });
});
