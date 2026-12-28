import { describe, expect, test } from "bun:test";
import { extractSpeakableJapanese } from "./audio";
import { buildFuriganaHint, parseShopEffect } from "./shop-service";

describe("shop-service helpers", () => {
  test("parseShopEffect memvalidasi JSON efek dan memakai fallback aman bila rusak", () => {
    expect(
      parseShopEffect(
        JSON.stringify({
          atkBonus: 9,
          description: "Wakizashi (+9 ATK).",
        }),
      ),
    ).toEqual({ atkBonus: 9, description: "Wakizashi (+9 ATK)." });

    expect(parseShopEffect("not-json")).toEqual({
      description: "Item petualangan.",
    });
  });

  test("buildFuriganaHint memberi bantuan yang relevan tanpa bocor kunci romaji pada soal baca", () => {
    const readingHint = buildFuriganaHint(
      {
        prompt: "Bagaimana cara membaca kata ini?",
        subPrompt: "確認",
        category: "kanji",
        jlptLevel: "N3",
      },
      {
        symbol: "確",
        reading: "kaku",
        meaning: "Pasti",
        visualHint: "Radikal batu 石 di kiri",
      },
    );
    expect(readingHint).toContain("Radikal batu");
    expect(readingHint).toContain("Pasti");

    const meaningHint = buildFuriganaHint(
      {
        prompt: "Apa arti Kanji berikut?",
        subPrompt: "山",
        category: "kanji",
        jlptLevel: "N5",
      },
      {
        symbol: "山",
        reading: "yama / san",
        meaning: "Gunung",
        visualHint: "Tiga puncak gunung",
      },
    );
    expect(meaningHint).toContain("yama / san");

    const parenHint = buildFuriganaHint(
      {
        prompt: "Apa arti kosakata berikut?",
        subPrompt: "電車 (でんしゃ)",
        category: "vocab",
        jlptLevel: "N5",
      },
      null,
    );
    expect(parenHint).toContain("でんしゃ");
  });
});

describe("extractSpeakableJapanese", () => {
  test("membersihkan placeholder kosong dan catatan romaji dalam kurung", () => {
    expect(extractSpeakableJapanese("たべます (tabemasu)")).toBe("たべます");
    expect(extractSpeakableJapanese("わたし は ( ___ ) いきます。")).toBe(
      "わたし は いきます。",
    );
    expect(extractSpeakableJapanese("   ")).toBe("");
  });
});
