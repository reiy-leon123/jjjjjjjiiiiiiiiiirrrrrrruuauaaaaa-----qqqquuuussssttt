import { describe, expect, test } from "bun:test";
import { KANJI_READING_GUIDES_BY_ID } from "@/db/lessons/kanji-readings";
import { SEED_LESSONS } from "@/db/seed-data";
import {
  buildLessonSpeechText,
  DEFAULT_JAPANESE_VOICE_PACK,
  getLessonAudioPath,
  getReadingAudioFilename,
  getReadingAudioPath,
  hashReadingAudioKey,
  isJapaneseVoicePack,
  isReadingQuestionPrompt,
  JAPANESE_VOICE_PACKS,
  resolveVoicePackAudioUrl,
  romajiToHiragana,
} from "./dojo-audio";

describe("dojo-audio", () => {
  test("mengonversi romaji dan okurigana ke Hiragana murni", () => {
    expect(romajiToHiragana("oo(kii)")).toBe("おおきい");
    expect(romajiToHiragana("mit(tsu)")).toBe("みっつ");
    expect(romajiToHiragana("a(geru)")).toBe("あげる");
    expect(romajiToHiragana("he(ru)")).toBe("へる");
    expect(romajiToHiragana("tsuki")).toBe("つき");
    expect(romajiToHiragana("shuu")).toBe("しゅう");
    expect(romajiToHiragana("kyuu")).toBe("きゅう");
    expect(romajiToHiragana("sen")).toBe("せん");
    expect(romajiToHiragana("n")).toBe("ん");
  });

  test("seluruh 1117 SEED_LESSONS menghasilkan speechText aksara Jepang murni dan 1071 file audio unik", () => {
    const audioPaths = new Set<string>();

    expect(SEED_LESSONS.length).toBe(1117);
    for (const lesson of SEED_LESSONS) {
      const speechText = buildLessonSpeechText(lesson);
      expect(speechText.length).toBeGreaterThanOrEqual(1);
      expect(/[a-zA-Z]/.test(speechText)).toBe(false);

      const audioPath = getLessonAudioPath(lesson.id);
      expect(audioPath.startsWith("/assets/audio/ja/")).toBe(true);
      expect(audioPath.endsWith(".mp3")).toBe(true);
      audioPaths.add(audioPath);
    }

    expect(audioPaths.size).toBe(1071);
  });

  test("getLessonAudioPath berbagi file untuk pasangan Hiragana & Katakana yang sama", () => {
    expect(getLessonAudioPath("lesson-hira-a")).toBe(
      "/assets/audio/ja/kana-a.mp3",
    );
    expect(getLessonAudioPath("lesson-kata-a")).toBe(
      "/assets/audio/ja/kana-a.mp3",
    );
    expect(getLessonAudioPath("lesson-kanji-hi")).toBe(
      "/assets/audio/ja/lesson-kanji-hi.mp3",
    );
  });

  test("resolveVoicePackAudioUrl memetakan URL lokal maupun R2 ke 3 paket suara secara konsisten", () => {
    expect(DEFAULT_JAPANESE_VOICE_PACK).toBe("female");
    expect(JAPANESE_VOICE_PACKS.map((p) => p.id)).toEqual([
      "female",
      "male",
      "chibi",
    ]);
    expect(isJapaneseVoicePack("female")).toBe(true);
    expect(isJapaneseVoicePack("male")).toBe(true);
    expect(isJapaneseVoicePack("chibi")).toBe(true);
    expect(isJapaneseVoicePack("robot")).toBe(false);

    expect(
      resolveVoicePackAudioUrl("/assets/audio/ja/kana-a.mp3", "female"),
    ).toBe("/assets/audio/ja/female/kana-a.mp3");
    expect(
      resolveVoicePackAudioUrl("/assets/audio/ja/kana-a.mp3", "male"),
    ).toBe("/assets/audio/ja/male/kana-a.mp3");
    expect(
      resolveVoicePackAudioUrl(
        "https://assets.aruji-quest.web.id/assets/audio/ja/lesson-kanji-hi.mp3",
        "chibi",
      ),
    ).toBe(
      "https://assets.aruji-quest.web.id/assets/audio/ja/chibi/lesson-kanji-hi.mp3",
    );
    expect(
      resolveVoicePackAudioUrl("/assets/audio/ja/chibi/kana-a.mp3", "female"),
    ).toBe("/assets/audio/ja/female/kana-a.mp3");
    expect(
      resolveVoicePackAudioUrl("/assets/audio/sfx-attack1.mp3", "male"),
    ).toBe("/assets/audio/sfx-attack1.mp3");
  });

  test("isReadingQuestionPrompt mendeteksi soal baca tanpa memblokir soal arti/tata bahasa", () => {
    expect(
      isReadingQuestionPrompt("Bagaimana cara membaca huruf Hiragana ini?"),
    ).toBe(true);
    expect(
      isReadingQuestionPrompt("JALAN PINTAS: Bacalah kata Hiragana ini!"),
    ).toBe(true);
    expect(
      isReadingQuestionPrompt("Bagaimana cara baca Kun'yomi dari Kanji ini?"),
    ).toBe(true);
    expect(isReadingQuestionPrompt("Apa arti dari Kanji N5 ini?")).toBe(false);
    expect(
      isReadingQuestionPrompt(
        "Pilih tata bahasa N3 yang bermakna 'berkat (pengaruh positif)':",
      ),
    ).toBe(false);
  });

  test("hashReadingAudioKey dan getReadingAudioPath deterministik serta 0 kolisi di seluruh KANJI_READING_GUIDES_BY_ID", () => {
    expect(getReadingAudioFilename("   ")).toBeNull();
    expect(getReadingAudioPath("")).toBeNull();

    const hashA = hashReadingAudioKey("つき");
    const hashB = hashReadingAudioKey(" つき ");
    expect(hashA).toBe(hashB);
    expect(/^[0-9a-f]{16}$/.test(hashA)).toBe(true);

    const localPath = getReadingAudioPath("つき");
    expect(localPath).toBe(`/assets/audio/ja/rg/rg-${hashA}.mp3`);
    expect(resolveVoicePackAudioUrl(localPath ?? "", "male")).toBe(
      `/assets/audio/ja/male/rg/rg-${hashA}.mp3`,
    );

    const r2Path = getReadingAudioPath(
      "今夜は雲がなくて、きれいな月がよく見えます。",
      "https://assets.aruji-quest.web.id",
    );
    expect(r2Path).toMatch(
      /^https:\/\/assets\.aruji-quest\.web\.id\/assets\/audio\/ja\/rg\/rg-[0-9a-f]{16}\.mp3$/,
    );
    expect(resolveVoicePackAudioUrl(r2Path ?? "", "chibi")).toMatch(
      /^https:\/\/assets\.aruji-quest\.web\.id\/assets\/audio\/ja\/chibi\/rg\/rg-[0-9a-f]{16}\.mp3$/,
    );

    const seenByHash = new Map<string, string>();
    let collisions = 0;
    for (const guide of Object.values(KANJI_READING_GUIDES_BY_ID)) {
      for (const item of [...guide.kunyomi, ...guide.onyomi]) {
        for (const ex of item.examples) {
          const text = ex.reading.trim();
          const h = hashReadingAudioKey(text);
          const prev = seenByHash.get(h);
          if (prev && prev !== text) collisions += 1;
          seenByHash.set(h, text);
        }
        const sentenceText = item.sentence.jp.trim();
        const sh = hashReadingAudioKey(sentenceText);
        const prevSent = seenByHash.get(sh);
        if (prevSent && prevSent !== sentenceText) collisions += 1;
        seenByHash.set(sh, sentenceText);
      }
    }
    expect(collisions).toBe(0);
    expect(seenByHash.size).toBe(4613);
  });
});
