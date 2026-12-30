import type { JlptLevel, MultiplayerMode } from "@/db/schema";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface MpRankTier {
  id: "minarai" | "genin" | "chunin" | "jonin" | "shogun" | "aruji";
  name: string;
  kanji: string;
  minMmr: number;
  maxMmr: number | null;
  lossPenaltyReal: number;
  badgeClass: string;
  colorHex: string;
}

export const MP_RANK_TIERS: readonly MpRankTier[] = [
  {
    id: "minarai",
    name: "Minarai",
    kanji: "見習い",
    minMmr: 0,
    maxMmr: 299,
    lossPenaltyReal: 10,
    badgeClass: "border-slate-600/70 bg-slate-800/80 text-slate-200",
    colorHex: "#94a3b8",
  },
  {
    id: "genin",
    name: "Genin",
    kanji: "下忍",
    minMmr: 300,
    maxMmr: 599,
    lossPenaltyReal: 15,
    badgeClass: "border-emerald-500/60 bg-emerald-950/70 text-emerald-300",
    colorHex: "#34d399",
  },
  {
    id: "chunin",
    name: "Chunin",
    kanji: "中忍",
    minMmr: 600,
    maxMmr: 999,
    lossPenaltyReal: 20,
    badgeClass: "border-sky-500/60 bg-sky-950/70 text-sky-300",
    colorHex: "#38bdf8",
  },
  {
    id: "jonin",
    name: "Jonin",
    kanji: "上忍",
    minMmr: 1000,
    maxMmr: 1499,
    lossPenaltyReal: 20,
    badgeClass: "border-purple-500/60 bg-purple-950/70 text-purple-300",
    colorHex: "#c084fc",
  },
  {
    id: "shogun",
    name: "Shogun",
    kanji: "将軍",
    minMmr: 1500,
    maxMmr: 1999,
    lossPenaltyReal: 25,
    badgeClass: "border-rose-500/60 bg-rose-950/70 text-rose-300",
    colorHex: "#f43f5e",
  },
  {
    id: "aruji",
    name: "Aruji",
    kanji: "主",
    minMmr: 2000,
    maxMmr: null,
    lossPenaltyReal: 25,
    badgeClass: "border-gold-400/75 bg-amber-950/80 text-gold-400",
    colorHex: "#fbbf24",
  },
];

export function getRankByMmr(mmr: number): MpRankTier {
  const safe = Math.max(0, Math.floor(mmr));
  let matched = MP_RANK_TIERS[0] as MpRankTier;
  for (const tier of MP_RANK_TIERS) {
    if (safe >= tier.minMmr) matched = tier;
  }
  return matched;
}

function getWibDate(nowMs: number): Date {
  return new Date(nowMs + WIB_OFFSET_MS);
}

/** Format `'YYYY-MM-DD'` berbasis kalender WIB (`UTC+7`). */
export function getWibDateKey(nowMs: number): string {
  const d = getWibDate(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Format `'YYYY-MM'` berbasis kalender WIB (`UTC+7`) untuk soft reset bulanan `-20%`. */
export function getWibMonthlyPeriodKey(nowMs: number): string {
  return getWibDateKey(nowMs).slice(0, 7);
}

/** Format ISO Week `'YYYY-Www'` berbasis WIB (reset tiap Senin 00:00 WIB). */
export function getWibWeeklyPeriodKey(nowMs: number): string {
  const d = getWibDate(nowMs);
  const target = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const firstDayNr = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNr + 3);
  const weekNum =
    1 + Math.round((target.getTime() - firstThursday.getTime()) / 604_800_000);
  return `${target.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

export interface RankPeriodState {
  mmr: number;
  peakMmr: number;
  weeklyMmrGain: number;
  weeklyPeriodKey: string;
  monthlyPeriodKey: string;
}

export function applyLazyPeriodReset(
  row: RankPeriodState,
  nowMs: number,
): RankPeriodState & { didWeeklyReset: boolean; didMonthlyReset: boolean } {
  const currentWeek = getWibWeeklyPeriodKey(nowMs);
  const currentMonth = getWibMonthlyPeriodKey(nowMs);

  let mmr = Math.max(0, Math.floor(row.mmr));
  let weeklyMmrGain = Math.floor(row.weeklyMmrGain);
  let didWeeklyReset = false;
  let didMonthlyReset = false;

  if (row.monthlyPeriodKey !== currentMonth) {
    mmr = Math.floor(mmr * 0.8);
    didMonthlyReset = true;
  }

  if (row.weeklyPeriodKey !== currentWeek) {
    weeklyMmrGain = 0;
    didWeeklyReset = true;
  }

  return {
    mmr,
    peakMmr: Math.max(row.peakMmr, mmr),
    weeklyMmrGain,
    weeklyPeriodKey: currentWeek,
    monthlyPeriodKey: currentMonth,
    didWeeklyReset,
    didMonthlyReset,
  };
}

export interface RankedMmrInput {
  currentMmr: number;
  peakMmr: number;
  winStreak: number;
  demotionShieldLeft: number;
  opponentMmr: number;
  outcome: "win" | "loss" | "draw";
  isShadowOpponent: boolean;
}

export interface RankedMmrResult {
  mmrBefore: number;
  mmrAfter: number;
  mmrDelta: number;
  peakMmr: number;
  nextWinStreak: number;
  nextDemotionShieldLeft: number;
  rankBefore: MpRankTier;
  rankAfter: MpRankTier;
  promoted: boolean;
}

export function calculateRankedMmrDelta(
  input: RankedMmrInput,
): RankedMmrResult {
  const mmrBefore = Math.max(0, Math.floor(input.currentMmr));
  const rankBefore = getRankByMmr(mmrBefore);
  const opponentRank = getRankByMmr(input.opponentMmr);
  const prevIdx = MP_RANK_TIERS.findIndex((t) => t.id === rankBefore.id);
  const oppIdx = MP_RANK_TIERS.findIndex((t) => t.id === opponentRank.id);

  if (input.outcome === "draw") {
    return {
      mmrBefore,
      mmrAfter: mmrBefore,
      mmrDelta: 0,
      peakMmr: Math.max(input.peakMmr, mmrBefore),
      nextWinStreak: input.winStreak,
      nextDemotionShieldLeft: input.demotionShieldLeft,
      rankBefore,
      rankAfter: rankBefore,
      promoted: false,
    };
  }

  if (input.outcome === "win") {
    const nextWinStreak = input.winStreak + 1;
    const baseGain = input.isShadowOpponent ? 15 : 25;
    const streakOrUpsetBonus = nextWinStreak >= 3 || oppIdx > prevIdx ? 5 : 0;
    const mmrDelta = baseGain + streakOrUpsetBonus;
    const mmrAfter = mmrBefore + mmrDelta;
    const rankAfter = getRankByMmr(mmrAfter);
    const nextIdx = MP_RANK_TIERS.findIndex((t) => t.id === rankAfter.id);
    const promoted = nextIdx > prevIdx;

    return {
      mmrBefore,
      mmrAfter,
      mmrDelta,
      peakMmr: Math.max(input.peakMmr, mmrAfter),
      nextWinStreak,
      nextDemotionShieldLeft: promoted ? 2 : input.demotionShieldLeft,
      rankBefore,
      rankAfter,
      promoted,
    };
  }

  // outcome === "loss"
  const rawPenalty = input.isShadowOpponent ? 10 : rankBefore.lossPenaltyReal;
  let mmrAfter = Math.max(0, mmrBefore - rawPenalty);
  let nextDemotionShieldLeft = input.demotionShieldLeft;

  if (mmrAfter < rankBefore.minMmr && nextDemotionShieldLeft > 0) {
    mmrAfter = rankBefore.minMmr;
    nextDemotionShieldLeft = Math.max(0, nextDemotionShieldLeft - 1);
  }

  const rankAfter = getRankByMmr(mmrAfter);
  return {
    mmrBefore,
    mmrAfter,
    mmrDelta: mmrAfter - mmrBefore,
    peakMmr: Math.max(input.peakMmr, mmrAfter),
    nextWinStreak: 0,
    nextDemotionShieldLeft,
    rankBefore,
    rankAfter,
    promoted: false,
  };
}

const JLPT_INDEX: Record<JlptLevel, number> = {
  N5: 0,
  N4: 1,
  N3: 2,
  N2: 3,
  N1: 4,
};

export interface MultiplayerRewardInput {
  mode: MultiplayerMode;
  jlptLevel: JlptLevel;
  difficulty?: "normal" | "hard" | "extreme";
  won: boolean;
  correctCount: number;
  isDailyFirstClear: boolean;
  hasMvpAward: boolean;
  isShadowOpponent: boolean;
  isWalkover: boolean;
  dailyFriendlyRewardCount: number;
  isPracticeSubset?: boolean;
}

export interface MultiplayerRewardResult {
  expGained: number;
  coinsGained: number;
  honorTokensGained: number;
  mvpBonusTokens: number;
  dailyFirstClearApplied: boolean;
  friendlyLimitReached: boolean;
  isPracticeSubset: boolean;
}

export function calculateMultiplayerRewards(
  input: MultiplayerRewardInput,
): MultiplayerRewardResult {
  const idx = JLPT_INDEX[input.jlptLevel];

  if (input.mode === "coop_raid") {
    const isPractice = Boolean(input.isPracticeSubset);
    const mvpBonusTokens = isPractice ? 0 : input.hasMvpAward ? 10 : 0;
    if (input.won) {
      const baseExp = [60, 75, 90, 105, 120][idx] ?? 60;
      const baseCoins = [40, 50, 60, 70, 80][idx] ?? 40;
      if (isPractice) {
        return {
          expGained: Math.round(baseExp * 0.5),
          coinsGained: Math.round(baseCoins * 0.5),
          honorTokensGained: 0,
          mvpBonusTokens: 0,
          dailyFirstClearApplied: false,
          friendlyLimitReached: false,
          isPracticeSubset: true,
        };
      }
      const diffMult =
        input.difficulty === "extreme"
          ? 1.8
          : input.difficulty === "hard"
            ? 1.4
            : 1.0;
      const baseTokens = 25;
      const mult = input.isDailyFirstClear ? 2 : 1;
      return {
        expGained: Math.round(baseExp * diffMult),
        coinsGained: Math.round(baseCoins * diffMult) * mult,
        honorTokensGained:
          Math.round(baseTokens * diffMult) * mult + mvpBonusTokens,
        mvpBonusTokens,
        dailyFirstClearApplied: input.isDailyFirstClear,
        friendlyLimitReached: false,
        isPracticeSubset: false,
      };
    }

    if (input.correctCount < 3) {
      return {
        expGained: 0,
        coinsGained: 0,
        honorTokensGained: mvpBonusTokens,
        mvpBonusTokens,
        dailyFirstClearApplied: false,
        friendlyLimitReached: false,
        isPracticeSubset: isPractice,
      };
    }

    const lossExp = [20, 25, 30, 35, 40][idx] ?? 20;
    const lossCoins = [10, 12, 15, 18, 20][idx] ?? 10;
    if (isPractice) {
      return {
        expGained: Math.round(lossExp * 0.5),
        coinsGained: Math.round(lossCoins * 0.5),
        honorTokensGained: 0,
        mvpBonusTokens: 0,
        dailyFirstClearApplied: false,
        friendlyLimitReached: false,
        isPracticeSubset: true,
      };
    }

    return {
      expGained: lossExp,
      coinsGained: lossCoins,
      honorTokensGained: 5 + mvpBonusTokens,
      mvpBonusTokens,
      dailyFirstClearApplied: false,
      friendlyLimitReached: false,
      isPracticeSubset: false,
    };
  }

  if (input.mode === "versus_ranked") {
    if (input.won) {
      const scale = input.isShadowOpponent ? 0.75 : 1;
      return {
        expGained: Math.round(([50, 62, 75, 88, 100][idx] ?? 50) * scale),
        coinsGained: Math.round(([35, 44, 52, 61, 70][idx] ?? 35) * scale),
        honorTokensGained: Math.round(30 * scale),
        mvpBonusTokens: 0,
        dailyFirstClearApplied: false,
        friendlyLimitReached: false,
        isPracticeSubset: false,
      };
    }

    if (input.correctCount < 2 || input.isWalkover) {
      return {
        expGained: 0,
        coinsGained: 0,
        honorTokensGained: 0,
        mvpBonusTokens: 0,
        dailyFirstClearApplied: false,
        friendlyLimitReached: false,
        isPracticeSubset: false,
      };
    }

    return {
      expGained: [20, 25, 30, 35, 40][idx] ?? 20,
      coinsGained: [10, 12, 15, 18, 20][idx] ?? 10,
      honorTokensGained: 10,
      mvpBonusTokens: 0,
      dailyFirstClearApplied: false,
      friendlyLimitReached: false,
      isPracticeSubset: false,
    };
  }

  // versus_friendly
  if (input.dailyFriendlyRewardCount >= 5) {
    return {
      expGained: 0,
      coinsGained: 0,
      honorTokensGained: 0,
      mvpBonusTokens: 0,
      dailyFirstClearApplied: false,
      friendlyLimitReached: true,
      isPracticeSubset: false,
    };
  }

  return {
    expGained: 25,
    coinsGained: 10,
    honorTokensGained: 0,
    mvpBonusTokens: 0,
    dailyFirstClearApplied: false,
    friendlyLimitReached: false,
    isPracticeSubset: false,
  };
}
