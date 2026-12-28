import { describe, expect, test } from "bun:test";
import { JLPT_LEVELS } from "@/db/schema";
import {
  calculateCheckpointHeal,
  calculateCoinReward,
  calculateExpAndLevelUp,
  calculateMonsterDamage,
  calculatePlayerDamage,
  calculateSrsNextReview,
  getBossForStage,
  getMonsterForEncounter,
  getQuestionTimeLimitSec,
  isBossCheckpointSegment,
} from "./combat";

describe("calculatePlayerDamage", () => {
  test("menghitung damage normal dan batas Critical Hit >= 0.70", () => {
    expect(calculatePlayerDamage(15, 0.69)).toEqual({
      damage: 15,
      isCritical: false,
    });
    expect(calculatePlayerDamage(15, 0.7)).toEqual({
      damage: 23,
      isCritical: true,
    });
    expect(calculatePlayerDamage(15, 1.0)).toEqual({
      damage: 23,
      isCritical: true,
    });
    expect(calculatePlayerDamage(15, 0.8, 5)).toEqual({
      damage: 30,
      isCritical: true,
    });
    expect(calculatePlayerDamage(15, Number.NaN)).toEqual({
      damage: 15,
      isCritical: false,
    });
  });
});

describe("calculateMonsterDamage", () => {
  test("menjaga damage minimum 2 dan diskon shortcut 0.7x", () => {
    expect(calculateMonsterDamage(14, 5)).toBe(9);
    expect(calculateMonsterDamage(4, 10)).toBe(2);
    expect(calculateMonsterDamage(14, 5, { isShortcutFail: true })).toBe(4);
    expect(calculateMonsterDamage(10, 5, { isShortcutFail: true })).toBe(2);
    expect(calculateMonsterDamage(20, 5, { armorBonus: 3 })).toBe(12);
  });
});

describe("calculateExpAndLevelUp", () => {
  test("menaikkan level ganda bila EXP berlebih dan memulihkan HP penuh", () => {
    const res = calculateExpAndLevelUp(
      { level: 1, exp: 40, maxHp: 100, atk: 15, def: 5 },
      22,
      120,
    );
    // Lv1 butuh 50 (sisa 110) -> Lv2 butuh 100 (sisa 10) -> Lv3
    expect(res.level).toBe(3);
    expect(res.exp).toBe(10);
    expect(res.maxHp).toBe(120);
    expect(res.atk).toBe(21);
    expect(res.def).toBe(7);
    expect(res.currentHp).toBe(120);
    expect(res.leveledUp).toBe(true);
    expect(res.levelsGained).toBe(2);
    expect(res.expToNextLevel).toBe(150);
  });

  test("tidak mengubah HP jika belum naik level", () => {
    const res = calculateExpAndLevelUp(
      { level: 1, exp: 10, maxHp: 100, atk: 15, def: 5 },
      65,
      15,
    );
    expect(res.level).toBe(1);
    expect(res.exp).toBe(25);
    expect(res.currentHp).toBe(65);
    expect(res.leveledUp).toBe(false);
  });
});

describe("calculateCheckpointHeal & timers & SRS", () => {
  test("memulihkan 50% maxHp dan tidak melebihi maxHp", () => {
    expect(calculateCheckpointHeal(20, 100)).toBe(70);
    expect(calculateCheckpointHeal(80, 100)).toBe(100);
  });

  test("memberi batas timer sesuai PRD", () => {
    expect(getQuestionTimeLimitSec("N5", "hiragana", "normal")).toBe(10);
    expect(getQuestionTimeLimitSec("N5", "vocab", "shortcut")).toBe(8);
    expect(getQuestionTimeLimitSec("N3", "kanji", "boss")).toBe(12);
    expect(getQuestionTimeLimitSec("N2", "kanji", "normal")).toBe(12);
    expect(getQuestionTimeLimitSec("N1", "kanji", "normal")).toBe(12);
    expect(getQuestionTimeLimitSec("N1", "vocab", "normal")).toBe(10);
  });

  test("menghitung jadwal review SRS ringan sesuai PRD Fase 3", () => {
    const now = 1_000_000;
    const hourMs = 60 * 60 * 1000;
    expect(calculateSrsNextReview(now, 2, false)).toEqual({
      masteryScore: 1,
      nextReviewAt: now + 10 * 60 * 1000,
    });
    expect(calculateSrsNextReview(now, 0, false)).toEqual({
      masteryScore: 0,
      nextReviewAt: now + 10 * 60 * 1000,
    });
    expect(calculateSrsNextReview(now, 0, true)).toEqual({
      masteryScore: 1,
      nextReviewAt: now + 12 * hourMs,
    });
    expect(calculateSrsNextReview(now, 4, true)).toEqual({
      masteryScore: 5,
      nextReviewAt: now + 60 * hourMs,
    });
    expect(calculateSrsNextReview(now, 5, true)).toEqual({
      masteryScore: 5,
      nextReviewAt: now + 60 * hourMs,
    });
  });
});

describe("getMonsterForEncounter", () => {
  const bounds: Record<
    (typeof JLPT_LEVELS)[number],
    [number, number, number, number]
  > = {
    N5: [30, 45, 12, 16],
    N4: [45, 60, 18, 22],
    N3: [60, 80, 24, 30],
    N2: [80, 100, 32, 38],
    N1: [100, 130, 40, 50],
  };

  test("menskalakan HP dan ATK monster dalam batas PRD untuk semua zona N5–N1", () => {
    for (const jlpt of JLPT_LEVELS) {
      const [minHp, maxHp, minAtk, maxAtk] = bounds[jlpt];
      for (const stage of [1, 3, 10]) {
        for (const cp of [0, 1, 2]) {
          for (const idx of [0, 1, 2]) {
            const m = getMonsterForEncounter(jlpt, stage, cp, idx);
            expect(m.maxHp).toBeGreaterThanOrEqual(minHp);
            expect(m.maxHp).toBeLessThanOrEqual(maxHp);
            expect(m.atk).toBeGreaterThanOrEqual(minAtk);
            expect(m.atk).toBeLessThanOrEqual(maxAtk);
            expect(m.isBoss).toBe(false);
          }
        }
      }
    }
  });
});

describe("Fase 4 Boss Battle & coin rewards", () => {
  test("isBossCheckpointSegment aktif tepat di akhir setiap 3 checkpoint", () => {
    expect(isBossCheckpointSegment(0)).toBe(false);
    expect(isBossCheckpointSegment(1)).toBe(false);
    expect(isBossCheckpointSegment(2)).toBe(true);
    expect(isBossCheckpointSegment(3)).toBe(false);
    expect(isBossCheckpointSegment(4)).toBe(false);
    expect(isBossCheckpointSegment(5)).toBe(true);
  });

  test("getBossForStage menghasilkan HP 3x monster biasa untuk semua zona N5–N1", () => {
    for (const jlpt of JLPT_LEVELS) {
      const normalBase = getMonsterForEncounter(jlpt, 1, 2, 2);
      const boss = getBossForStage(jlpt, 1);
      expect(boss.isBoss).toBe(true);
      expect(boss.maxHp).toBe(normalBase.maxHp * 3);
      expect(boss.atk).toBeGreaterThan(normalBase.atk);
    }
  });

  test("calculateCoinReward memberi +10 normal, +25 shortcut, +100 boss", () => {
    expect(calculateCoinReward("normal", false, false)).toBe(0);
    expect(calculateCoinReward("normal", true, false)).toBe(0);
    expect(calculateCoinReward("normal", true, true)).toBe(10);
    expect(calculateCoinReward("shortcut", true, false)).toBe(25);
    expect(calculateCoinReward("boss", true, false)).toBe(0);
    expect(calculateCoinReward("boss", true, true)).toBe(100);
  });
});
