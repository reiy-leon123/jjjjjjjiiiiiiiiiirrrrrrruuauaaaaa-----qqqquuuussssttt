import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { COIN_ICON_ASSET, getShopItemIcon } from "@/lib/assets";
import { isReadingQuestionPrompt } from "@/lib/dojo-audio";
import { parseStrokeDataJson } from "@/lib/srs";
import { shopItemEffectSchema } from "@/lib/validators";
import { SEED_HONOR_SHOP_ITEMS } from "./honor-shop-data";
import { getKanjiJukugo } from "./lessons/kanji-jukugo";
import { getKanjiReadingGuide } from "./lessons/kanji-readings";
import { getKanjiTheme } from "./lessons/kanji-themes";
import { JLPT_LEVELS } from "./schema";
import { SEED_LESSONS, SEED_QUESTIONS, SEED_SHOP_ITEMS } from "./seed-data";
import { LESSON_STROKE_DATA } from "./stroke-data";

const ALL_GOJUON_HIRAGANA = [
  "あ",
  "い",
  "う",
  "え",
  "お",
  "か",
  "き",
  "く",
  "け",
  "こ",
  "さ",
  "し",
  "す",
  "せ",
  "そ",
  "た",
  "ち",
  "つ",
  "て",
  "と",
  "な",
  "に",
  "ぬ",
  "ね",
  "の",
  "は",
  "ひ",
  "ふ",
  "へ",
  "ほ",
  "ま",
  "み",
  "む",
  "め",
  "も",
  "や",
  "ゆ",
  "よ",
  "ら",
  "り",
  "る",
  "れ",
  "ろ",
  "わ",
  "を",
  "ん",
] as const;

const ALL_GOJUON_KATAKANA = [
  "ア",
  "イ",
  "ウ",
  "エ",
  "オ",
  "カ",
  "キ",
  "ク",
  "ケ",
  "コ",
  "サ",
  "シ",
  "ス",
  "セ",
  "ソ",
  "タ",
  "チ",
  "ツ",
  "テ",
  "ト",
  "ナ",
  "ニ",
  "ヌ",
  "ネ",
  "ノ",
  "ハ",
  "ヒ",
  "フ",
  "ヘ",
  "ホ",
  "マ",
  "ミ",
  "ム",
  "メ",
  "モ",
  "ヤ",
  "ユ",
  "ヨ",
  "ラ",
  "リ",
  "ル",
  "レ",
  "ロ",
  "ワ",
  "ヲ",
  "ン",
] as const;

const LEGACY_LESSON_IDS = [
  // 15 Hiragana lama
  "lesson-hira-a",
  "lesson-hira-i",
  "lesson-hira-u",
  "lesson-hira-e",
  "lesson-hira-o",
  "lesson-hira-ka",
  "lesson-hira-ki",
  "lesson-hira-ku",
  "lesson-hira-ke",
  "lesson-hira-ko",
  "lesson-hira-sa",
  "lesson-hira-shi",
  "lesson-hira-su",
  "lesson-hira-se",
  "lesson-hira-so",
  // 10 Katakana lama
  "lesson-kata-a",
  "lesson-kata-i",
  "lesson-kata-u",
  "lesson-kata-e",
  "lesson-kata-o",
  "lesson-kata-ka",
  "lesson-kata-ki",
  "lesson-kata-ku",
  "lesson-kata-ke",
  "lesson-kata-ko",
  // 10 Kanji N5 lama
  "lesson-kanji-hi",
  "lesson-kanji-tsuki",
  "lesson-kanji-ka",
  "lesson-kanji-mizu",
  "lesson-kanji-ki",
  "lesson-kanji-kane",
  "lesson-kanji-tsuchi",
  "lesson-kanji-yama",
  "lesson-kanji-kawa",
  "lesson-kanji-hito",
  // 8 Kanji N4–N1 lama
  "lesson-kanji-n4-ben",
  "lesson-kanji-n4-kei",
  "lesson-kanji-n3-kaku",
  "lesson-kanji-n3-kai",
  "lesson-kanji-n2-ha",
  "lesson-kanji-n2-i",
  "lesson-kanji-n1-mou",
  "lesson-kanji-n1-sui",
] as const;

describe("seed-data integrity", () => {
  test("melengkapi seluruh 46 Hiragana, 46 Katakana, 103 Kanji N5, 200 Kanji N4, 360 Kanji N3, 360 Kanji N2, dan 2+ Kanji N1", () => {
    const hiragana = SEED_LESSONS.filter((l) => l.category === "hiragana");
    const katakana = SEED_LESSONS.filter((l) => l.category === "katakana");
    const kanjiN5 = SEED_LESSONS.filter(
      (l) => l.category === "kanji" && l.jlptLevel === "N5",
    );
    const kanjiN4 = SEED_LESSONS.filter(
      (l) => l.category === "kanji" && l.jlptLevel === "N4",
    );
    const kanjiN3 = SEED_LESSONS.filter(
      (l) => l.category === "kanji" && l.jlptLevel === "N3",
    );
    const kanjiN2 = SEED_LESSONS.filter(
      (l) => l.category === "kanji" && l.jlptLevel === "N2",
    );
    const kanjiAdvanced = SEED_LESSONS.filter(
      (l) => l.category === "kanji" && l.jlptLevel === "N1",
    );
    const allKanji = SEED_LESSONS.filter((l) => l.category === "kanji");

    expect(SEED_LESSONS.length).toBe(1117);
    expect(hiragana.length).toBe(46);
    expect(katakana.length).toBe(46);
    expect(kanjiN5.length).toBe(103);
    expect(kanjiN4.length).toBe(200);
    expect(kanjiN3.length).toBe(360);
    expect(kanjiN2.length).toBe(360);
    expect(kanjiAdvanced.length).toBeGreaterThanOrEqual(2);

    const hiraSymbols = new Set(hiragana.map((l) => l.symbol));
    const kataSymbols = new Set(katakana.map((l) => l.symbol));
    const allKanjiSymbols = new Set(allKanji.map((l) => l.symbol));

    expect(hiraSymbols.size).toBe(46);
    for (const ch of ALL_GOJUON_HIRAGANA) {
      expect(hiraSymbols.has(ch)).toBe(true);
    }

    expect(kataSymbols.size).toBe(46);
    for (const ch of ALL_GOJUON_KATAKANA) {
      expect(kataSymbols.has(ch)).toBe(true);
    }

    // Tidak ada duplikasi simbol Kanji lintas level (N5, N4, N3–N1)
    expect(allKanjiSymbols.size).toBe(allKanji.length);

    const ids = new Set(SEED_LESSONS.map((l) => l.id));
    expect(ids.size).toBe(SEED_LESSONS.length);

    const orderIndexes = new Set(SEED_LESSONS.map((l) => l.orderIndex));
    expect(orderIndexes.size).toBe(SEED_LESSONS.length);

    for (const legacyId of LEGACY_LESSON_IDS) {
      expect(ids.has(legacyId)).toBe(true);
    }

    for (const lesson of SEED_LESSONS) {
      expect(lesson.mnemonicTrick.trim().length).toBeGreaterThan(10);
      expect(lesson.visualHint.trim().length).toBeGreaterThan(5);
    }
  });

  test("seluruh 1025 Kanji memiliki tema valid dan minimal 2 contoh Jukugo berbahasa Jepang murni", () => {
    const allKanji = SEED_LESSONS.filter((l) => l.category === "kanji");
    expect(allKanji.length).toBe(1025);

    for (const kanji of allKanji) {
      expect(getKanjiTheme(kanji)).not.toBeNull();
      const jukugo = getKanjiJukugo(kanji.id);
      expect(jukugo.length).toBeGreaterThanOrEqual(2);
      for (const item of jukugo) {
        expect(item.word.trim().length).toBeGreaterThanOrEqual(1);
        expect(item.reading.trim().length).toBeGreaterThanOrEqual(1);
        expect(/[a-zA-Z()]/.test(item.reading)).toBe(false);
        expect(item.meaning.trim().length).toBeGreaterThan(1);
      }
    }
  });

  test("setiap materi Dojo memiliki data urutan guratan KanjiVG SVG valid", () => {
    for (const lesson of SEED_LESSONS) {
      const strokes = LESSON_STROKE_DATA[lesson.id];
      expect(strokes).toBeDefined();
      const parsed = parseStrokeDataJson(JSON.stringify(strokes));
      expect(parsed.length).toBeGreaterThanOrEqual(1);
      expect(parsed.length).toBe(strokes?.length);
      for (const stroke of parsed) {
        expect(typeof stroke).toBe("string");
        if (typeof stroke === "string") {
          expect(/^[Mm]/.test(stroke.trim())).toBe(true);
        }
      }
    }
  });

  test("seluruh 1025 Kanji memiliki panduan Kun'yomi & On'yomi lengkap dengan contoh kata dan kalimat natural", () => {
    const allKanji = SEED_LESSONS.filter((l) => l.category === "kanji");
    expect(allKanji.length).toBe(1025);

    const KUN_RE = /^[\u3040-\u309f.ー-]+$/;
    const ON_RE = /^[\u30a0-\u30ffー-]+$/;

    for (const kanji of allKanji) {
      const guide = getKanjiReadingGuide(kanji.id);
      expect(guide).not.toBeNull();
      if (!guide) continue;

      expect(guide.kunyomi.length + guide.onyomi.length).toBeGreaterThanOrEqual(
        1,
      );

      const seenSentences = new Set<string>();
      for (const item of guide.kunyomi) {
        expect(KUN_RE.test(item.kana)).toBe(true);
        expect(item.romaji.trim().length).toBeGreaterThan(0);
        expect(item.examples.length).toBeGreaterThanOrEqual(1);
        for (const ex of item.examples) {
          expect(ex.word.trim().length).toBeGreaterThan(0);
          expect(/[a-zA-Z()]/.test(ex.reading)).toBe(false);
          expect(ex.meaning.trim().length).toBeGreaterThan(1);
        }
        expect(item.sentence.jp.includes(kanji.symbol)).toBe(true);
        expect(/[a-zA-Z]/.test(item.sentence.reading)).toBe(false);
        expect(item.sentence.meaning.trim().length).toBeGreaterThan(3);
        expect(seenSentences.has(item.sentence.jp)).toBe(false);
        seenSentences.add(item.sentence.jp);
      }

      for (const item of guide.onyomi) {
        expect(ON_RE.test(item.kana)).toBe(true);
        expect(item.romaji.trim().length).toBeGreaterThan(0);
        expect(item.examples.length).toBeGreaterThanOrEqual(1);
        for (const ex of item.examples) {
          expect(ex.word.trim().length).toBeGreaterThan(0);
          expect(/[a-zA-Z()]/.test(ex.reading)).toBe(false);
          expect(ex.meaning.trim().length).toBeGreaterThan(1);
        }
        expect(item.sentence.jp.includes(kanji.symbol)).toBe(true);
        expect(/[a-zA-Z]/.test(item.sentence.reading)).toBe(false);
        expect(item.sentence.meaning.trim().length).toBeGreaterThan(3);
        expect(seenSentences.has(item.sentence.jp)).toBe(false);
        seenSentences.add(item.sentence.jp);
      }
    }
  });

  test("memenuhi jumlah minimal soal per JLPT (25 N5, 5 masing-masing N4-N1) dan validitas opsi", () => {
    const lessonIds = new Set(SEED_LESSONS.map((l) => l.id));
    const questionIds = new Set(SEED_QUESTIONS.map((q) => q.id));
    expect(questionIds.size).toBe(SEED_QUESTIONS.length);

    for (const level of JLPT_LEVELS) {
      const levelQuestions = SEED_QUESTIONS.filter(
        (q) => q.jlptLevel === level,
      );
      const minimum =
        level === "N5" || level === "N4" || level === "N3" || level === "N2"
          ? 60
          : 5;
      expect(levelQuestions.length).toBeGreaterThanOrEqual(minimum);
    }

    const n5Normal = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N5" && q.difficulty === "normal",
    );
    const n5Shortcuts = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N5" && q.difficulty === "shortcut",
    );
    const n5Boss = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N5" && q.difficulty === "boss",
    );
    expect(n5Normal.length).toBeGreaterThanOrEqual(40);
    expect(n5Shortcuts.length).toBeGreaterThanOrEqual(11);
    expect(n5Boss.length).toBeGreaterThanOrEqual(9);

    const n4Normal = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N4" && q.difficulty === "normal",
    );
    const n4Shortcuts = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N4" && q.difficulty === "shortcut",
    );
    const n4Boss = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N4" && q.difficulty === "boss",
    );
    expect(n4Normal.length).toBeGreaterThanOrEqual(40);
    expect(n4Shortcuts.length).toBeGreaterThanOrEqual(10);
    expect(n4Boss.length).toBeGreaterThanOrEqual(9);

    const n3Normal = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N3" && q.difficulty === "normal",
    );
    const n3Shortcuts = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N3" && q.difficulty === "shortcut",
    );
    const n3Boss = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N3" && q.difficulty === "boss",
    );
    expect(n3Normal.length).toBeGreaterThanOrEqual(40);
    expect(n3Shortcuts.length).toBeGreaterThanOrEqual(11);
    expect(n3Boss.length).toBeGreaterThanOrEqual(9);

    const n2Normal = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N2" && q.difficulty === "normal",
    );
    const n2Shortcuts = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N2" && q.difficulty === "shortcut",
    );
    const n2Boss = SEED_QUESTIONS.filter(
      (q) => q.jlptLevel === "N2" && q.difficulty === "boss",
    );
    const n2LinkedKanji = SEED_QUESTIONS.filter(
      (q) =>
        q.jlptLevel === "N2" && q.category === "kanji" && q.lessonId !== null,
    );
    expect(n2Normal.length).toBeGreaterThanOrEqual(40);
    expect(n2Shortcuts.length).toBeGreaterThanOrEqual(11);
    expect(n2Boss.length).toBeGreaterThanOrEqual(9);
    expect(n2LinkedKanji.length).toBeGreaterThanOrEqual(55);

    for (const q of SEED_QUESTIONS) {
      if (q.questionFormat === "sentence_builder") {
        expect(q.difficulty).toBe("boss_rage");
        expect(q.options.length).toBeGreaterThanOrEqual(4);
        expect(q.options.length).toBeLessThanOrEqual(6);
      } else {
        expect(q.options.length).toBe(4);
      }
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
      expect(q.explanation.trim().length).toBeGreaterThan(5);
      if (q.lessonId !== null) {
        expect(lessonIds.has(q.lessonId)).toBe(true);
      }
    }

    const rageQuestions = SEED_QUESTIONS.filter(
      (q) => q.difficulty === "boss_rage",
    );
    expect(rageQuestions.length).toBe(40);
    for (const level of JLPT_LEVELS) {
      const levelRage = rageQuestions.filter((q) => q.jlptLevel === level);
      expect(levelRage.length).toBe(8);
      expect(
        levelRage.filter((q) => (q.questionFormat ?? "mcq") === "mcq").length,
      ).toBe(4);
      expect(
        levelRage.filter((q) => q.questionFormat === "sentence_builder").length,
      ).toBe(4);
    }
  });

  test("menyediakan minimal 3 soal Boss per JLPT dan katalog Shop Fase 4 yang valid", () => {
    for (const level of JLPT_LEVELS) {
      const bossQuestions = SEED_QUESTIONS.filter(
        (q) => q.jlptLevel === level && q.difficulty === "boss",
      );
      expect(bossQuestions.length).toBeGreaterThanOrEqual(3);
    }

    expect(SEED_SHOP_ITEMS.length).toBeGreaterThanOrEqual(11);
    const ids = new Set(SEED_SHOP_ITEMS.map((item) => item.id));
    expect(ids.size).toBe(SEED_SHOP_ITEMS.length);

    expect(SEED_SHOP_ITEMS.some((i) => i.type === "weapon")).toBe(true);
    expect(SEED_SHOP_ITEMS.some((i) => i.type === "armor")).toBe(true);
    expect(
      SEED_SHOP_ITEMS.some((i) => i.effect.consumableEffect === "heal_hp"),
    ).toBe(true);
    expect(
      SEED_SHOP_ITEMS.some((i) => i.effect.consumableEffect === "add_time"),
    ).toBe(true);
    expect(
      SEED_SHOP_ITEMS.some(
        (i) => i.effect.consumableEffect === "reveal_furigana",
      ),
    ).toBe(true);

    for (const item of SEED_SHOP_ITEMS) {
      expect(item.price).toBeGreaterThan(0);
      expect(shopItemEffectSchema.safeParse(item.effect).success).toBe(true);
    }
  });

  test("setiap item Shop dan ikon koin memiliki aset WebP lokal di public/items/", () => {
    const publicDir = path.join(process.cwd(), "public");
    for (const item of SEED_SHOP_ITEMS) {
      const iconPath = getShopItemIcon(item.id);
      expect(iconPath).toBe(`/items/${item.id}.webp`);
      expect(fs.existsSync(path.join(publicDir, iconPath ?? ""))).toBe(true);
    }
    expect(COIN_ICON_ASSET).toBe("/items/coin.webp");
    expect(fs.existsSync(path.join(publicDir, COIN_ICON_ASSET))).toBe(true);
  });

  test("menyediakan >= 23 soal MCQ non-rage untuk N2 & N1 serta katalog Honor Shop kosmetik valid", () => {
    for (const level of ["N2", "N1"] as const) {
      const mpPool = SEED_QUESTIONS.filter(
        (q) =>
          q.jlptLevel === level &&
          (q.questionFormat ?? "mcq") === "mcq" &&
          q.difficulty !== "boss_rage",
      );
      expect(mpPool.length).toBeGreaterThanOrEqual(23);
    }

    expect(SEED_HONOR_SHOP_ITEMS.length).toBeGreaterThanOrEqual(14);
    const ids = new Set(SEED_HONOR_SHOP_ITEMS.map((item) => item.id));
    expect(ids.size).toBe(SEED_HONOR_SHOP_ITEMS.length);

    for (const type of ["title", "frame", "aura", "emote_pack"] as const) {
      expect(SEED_HONOR_SHOP_ITEMS.some((item) => item.type === type)).toBe(
        true,
      );
    }

    for (const item of SEED_HONOR_SHOP_ITEMS) {
      expect(item.priceTokens).toBeGreaterThan(0);
      expect(item.assetMeta.description.trim().length).toBeGreaterThan(5);
      if (item.type === "emote_pack") {
        expect(item.assetMeta.emotes?.length ?? 0).toBeGreaterThanOrEqual(2);
      }
      if (item.type === "aura") {
        expect(item.assetMeta.colorHex).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });

  test("memenuhi target Tahap 6D: 1.000 soal MCQ non-rage (200/level), nol duplikat, distribusi merata, dan anti-spoiler", () => {
    const nonRageMcq = SEED_QUESTIONS.filter(
      (q) =>
        (q.questionFormat ?? "mcq") === "mcq" && q.difficulty !== "boss_rage",
    );
    expect(nonRageMcq.length).toBeGreaterThanOrEqual(1000);
    expect(SEED_QUESTIONS.length).toBeGreaterThanOrEqual(1040);

    const seenPromptKey = new Set<string>();
    const seenSubPromptKey = new Set<string>();

    for (const level of JLPT_LEVELS) {
      const levelQs = nonRageMcq.filter((q) => q.jlptLevel === level);
      expect(levelQs.length).toBeGreaterThanOrEqual(200);

      const kanjiCount = levelQs.filter((q) => q.category === "kanji").length;
      const vocabCount = levelQs.filter((q) => q.category === "vocab").length;
      const grammarCount = levelQs.filter(
        (q) => q.category === "grammar",
      ).length;
      const kanaCount = levelQs.filter(
        (q) => q.category === "hiragana" || q.category === "katakana",
      ).length;

      if (level === "N5") {
        expect(kanaCount).toBeGreaterThanOrEqual(40);
        expect(kanjiCount).toBeGreaterThanOrEqual(55);
        expect(vocabCount).toBeGreaterThanOrEqual(55);
        expect(grammarCount).toBeGreaterThanOrEqual(50);
      } else {
        expect(kanjiCount).toBeGreaterThanOrEqual(65);
        expect(vocabCount).toBeGreaterThanOrEqual(70);
        expect(grammarCount).toBeGreaterThanOrEqual(65);
      }

      const indexCounts = [0, 0, 0, 0];
      for (const q of levelQs) {
        indexCounts[q.correctIndex] = (indexCounts[q.correctIndex] ?? 0) + 1;
        const pKey = `${q.jlptLevel}|${q.prompt.trim().toLowerCase()}|${(q.subPrompt ?? "").trim().toLowerCase()}`;
        expect(seenPromptKey.has(pKey)).toBe(false);
        seenPromptKey.add(pKey);

        if (q.subPrompt && q.subPrompt.trim().length > 0) {
          const sKey = `${q.jlptLevel}|${q.category}|${q.subPrompt.trim().toLowerCase()}`;
          expect(seenSubPromptKey.has(sKey)).toBe(false);
          seenSubPromptKey.add(sKey);
        }

        for (const opt of q.options) {
          expect(opt.trim().length).toBeGreaterThan(0);
        }

        if (/^q-n[1-5]-1\d\d$|^q-n[1-5]-2\d\d$/.test(q.id)) {
          if (/baca|membaca/i.test(q.prompt)) {
            expect(isReadingQuestionPrompt(q.prompt)).toBe(true);
          }
        }
      }

      for (const cnt of indexCounts) {
        expect(cnt).toBeGreaterThanOrEqual(20);
      }
    }
  });
});
