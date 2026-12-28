import { describe, expect, test } from "bun:test";
import { evaluatePronunciation } from "./pronunciation";

describe("evaluatePronunciation", () => {
  test("mencocokkan Hiragana dan Katakana persis serta homofon Kanji", () => {
    const resExact = evaluatePronunciation(["あ"], {
      symbol: "あ",
      reading: "a",
      category: "hiragana",
    });
    expect(resExact.verdict).toBe("perfect");

    const resHomo = evaluatePronunciation(["四"], {
      symbol: "し",
      reading: "shi",
      category: "hiragana",
    });
    expect(resHomo.verdict).toBe("perfect");

    const resKata = evaluatePronunciation(["キ"], {
      symbol: "キ",
      reading: "ki",
      category: "katakana",
    });
    expect(resKata.verdict).toBe("perfect");

    const resKanjiHomo = evaluatePronunciation(["木"], {
      symbol: "キ",
      reading: "ki",
      category: "katakana",
    });
    expect(resKanjiHomo.verdict).toBe("perfect");
  });

  test("mencocokkan bacaan Kanji dengan kunyomi/onyomi dan okurigana", () => {
    const resYama = evaluatePronunciation(["やま"], {
      symbol: "山",
      reading: "yama / san",
      category: "kanji",
    });
    expect(resYama.verdict).toBe("perfect");

    const resSan = evaluatePronunciation(["さん"], {
      symbol: "山",
      reading: "yama / san",
      category: "kanji",
    });
    expect(resSan.verdict).toBe("perfect");

    const resOkuri = evaluatePronunciation(["おおきい"], {
      symbol: "大",
      reading: "oo(kii) / dai / tai",
      category: "kanji",
    });
    expect(resOkuri.verdict).toBe("perfect");

    const resSymbol = evaluatePronunciation(["日"], {
      symbol: "日",
      reading: "hi / nichi / jitsu",
      category: "kanji",
    });
    expect(resSymbol.verdict).toBe("perfect");
  });

  test("memberikan status close untuk bunyi memanjang dan retry bila tidak cocok", () => {
    const resClose = evaluatePronunciation(["あー"], {
      symbol: "あ",
      reading: "a",
      category: "hiragana",
    });
    expect(resClose.verdict).toBe("close");

    const resRetry = evaluatePronunciation(["ねこ"], {
      symbol: "あ",
      reading: "a",
      category: "hiragana",
    });
    expect(resRetry.verdict).toBe("retry");
  });

  test("memilih alternatif terbaik di maxAlternatives", () => {
    const res = evaluatePronunciation(["誤り", "か"], {
      symbol: "か",
      reading: "ka",
      category: "hiragana",
    });
    expect(res.verdict).toBe("perfect");
    expect(res.matchedText).toBe("か");
  });
});
