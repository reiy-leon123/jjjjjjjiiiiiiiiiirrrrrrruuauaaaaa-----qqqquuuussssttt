import { describe, expect, test } from "bun:test";
import {
  applyBossDisconnectDiscount,
  assignCoopMvpAwards,
  calcCoopBossHp,
  calcCoopMiniBossHp,
  calcCoopPlayerStats,
  getCoopDifficultyProfile,
  getCoopMaxRounds,
  getCoopMiniBossInfo,
  getCoopTimeLimitMs,
  getVersusSpeedTier,
  getVersusTimeLimitMs,
  resolveCoopRound,
  resolveVersusRound,
  sanitizeCustomLessonIds,
  VERSUS_SPEED_TIERS,
} from "./combat";

describe("mp-server Co-op combat engine", () => {
  test("menghitung soft scaling HP/ATK dan HP Boss dinamis", () => {
    expect(calcCoopPlayerStats(1, 0)).toEqual({ maxHp: 102, atk: 20 });
    expect(calcCoopPlayerStats(30, 10)).toEqual({ maxHp: 140, atk: 35 });
    expect(calcCoopBossHp(2, "N5")).toBe(360);
    expect(calcCoopBossHp(4, "N1")).toBe(1008);
    expect(calcCoopBossHp(2, "N5", "hard")).toBe(Math.round(360 * 1.45));
    expect(calcCoopBossHp(2, "N5", "extreme")).toBe(720);
    expect(calcCoopMiniBossHp(2, "N5", "hard")).toBe(Math.round(360 * 0.45));
    expect(getCoopDifficultyProfile("normal").totalWaves).toBe(1);
    expect(getCoopDifficultyProfile("hard").totalWaves).toBe(2);
    expect(getCoopDifficultyProfile("extreme").totalWaves).toBe(2);
    expect(getCoopMaxRounds("normal")).toBe(12);
    expect(getCoopMaxRounds("hard")).toBe(16);
    expect(getCoopMaxRounds("extreme")).toBe(20);
    expect(getCoopTimeLimitMs("N5", "normal")).toBe(10_000);
    expect(getCoopTimeLimitMs("N5", "hard")).toBe(9_000);
    expect(getCoopTimeLimitMs("N5", "extreme")).toBe(8_000);
    expect(getCoopMiniBossInfo("N4").spritePath).toContain("miniboss-01");
    expect(applyBossDisconnectDiscount(400, 500)).toBe(300);
  });

  test("Mini-Boss Wave 1 tidak memicu Enrage Shield dan Friendly Versus menghormati difficulty timer", () => {
    const miniRes = resolveCoopRound({
      players: [
        {
          characterId: "p1",
          hp: 100,
          maxHp: 100,
          atk: 25,
          cheerStreak: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 4000,
        },
      ],
      correctIndex: 0,
      timeLimitMs: 9_000,
      bossHp: 90,
      bossMaxHp: 160,
      bossEnraged: false,
      bossShieldRoundsLeft: 0,
      canEnrage: false,
    });
    expect(miniRes.enrageTriggered).toBe(false);
    expect(miniRes.bossEnragedAfter).toBe(false);

    expect(
      getVersusTimeLimitMs("N5", "versus_friendly", {
        jlptLevel: "N5",
        totalRounds: 10,
        timeLimitSec: 10,
        modifier: "normal",
        difficulty: "hard",
      }),
    ).toBe(9_000);
    expect(
      getVersusTimeLimitMs("N5", "versus_friendly", {
        jlptLevel: "N5",
        totalRounds: 10,
        timeLimitSec: 10,
        modifier: "normal",
        difficulty: "extreme",
      }),
    ).toBe(8_000);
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

describe("mp-server Versus 1v1 combat engine", () => {
  test("clean hit memberi 20 normal / 30 critical + 5 overdrive saat streak >= 3", () => {
    const res = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 100,
          correctStreak: 2,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 2000,
        },
        {
          characterId: "b",
          hp: 100,
          correctStreak: 1,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 4000,
        },
      ],
      correctIndex: 1,
      timeLimitMs: 10_000,
      roundNumber: 3,
      isSuddenDeath: false,
    });

    expect(res.clashType).toBe("clean_hit");
    expect(res.outcomes[0]?.damageDealt).toBe(35); // 30 crit + 5 overdrive
    expect(res.updatedPlayers[1]?.hp).toBe(65);
    expect(res.updatedPlayers[0]?.overdrive).toBe(true);
    expect(res.updatedPlayers[1]?.correctStreak).toBe(0);
  });

  test("speed clash: pemenang menyerang penuh sesuai tier, lebih lambat Parry 50% tier", () => {
    const res = resolveVersusRound({
      players: [
        {
          characterId: "fast",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 2,
          answerMs: 2500,
        },
        {
          characterId: "slow",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 2,
          answerMs: 5500,
        },
      ],
      correctIndex: 2,
      timeLimitMs: 10_000,
      roundNumber: 1,
      isSuddenDeath: false,
    });

    expect(res.clashType).toBe("speed_clash");
    expect(res.outcomes[0]?.role).toBe("attacker");
    expect(res.outcomes[0]?.speedTier).toBe("kilat");
    expect(res.outcomes[0]?.damageDealt).toBe(30);
    expect(res.outcomes[1]?.role).toBe("parry");
    expect(res.outcomes[1]?.speedTier).toBe("normal");
    expect(res.outcomes[1]?.damageDealt).toBe(9);
    expect(res.updatedPlayers[0]?.hp).toBe(91);
    expect(res.updatedPlayers[1]?.hp).toBe(70);
  });

  test("getVersusSpeedTier memetakan 4 zona batas dan membatasi flag anti-bot ke normal", () => {
    expect(getVersusSpeedTier(1.0)).toEqual(VERSUS_SPEED_TIERS.kilat);
    expect(getVersusSpeedTier(0.75)).toEqual(VERSUS_SPEED_TIERS.kilat);
    expect(getVersusSpeedTier(0.749)).toEqual(VERSUS_SPEED_TIERS.cepat);
    expect(getVersusSpeedTier(0.5)).toEqual(VERSUS_SPEED_TIERS.cepat);
    expect(getVersusSpeedTier(0.499)).toEqual(VERSUS_SPEED_TIERS.normal);
    expect(getVersusSpeedTier(0.25)).toEqual(VERSUS_SPEED_TIERS.normal);
    expect(getVersusSpeedTier(0.249)).toEqual(VERSUS_SPEED_TIERS.lambat);
    expect(getVersusSpeedTier(0)).toEqual(VERSUS_SPEED_TIERS.lambat);
    expect(getVersusSpeedTier(0.95, true)).toEqual(VERSUS_SPEED_TIERS.normal);
    expect(getVersusSpeedTier(0.95, true).isCritical).toBe(false);
  });

  test("kombinasi speed clash tier + Overdrive dan simultaneous clash sesuai tier", () => {
    const clashOd = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 100,
          correctStreak: 2,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 4000, // 60% -> cepat (24) + 5 OD = 29
        },
        {
          characterId: "b",
          hp: 100,
          correctStreak: 2,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 8500, // 15% -> lambat parry (6) + 5 OD = 11
        },
      ],
      correctIndex: 0,
      timeLimitMs: 10_000,
      roundNumber: 3,
      isSuddenDeath: false,
    });
    expect(clashOd.outcomes[0]?.speedTier).toBe("cepat");
    expect(clashOd.outcomes[0]?.damageDealt).toBe(29);
    expect(clashOd.outcomes[1]?.speedTier).toBe("lambat");
    expect(clashOd.outcomes[1]?.damageDealt).toBe(11);

    const kilatVsKilat = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 1000,
        },
        {
          characterId: "b",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 2000,
        },
      ],
      correctIndex: 0,
      timeLimitMs: 10_000,
      roundNumber: 1,
      isSuddenDeath: false,
    });
    expect(kilatVsKilat.outcomes[0]?.damageDealt).toBe(30);
    expect(kilatVsKilat.outcomes[1]?.damageDealt).toBe(15);

    const simCepat = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 4000,
        },
        {
          characterId: "b",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 4000,
        },
      ],
      correctIndex: 1,
      timeLimitMs: 10_000,
      roundNumber: 1,
      isSuddenDeath: false,
    });
    expect(simCepat.clashType).toBe("simultaneous_clash");
    expect(simCepat.outcomes[0]?.damageDealt).toBe(18);
    expect(simCepat.outcomes[1]?.damageDealt).toBe(18);

    const simLambat = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 9000,
        },
        {
          characterId: "b",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 9000,
        },
      ],
      correctIndex: 1,
      timeLimitMs: 10_000,
      roundNumber: 1,
      isSuddenDeath: false,
    });
    expect(simLambat.outcomes[0]?.damageDealt).toBe(9);
    expect(simLambat.outcomes[1]?.damageDealt).toBe(9);
  });

  test("4 tier kecepatan berskala proporsional pada timer Blitz 5 detik", () => {
    const cases: Array<{ ms: number; tier: string; dmg: number }> = [
      { ms: 1000, tier: "kilat", dmg: 30 },
      { ms: 2000, tier: "cepat", dmg: 24 },
      { ms: 3000, tier: "normal", dmg: 18 },
      { ms: 4000, tier: "lambat", dmg: 12 },
    ];
    for (const c of cases) {
      const res = resolveVersusRound({
        players: [
          {
            characterId: "a",
            hp: 100,
            correctStreak: 0,
            consecutiveTimeouts: 0,
            fastCorrectStreak: 0,
            suspiciousSpeedFlag: false,
            answerIndex: 0,
            answerMs: c.ms,
          },
          {
            characterId: "b",
            hp: 100,
            correctStreak: 0,
            consecutiveTimeouts: 0,
            fastCorrectStreak: 0,
            suspiciousSpeedFlag: false,
            answerIndex: 1,
            answerMs: 4500,
          },
        ],
        correctIndex: 0,
        timeLimitMs: 5_000,
        roundNumber: 1,
        isSuddenDeath: false,
      });
      expect(res.outcomes[0]?.speedTier).toBe(c.tier);
      expect(res.outcomes[0]?.damageDealt).toBe(c.dmg);
    }
  });

  test("double miss ronde 8+ memicu Sudden Pressure -10 HP untuk kedua pemain", () => {
    const r7 = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 50,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: null,
          answerMs: null,
        },
        {
          characterId: "b",
          hp: 50,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 4000,
        },
      ],
      correctIndex: 3,
      timeLimitMs: 10_000,
      roundNumber: 7,
      isSuddenDeath: false,
    });
    expect(r7.suddenPressureApplied).toBe(false);
    expect(r7.updatedPlayers[0]?.hp).toBe(50);

    const r8 = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 50,
          correctStreak: 0,
          consecutiveTimeouts: 1,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: null,
          answerMs: null,
        },
        {
          characterId: "b",
          hp: 50,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 4000,
        },
      ],
      correctIndex: 3,
      timeLimitMs: 10_000,
      roundNumber: 8,
      isSuddenDeath: false,
    });
    expect(r8.suddenPressureApplied).toBe(true);
    expect(r8.updatedPlayers[0]?.hp).toBe(40);
    expect(r8.updatedPlayers[1]?.hp).toBe(40);
    expect(r8.updatedPlayers[0]?.consecutiveTimeouts).toBe(2);
  });

  test("Sudden Death dimenangkan pemain yang lebih cepat atau Draw bila seri", () => {
    const winRes = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 40,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 3100,
        },
        {
          characterId: "b",
          hp: 40,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 3900,
        },
      ],
      correctIndex: 1,
      timeLimitMs: 10_000,
      roundNumber: 11,
      isSuddenDeath: true,
    });
    expect(winRes.clashType).toBe("sudden_death");
    expect(winRes.suddenDeathWinnerId).toBe("a");

    const drawRes = resolveVersusRound({
      players: [
        {
          characterId: "a",
          hp: 40,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 3000,
        },
        {
          characterId: "b",
          hp: 40,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 4000,
        },
      ],
      correctIndex: 1,
      timeLimitMs: 10_000,
      roundNumber: 11,
      isSuddenDeath: true,
    });
    expect(drawRes.suddenDeathWinnerId).toBeNull();
  });

  test("anti-bot Versus mencabut Critical pada 3 jawaban benar < 300ms beruntun", () => {
    const res = resolveVersusRound({
      players: [
        {
          characterId: "bot",
          hp: 100,
          correctStreak: 2,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 2,
          suspiciousSpeedFlag: false,
          answerIndex: 0,
          answerMs: 180,
        },
        {
          characterId: "fair",
          hp: 100,
          correctStreak: 0,
          consecutiveTimeouts: 0,
          fastCorrectStreak: 0,
          suspiciousSpeedFlag: false,
          answerIndex: 1,
          answerMs: 4000,
        },
      ],
      correctIndex: 0,
      timeLimitMs: 10_000,
      roundNumber: 3,
      isSuddenDeath: false,
    });
    expect(res.updatedPlayers[0]?.suspiciousSpeedFlag).toBe(true);
    expect(res.outcomes[0]?.isCritical).toBe(false);
    expect(res.outcomes[0]?.speedTier).toBe("normal");
    expect(res.outcomes[0]?.damageDealt).toBe(23); // 18 normal + 5 overdrive (no crit)
  });

  test("sanitizeCustomLessonIds memvalidasi batas 0 atau 5–400 serta deduplikasi", () => {
    expect(sanitizeCustomLessonIds(undefined)).toEqual({ ok: true, ids: [] });
    expect(sanitizeCustomLessonIds([])).toEqual({ ok: true, ids: [] });
    expect(sanitizeCustomLessonIds(["a", "b", "c", "d"]).ok).toBe(false);
    expect(sanitizeCustomLessonIds(["a", "a", "b", "c", "d", "e"])).toEqual({
      ok: true,
      ids: ["a", "b", "c", "d", "e"],
    });
    const many = Array.from({ length: 450 }, (_, i) => `id-${i}`);
    const capped = sanitizeCustomLessonIds(many);
    expect(capped.ok).toBe(true);
    if (capped.ok) expect(capped.ids.length).toBe(400);
  });
});
