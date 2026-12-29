import { describe, expect, test } from "bun:test";
import {
  applyBossDisconnectDiscount,
  assignCoopMvpAwards,
  calcCoopBossHp,
  calcCoopPlayerStats,
  resolveCoopRound,
} from "./combat";

describe("mp-server Co-op combat engine", () => {
  test("menghitung soft scaling HP/ATK dan HP Boss dinamis", () => {
    expect(calcCoopPlayerStats(1, 0)).toEqual({ maxHp: 102, atk: 20 });
    expect(calcCoopPlayerStats(30, 10)).toEqual({ maxHp: 140, atk: 35 });
    expect(calcCoopBossHp(2, "N5")).toBe(360);
    expect(calcCoopBossHp(4, "N1")).toBe(1008);
    expect(applyBossDisconnectDiscount(400, 500)).toBe(300);
  });

  test("All-Out Slash +35% dan Enrage Shield < 50% aktif", () => {
    const res = resolveCoopRound({
      players: [
        {
          characterId: "p1",
          hp: 100,
          maxHp: 100,
          atk: 20,
          cheerStreak: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 4000,
        },
        {
          characterId: "p2",
          hp: 100,
          maxHp: 100,
          atk: 20,
          cheerStreak: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 5000,
        },
      ],
      correctIndex: 1,
      timeLimitMs: 10_000,
      bossHp: 120,
      bossMaxHp: 200,
      bossEnraged: false,
      bossShieldRoundsLeft: 0,
    });

    expect(res.allOutSlash).toBe(true);
    expect(res.totalDamageDealt).toBe(54); // 2 * round(20 * 1.35)
    expect(res.enrageTriggered).toBe(true);
    expect(res.bossShieldRoundsAfter).toBe(2);
  });

  test("2 Critical Hit memecahkan Enrage Shield seketika", () => {
    const res = resolveCoopRound({
      players: [
        {
          characterId: "p1",
          hp: 100,
          maxHp: 100,
          atk: 20,
          cheerStreak: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 2,
          answerMs: 2000,
        },
        {
          characterId: "p2",
          hp: 100,
          maxHp: 100,
          atk: 20,
          cheerStreak: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 2,
          answerMs: 2500,
        },
      ],
      correctIndex: 2,
      timeLimitMs: 10_000,
      bossHp: 180,
      bossMaxHp: 400,
      bossEnraged: true,
      bossShieldRoundsLeft: 2,
    });

    expect(res.shieldBroken).toBe(true);
    expect(res.bossShieldRoundsAfter).toBe(0);
  });

  test("Cheer & Revive memberi buff +15% dan membangkitkan dengan 40 HP pada 2x benar", () => {
    const res = resolveCoopRound({
      players: [
        {
          characterId: "alive",
          hp: 80,
          maxHp: 100,
          atk: 20,
          cheerStreak: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 5000,
        },
        {
          characterId: "dead",
          hp: 0,
          maxHp: 100,
          atk: 20,
          cheerStreak: 1,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 5000,
        },
      ],
      correctIndex: 0,
      timeLimitMs: 10_000,
      bossHp: 300,
      bossMaxHp: 360,
      bossEnraged: false,
      bossShieldRoundsLeft: 0,
    });

    const deadAfter = res.updatedPlayers.find((p) => p.characterId === "dead");
    const deadOutcome = res.outcomes.find((p) => p.characterId === "dead");
    expect(deadAfter?.hp).toBe(40);
    expect(deadOutcome?.revived).toBe(true);
    expect(deadOutcome?.cheerBuffContributed).toBe(true);
  });

  test("anti-bot mencabut Critical pada 3 jawaban benar < 300ms beruntun", () => {
    const res = resolveCoopRound({
      players: [
        {
          characterId: "bot",
          hp: 100,
          maxHp: 100,
          atk: 20,
          cheerStreak: 0,
          fastCorrectStreak: 2,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 150,
        },
      ],
      correctIndex: 0,
      timeLimitMs: 10_000,
      bossHp: 200,
      bossMaxHp: 300,
      bossEnraged: false,
      bossShieldRoundsLeft: 0,
    });

    expect(res.updatedPlayers[0]?.suspiciousSpeedFlag).toBe(true);
    expect(res.outcomes[0]?.isCritical).toBe(false);
  });

  test("MVP memberikan maksimal 1 bonus per pemain", () => {
    const awards = assignCoopMvpAwards([
      {
        characterId: "a",
        totalDamage: 200,
        correctCount: 5,
        wrongCount: 0,
        avgCorrectMs: 1200,
        revivesGiven: 1,
      },
      {
        characterId: "b",
        totalDamage: 120,
        correctCount: 4,
        wrongCount: 1,
        avgCorrectMs: 2500,
        revivesGiven: 0,
      },
    ]);

    expect(awards.size).toBe(2);
    expect(awards.get("a")).toBe("Top Damage");
    expect(awards.get("b")).toBe("Tangan Kilat");
  });
});
