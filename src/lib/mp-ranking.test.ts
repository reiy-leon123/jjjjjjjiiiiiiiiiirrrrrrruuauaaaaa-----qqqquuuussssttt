import { describe, expect, test } from "bun:test";
import { getWeeklyRaidBoss } from "./mp-raid-rotation";
import {
  applyLazyPeriodReset,
  calculateMultiplayerRewards,
  calculateRankedMmrDelta,
  getRankByMmr,
  getWibDateKey,
  getWibMonthlyPeriodKey,
  getWibWeeklyPeriodKey,
} from "./mp-ranking";

describe("mp-ranking (WIB Lazy Reset, MMR & Rewards)", () => {
  test("menghitung tanggal WIB UTC+7 dengan tepat saat lewat tengah malam", () => {
    // 2026-12-27 17:05 UTC == 2026-12-28 00:05 WIB (Senin)
    const mondayWibMs = Date.UTC(2026, 11, 27, 17, 5, 0);
    const sundayWibMs = Date.UTC(2026, 11, 27, 16, 55, 0);

    expect(getWibDateKey(sundayWibMs)).toBe("2026-12-27");
    expect(getWibDateKey(mondayWibMs)).toBe("2026-12-28");
    expect(getWibWeeklyPeriodKey(sundayWibMs)).not.toBe(
      getWibWeeklyPeriodKey(mondayWibMs),
    );
    expect(getWibMonthlyPeriodKey(Date.UTC(2026, 11, 31, 17, 1, 0))).toBe(
      "2027-01",
    );
  });

  test("applyLazyPeriodReset mereset mingguan ke 0 dan soft-reset bulanan -20% sambil menjaga peakMmr", () => {
    const nowMs = Date.UTC(2027, 0, 1, 1, 0, 0);
    const result = applyLazyPeriodReset(
      {
        mmr: 1000,
        peakMmr: 1200,
        weeklyMmrGain: 150,
        weeklyPeriodKey: "2026-W52",
        monthlyPeriodKey: "2026-12",
      },
      nowMs,
    );

    expect(result.didWeeklyReset).toBe(true);
    expect(result.didMonthlyReset).toBe(true);
    expect(result.mmr).toBe(800);
    expect(result.weeklyMmrGain).toBe(0);
    expect(result.peakMmr).toBe(1200);
  });

  test("mengaktifkan Demotion Shield 2 kekalahan saat naik pangkat baru", () => {
    const promo = calculateRankedMmrDelta({
      currentMmr: 290,
      peakMmr: 290,
      winStreak: 1,
      demotionShieldLeft: 0,
      opponentMmr: 300,
      outcome: "win",
      isShadowOpponent: false,
    });

    expect(promo.promoted).toBe(true);
    expect(promo.rankAfter.id).toBe("genin");
    expect(promo.nextDemotionShieldLeft).toBe(2);

    const drop = calculateRankedMmrDelta({
      currentMmr: 305,
      peakMmr: 320,
      winStreak: 0,
      demotionShieldLeft: 2,
      opponentMmr: 310,
      outcome: "loss",
      isShadowOpponent: false,
    });

    expect(drop.mmrAfter).toBe(300);
    expect(drop.nextDemotionShieldLeft).toBe(1);
    expect(getRankByMmr(drop.mmrAfter).id).toBe("genin");
  });

  test("menghitung hadiah Co-op Daily First Clear 2x & MVP bonus +10 serta batas Friendly 5x/hari", () => {
    const firstClear = calculateMultiplayerRewards({
      mode: "coop_raid",
      jlptLevel: "N5",
      won: true,
      correctCount: 7,
      isDailyFirstClear: true,
      hasMvpAward: true,
      isShadowOpponent: false,
      isWalkover: false,
      dailyFriendlyRewardCount: 0,
    });
    expect(firstClear.expGained).toBe(60);
    expect(firstClear.coinsGained).toBe(80);
    expect(firstClear.honorTokensGained).toBe(60);

    const hardWin = calculateMultiplayerRewards({
      mode: "coop_raid",
      jlptLevel: "N5",
      difficulty: "hard",
      won: true,
      correctCount: 10,
      isDailyFirstClear: false,
      hasMvpAward: false,
      isShadowOpponent: false,
      isWalkover: false,
      dailyFriendlyRewardCount: 0,
    });
    expect(hardWin.expGained).toBe(84);
    expect(hardWin.coinsGained).toBe(56);
    expect(hardWin.honorTokensGained).toBe(35);

    const extremeWin = calculateMultiplayerRewards({
      mode: "coop_raid",
      jlptLevel: "N5",
      difficulty: "extreme",
      won: true,
      correctCount: 14,
      isDailyFirstClear: false,
      hasMvpAward: false,
      isShadowOpponent: false,
      isWalkover: false,
      dailyFriendlyRewardCount: 0,
    });
    expect(extremeWin.expGained).toBe(108);
    expect(extremeWin.coinsGained).toBe(72);
    expect(extremeWin.honorTokensGained).toBe(45);

    const friendlyCapped = calculateMultiplayerRewards({
      mode: "versus_friendly",
      jlptLevel: "N3",
      won: true,
      correctCount: 5,
      isDailyFirstClear: false,
      hasMvpAward: false,
      isShadowOpponent: false,
      isWalkover: false,
      dailyFriendlyRewardCount: 5,
    });
    expect(friendlyCapped.friendlyLimitReached).toBe(true);
    expect(friendlyCapped.expGained).toBe(0);
    expect(friendlyCapped.coinsGained).toBe(0);
  });

  test("Mode Latihan Co-op (5–14 huruf) memberi 50% EXP & Koin, 0 Honor Token, dan tidak memakai Daily First Clear", () => {
    const practiceWin = calculateMultiplayerRewards({
      mode: "coop_raid",
      jlptLevel: "N5",
      won: true,
      correctCount: 8,
      isDailyFirstClear: true,
      hasMvpAward: true,
      isShadowOpponent: false,
      isWalkover: false,
      dailyFriendlyRewardCount: 0,
      isPracticeSubset: true,
    });
    expect(practiceWin.isPracticeSubset).toBe(true);
    expect(practiceWin.expGained).toBe(30);
    expect(practiceWin.coinsGained).toBe(20);
    expect(practiceWin.honorTokensGained).toBe(0);
    expect(practiceWin.mvpBonusTokens).toBe(0);
    expect(practiceWin.dailyFirstClearApplied).toBe(false);

    const practiceLoss = calculateMultiplayerRewards({
      mode: "coop_raid",
      jlptLevel: "N5",
      won: false,
      correctCount: 4,
      isDailyFirstClear: false,
      hasMvpAward: false,
      isShadowOpponent: false,
      isWalkover: false,
      dailyFriendlyRewardCount: 0,
      isPracticeSubset: true,
    });
    expect(practiceLoss.expGained).toBe(10);
    expect(practiceLoss.coinsGained).toBe(5);
    expect(practiceLoss.honorTokensGained).toBe(0);
  });

  test("rotasi Raid Boss mingguan mencakup seluruh 5 Boss asli", () => {
    const seen = new Set<string>();
    const startMs = Date.UTC(2026, 0, 5, 1, 0, 0);
    for (let w = 0; w < 5; w += 1) {
      const boss = getWeeklyRaidBoss(startMs + w * 7 * 24 * 60 * 60 * 1000);
      seen.add(boss.slug);
    }
    expect(seen.size).toBe(5);
  });
});
