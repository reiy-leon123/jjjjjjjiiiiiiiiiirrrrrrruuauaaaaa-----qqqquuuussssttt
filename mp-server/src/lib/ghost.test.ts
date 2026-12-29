import { describe, expect, test } from "bun:test";
import type { GhostOpponentProfile } from "../types";
import { simulateGhostRoundAnswer } from "./ghost";

const SAMPLE_GHOST: GhostOpponentProfile = {
  characterId: "shadow-npc-minarai-1",
  name: "Kage Minarai",
  gender: "male",
  jlptLevel: "N5",
  mmr: 120,
  isSynthetic: true,
  cosmetics: {
    titleId: null,
    titleLabel: null,
    titleBadgeClass: null,
    frameId: null,
    frameMeta: null,
    auraId: null,
    auraColorHex: null,
    unlockedEmotePacks: [],
  },
  roundTimings: [
    { correct: true, answerMs: 3200 },
    { correct: false, answerMs: 4800 },
    { correct: true, answerMs: 100 }, // ekstrem rendah -> wajib di-clamp >= 900ms
    { correct: false, answerMs: 15000 }, // ekstrem tinggi -> wajib di-clamp <= timeLimitMs - 250
  ],
};

describe("mp-server ghost simulator", () => {
  test("mengembalikan correctIndex bila timing benar dan menjepit answerMs", () => {
    const res = simulateGhostRoundAnswer({
      ghost: SAMPLE_GHOST,
      roundIndex: 0,
      correctIndex: 2,
      timeLimitMs: 10_000,
      rng: () => 0.5,
    });
    expect(res.selectedIndex).toBe(2);
    expect(res.answerMs).toBe(3200);

    const tooFast = simulateGhostRoundAnswer({
      ghost: SAMPLE_GHOST,
      roundIndex: 2,
      correctIndex: 1,
      timeLimitMs: 10_000,
      rng: () => 0,
    });
    expect(tooFast.answerMs).toBeGreaterThanOrEqual(900);

    const tooSlow = simulateGhostRoundAnswer({
      ghost: SAMPLE_GHOST,
      roundIndex: 3,
      correctIndex: 1,
      timeLimitMs: 10_000,
      rng: () => 1,
    });
    expect(tooSlow.answerMs).toBeLessThanOrEqual(9750);
    expect(tooSlow.selectedIndex).not.toBe(1);
  });

  test("tidak pernah memilih correctIndex saat timing salah", () => {
    for (const correctIndex of [0, 1, 2, 3] as const) {
      const res = simulateGhostRoundAnswer({
        ghost: SAMPLE_GHOST,
        roundIndex: 1,
        correctIndex,
        timeLimitMs: 10_000,
        rng: () => 0.25,
      });
      expect(res.selectedIndex).not.toBe(correctIndex);
    }
  });
});
