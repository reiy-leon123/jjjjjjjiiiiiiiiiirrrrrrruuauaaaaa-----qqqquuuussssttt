import { describe, expect, test } from "bun:test";
import { createChallengeToken, verifyChallengeToken } from "./challenge-token";

const TEST_SECRET = "unit-test-secret-0123456789abcdef";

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
});
