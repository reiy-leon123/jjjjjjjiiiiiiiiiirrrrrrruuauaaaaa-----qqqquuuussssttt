import { describe, expect, test } from "bun:test";
import {
  createChallengeToken,
  resolveChallengeSecret,
  sealAnswerData,
  unsealAnswerData,
  verifyChallengeToken,
} from "./challenge-token";

const TEST_SECRET = "unit-test-secret-0123456789abcdef";

describe("sealAnswerData & unsealAnswerData", () => {
  test("mengenkripsi dan membuka payload jawaban mcq dan sentence_builder secara utuh", () => {
    const mcqSealed = sealAnswerData(
      {
        format: "mcq",
        answerIndex: 2,
        answerText: "hi / nichi",
        explanation: "Kanji 日 dibaca hi / nichi.",
        sourceType: "lesson",
        sourceId: "lesson-kanji-hi",
        cardKey: "l:lesson-kanji-hi:jp_to_romaji",
        direction: "jp_to_romaji",
        lessonId: "lesson-kanji-hi",
        furiganaHint: "Arti: Matahari",
      },
      TEST_SECRET,
    );
    expect(mcqSealed).not.toContain("hi / nichi");
    const mcqUnsealed = unsealAnswerData(mcqSealed, TEST_SECRET);
    expect(mcqUnsealed?.answerIndex).toBe(2);
    expect(mcqUnsealed?.answerText).toBe("hi / nichi");
    expect(unsealAnswerData(mcqSealed, "wrong-secret")).toBeNull();
    const tamperedBuf = Buffer.from(mcqSealed, "base64url");
    tamperedBuf[tamperedBuf.length - 1] =
      (tamperedBuf[tamperedBuf.length - 1] ?? 0) ^ 0xff;
    expect(
      unsealAnswerData(tamperedBuf.toString("base64url"), TEST_SECRET),
    ).toBeNull();

    const sbSealed = sealAnswerData(
      {
        format: "sentence_builder",
        expectedTokens: ["わたしは", "毎日", "日本語を", "勉強します。"],
        answerText: "わたしは 毎日 日本語を 勉強します。",
        explanation: "Urutan SOV bahasa Jepang.",
        sourceType: "question",
        sourceId: "q-n5-rage-05",
        cardKey: "q:q-n5-rage-05",
        direction: "mixed",
        lessonId: null,
      },
      TEST_SECRET,
    );
    const sbUnsealed = unsealAnswerData(sbSealed, TEST_SECRET);
    expect(sbUnsealed?.format).toBe("sentence_builder");
    expect(sbUnsealed?.expectedTokens).toEqual([
      "わたしは",
      "毎日",
      "日本語を",
      "勉強します。",
    ]);
  });
});

describe("challenge-token", () => {
  test("membuat dan memverifikasi token yang valid", () => {
    const issuedAt = 1_700_000_000_000;
    const token = createChallengeToken(
      {
        characterId: "char-1",
        questionId: "q-n5-001",
        jlptLevel: "N5",
        difficulty: "normal",
        issuedAt,
        timeLimitMs: 10_000,
      },
      TEST_SECRET,
    );

    const verified = verifyChallengeToken(
      token,
      { characterId: "char-1", questionId: "q-n5-001" },
      issuedAt + 2_500,
      TEST_SECRET,
    );

    expect(verified.valid).toBe(true);
    if (verified.valid) {
      expect(verified.elapsedMs).toBe(2_500);
      expect(verified.payload.questionId).toBe("q-n5-001");
    }
  });

  test("menolak token yang dimodifikasi, beda karakter/soal, atau kedaluwarsa", () => {
    const issuedAt = 1_700_000_000_000;
    const token = createChallengeToken(
      {
        characterId: "char-1",
        questionId: "q-n5-001",
        jlptLevel: "N5",
        difficulty: "normal",
        issuedAt,
        timeLimitMs: 10_000,
      },
      TEST_SECRET,
    );

    const tampered = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
    expect(
      verifyChallengeToken(
        tampered,
        { characterId: "char-1", questionId: "q-n5-001" },
        issuedAt + 1_000,
        TEST_SECRET,
      ).valid,
    ).toBe(false);

    expect(
      verifyChallengeToken(
        token,
        { characterId: "char-2", questionId: "q-n5-001" },
        issuedAt + 1_000,
        TEST_SECRET,
      ).valid,
    ).toBe(false);

    expect(
      verifyChallengeToken(
        token,
        { characterId: "char-1", questionId: "q-n5-002" },
        issuedAt + 1_000,
        TEST_SECRET,
      ).valid,
    ).toBe(false);

    expect(
      verifyChallengeToken(
        token,
        { characterId: "char-1", questionId: "q-n5-001" },
        issuedAt + 60_000,
        TEST_SECRET,
      ).valid,
    ).toBe(false);
  });

  test("fail-closed di produksi bila BETTER_AUTH_SECRET kosong atau terlalu pendek", () => {
    expect(() =>
      resolveChallengeSecret(undefined, { NODE_ENV: "production" }),
    ).toThrow();
    expect(() =>
      resolveChallengeSecret(undefined, {
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "short-secret",
      }),
    ).toThrow();
    expect(
      resolveChallengeSecret(undefined, {
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
      }),
    ).toBe("0123456789abcdef0123456789abcdef");
  });
});
