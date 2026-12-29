import { describe, expect, test } from "bun:test";
import { SEED_LESSONS } from "@/db/seed-data";
import {
  buildLessonSpeechText,
  getLessonAudioPath,
  isReadingQuestionPrompt,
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
});
