import type {
  CoopCategory,
  JlptLevel,
  RaidBossView,
  RoundRevealPlayerOutcome,
  VersusFriendlyConfig,
  VersusMode,
  VersusModifier,
  VersusRoundRevealPlayerOutcome,
  VersusRoundRevealView,
} from "../types";

export const COOP_BOSS_FACTORS: Record<JlptLevel, number> = {
  N5: 1.0,
  N4: 1.1,
  N3: 1.2,
  N2: 1.3,
  N1: 1.4,
};

export const COOP_BOSS_COUNTER_DMG = 25;
export const COOP_CRIT_REMAINING_RATIO = 0.7;
export const COOP_ALL_OUT_MULTIPLIER = 1.35;
export const COOP_ENRAGE_SHIELD_FACTOR = 0.7;
export const COOP_CHEER_BUFF_PER_PLAYER = 0.15;
export const COOP_REVIVE_HP = 40;
export const COOP_MAX_ROUNDS = 12;
export const COOP_MAX_ITEMS_PER_PLAYER = 2;
export const ANTI_BOT_FAST_MS = 300;
export const ANTI_BOT_STREAK_LIMIT = 3;
export const CUSTOM_MIN_LESSONS = 5;
export const CUSTOM_FULL_REWARD_MIN = 15;
export const CUSTOM_MAX_LESSONS = 400;

export function sanitizeCustomLessonIds(
  raw: unknown,
): { ok: true; ids: string[] } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, ids: [] };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Daftar huruf khusus tidak valid." };
  }
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 80) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
    if (cleaned.length >= CUSTOM_MAX_LESSONS) break;
  }
  if (cleaned.length > 0 && cleaned.length < CUSTOM_MIN_LESSONS) {
    return {
      ok: false,
      error: `Filter huruf khusus membutuhkan minimal ${CUSTOM_MIN_LESSONS} huruf.`,
    };
  }
  return { ok: true, ids: cleaned };
}

export function isPracticeSubsetCount(count: number): boolean {
  return count >= CUSTOM_MIN_LESSONS && count < CUSTOM_FULL_REWARD_MIN;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const RAID_BOSS_ROTATION: ReadonlyArray<{
  slug: string;
  jlptOrigin: JlptLevel;
  name: string;
  title: string;
  jpTitle: string;
  spritePath: string;
  accentHex: string;
}> = [
  {
    slug: "minotaur-ganas",
    jlptOrigin: "N5",
    name: "Minotaur Ganas",
    title: "Penguasa Desa Awal",
    jpTitle: "猛牛の鬼",
    spritePath: "/monsters/n5/boss-minotaur.webp",
    accentHex: "#e11d48",
  },
  {
    slug: "garuda-es",
    jlptOrigin: "N4",
    name: "Garuda Es",
    title: "Penjaga Hutan Bambu",
    jpTitle: "氷の怪鳥",
    spritePath: "/monsters/n4/boss-garuda-es.webp",
    accentHex: "#38bdf8",
  },
  {
    slug: "phoenix-api",
    jlptOrigin: "N3",
    name: "Phoenix Api",
    title: "Roh Kuil Kabut",
    jpTitle: "不死鳥・鳳凰",
    spritePath: "/monsters/n3/boss-phoenix.webp",
    accentHex: "#f59e0b",
  },
  {
    slug: "panglima-bertaring",
    jlptOrigin: "N2",
    name: "Panglima Bertaring",
    title: "Jenderal Kastel Senja",
    jpTitle: "牙の戦神",
    spritePath: "/monsters/n2/boss-panglima-bertaring.webp",
    accentHex: "#f43f5e",
  },
  {
    slug: "naga-agung-tiamat",
    jlptOrigin: "N1",
    name: "Naga Agung Tiamat",
    title: "Maharaja Puncak Aruji",
    jpTitle: "至高の龍神",
    spritePath: "/monsters/n1/boss-tiamat.webp",
    accentHex: "#d946ef",
  },
];

export function getWeeklyRaidBossInfo(
  nowMs = Date.now(),
): Omit<RaidBossView, "hp" | "maxHp" | "enraged" | "shieldRoundsLeft"> {
  const d = new Date(nowMs + WIB_OFFSET_MS);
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
  const idx =
    (target.getUTCFullYear() * 53 + weekNum) % RAID_BOSS_ROTATION.length;
  return RAID_BOSS_ROTATION[idx] ?? RAID_BOSS_ROTATION[0];
}

export function normalizeCoopCategory(
  jlptLevel: JlptLevel,
  category: CoopCategory,
): CoopCategory {
  if (jlptLevel !== "N5" && category === "kana") return "mixed";
  return category;
}

export function calcCoopPlayerStats(
  level: number,
  weaponBonus: number,
): {
  maxHp: number;
  atk: number;
} {
  const safeLv = Math.max(1, Math.floor(level));
  const safeWeapon = Math.max(0, Math.floor(weaponBonus));
  return {
    maxHp: 100 + Math.min(40, safeLv * 2),
    atk:
      20 + Math.min(10, Math.floor(safeLv / 3)) + Math.floor(0.5 * safeWeapon),
  };
}

export function calcCoopBossHp(
  playerCount: number,
  jlptLevel: JlptLevel,
): number {
  const safeN = Math.max(2, Math.min(4, Math.floor(playerCount)));
  return Math.round(safeN * 180 * COOP_BOSS_FACTORS[jlptLevel]);
}

export function getCoopTimeLimitMs(jlptLevel: JlptLevel): number {
  return jlptLevel === "N2" || jlptLevel === "N1" ? 12_000 : 10_000;
}

export function applyBossDisconnectDiscount(
  currentBossHp: number,
  maxBossHp: number,
): number {
  if (currentBossHp <= 0) return 0;
  return Math.max(1, Math.min(maxBossHp, Math.round(currentBossHp * 0.75)));
}

export interface CoopRoundParticipantInput {
  characterId: string;
  hp: number;
  maxHp: number;
  atk: number;
  cheerStreak: number;
  fastCorrectStreak: number;
  suspiciousSpeedFlag: boolean;
  answerIndex: number | null;
  answerMs: number | null;
}

export interface CoopRoundResolution {
  outcomes: RoundRevealPlayerOutcome[];
  updatedPlayers: Array<{
    characterId: string;
    hp: number;
    cheerStreak: number;
    fastCorrectStreak: number;
    suspiciousSpeedFlag: boolean;
  }>;
  allOutSlash: boolean;
  shieldBroken: boolean;
  enrageTriggered: boolean;
  bossHpAfter: number;
  bossEnragedAfter: boolean;
  bossShieldRoundsAfter: number;
  totalDamageDealt: number;
}

export function resolveCoopRound(params: {
  players: CoopRoundParticipantInput[];
  correctIndex: 0 | 1 | 2 | 3;
  timeLimitMs: number;
  bossHp: number;
  bossMaxHp: number;
  bossEnraged: boolean;
  bossShieldRoundsLeft: number;
}): CoopRoundResolution {
  const alivePlayers = params.players.filter((p) => p.hp > 0);
  let allOutSlash = alivePlayers.length > 0;
  let critCount = 0;
  let cheeringCorrectCount = 0;

  const evals = params.players.map((p) => {
    const isAlive = p.hp > 0;
    const isCorrect =
      p.answerIndex !== null && p.answerIndex === params.correctIndex;
    const answerMs =
      p.answerMs !== null && Number.isFinite(p.answerMs)
        ? Math.max(0, Math.min(params.timeLimitMs, Math.round(p.answerMs)))
        : null;

    let fastCorrectStreak = p.fastCorrectStreak;
    let suspiciousSpeedFlag = p.suspiciousSpeedFlag;
    if (isCorrect && answerMs !== null && answerMs < ANTI_BOT_FAST_MS) {
      fastCorrectStreak += 1;
      if (fastCorrectStreak >= ANTI_BOT_STREAK_LIMIT) {
        suspiciousSpeedFlag = true;
      }
    } else if (isCorrect) {
      fastCorrectStreak = 0;
    }

    const remainingRatio =
      answerMs !== null ? Math.max(0, 1 - answerMs / params.timeLimitMs) : 0;
    const isCritical =
      isAlive &&
      isCorrect &&
      !suspiciousSpeedFlag &&
      remainingRatio >= COOP_CRIT_REMAINING_RATIO;

    if (isAlive && !isCorrect) allOutSlash = false;
    if (isCritical) critCount += 1;
    if (!isAlive && isCorrect) cheeringCorrectCount += 1;

    return {
      player: p,
      isAlive,
      isCorrect,
      isCritical,
      answerMs,
      fastCorrectStreak,
      suspiciousSpeedFlag,
    };
  });

  let shieldRoundsLeft = params.bossShieldRoundsLeft;
  let shieldBroken = false;
  if (shieldRoundsLeft > 0 && critCount >= 2) {
    shieldRoundsLeft = 0;
    shieldBroken = true;
  }

  const cheerBonusMultiplier =
    1 + cheeringCorrectCount * COOP_CHEER_BUFF_PER_PLAYER;
  const allOutMultiplier = allOutSlash ? COOP_ALL_OUT_MULTIPLIER : 1;
  const shieldMultiplier = shieldRoundsLeft > 0 ? COOP_ENRAGE_SHIELD_FACTOR : 1;

  let totalDamageDealt = 0;
  const outcomes: RoundRevealPlayerOutcome[] = [];
  const updatedPlayers: CoopRoundResolution["updatedPlayers"] = [];

  for (const ev of evals) {
    const p = ev.player;
    let nextHp = p.hp;
    let nextCheerStreak = p.cheerStreak;
    let damageDealt = 0;
    let damageTaken = 0;
    let revived = false;

    if (ev.isAlive) {
      if (ev.isCorrect) {
        const critMult = ev.isCritical ? 1.5 : 1;
        damageDealt = Math.round(
          p.atk *
            critMult *
            allOutMultiplier *
            cheerBonusMultiplier *
            shieldMultiplier,
        );
        totalDamageDealt += damageDealt;
      } else {
        damageTaken = COOP_BOSS_COUNTER_DMG;
        nextHp = Math.max(0, p.hp - damageTaken);
      }
    } else if (ev.isCorrect) {
      nextCheerStreak += 1;
      if (nextCheerStreak >= 2) {
        nextHp = Math.min(p.maxHp, COOP_REVIVE_HP);
        nextCheerStreak = 0;
        revived = true;
      }
    }

    outcomes.push({
      characterId: p.characterId,
      isCorrect: ev.isCorrect,
      isCritical: ev.isCritical,
      damageDealt,
      damageTaken,
      answerMs: ev.answerMs,
      revived,
      cheerBuffContributed: !ev.isAlive && ev.isCorrect,
    });

    updatedPlayers.push({
      characterId: p.characterId,
      hp: nextHp,
      cheerStreak: nextCheerStreak,
      fastCorrectStreak: ev.fastCorrectStreak,
      suspiciousSpeedFlag: ev.suspiciousSpeedFlag,
    });
  }

  if (shieldRoundsLeft > 0) {
    shieldRoundsLeft = Math.max(0, shieldRoundsLeft - 1);
  }

  const bossHpAfter = Math.max(0, params.bossHp - totalDamageDealt);
  let bossEnragedAfter = params.bossEnraged;
  let enrageTriggered = false;
  if (
    !bossEnragedAfter &&
    bossHpAfter > 0 &&
    bossHpAfter < params.bossMaxHp * 0.5
  ) {
    bossEnragedAfter = true;
    shieldRoundsLeft = 2;
    enrageTriggered = true;
  }

  return {
    outcomes,
    updatedPlayers,
    allOutSlash,
    shieldBroken,
    enrageTriggered,
    bossHpAfter,
    bossEnragedAfter,
    bossShieldRoundsAfter: shieldRoundsLeft,
    totalDamageDealt,
  };
}

export interface MvpCandidate {
  characterId: string;
  totalDamage: number;
  correctCount: number;
  wrongCount: number;
  avgCorrectMs: number | null;
  revivesGiven: number;
}

/** Maksimal 1 predikat/bonus MVP per pemain per match. */
export function assignCoopMvpAwards(
  candidates: MvpCandidate[],
): Map<string, string> {
  const awards = new Map<string, string>();
  if (candidates.length === 0) return awards;

  const byDamage = [...candidates].sort(
    (a, b) => b.totalDamage - a.totalDamage,
  );
  const topDmg = byDamage[0];
  if (topDmg && topDmg.totalDamage > 0) {
    awards.set(topDmg.characterId, "Top Damage");
  }

  const perfect = candidates.find(
    (c) =>
      c.correctCount > 0 && c.wrongCount === 0 && !awards.has(c.characterId),
  );
  if (perfect) {
    awards.set(perfect.characterId, "Sensei 100%");
  }

  const fastest = [...candidates]
    .filter((c) => c.avgCorrectMs !== null && !awards.has(c.characterId))
    .sort((a, b) => (a.avgCorrectMs ?? 99999) - (b.avgCorrectMs ?? 99999))[0];
  if (fastest) {
    awards.set(fastest.characterId, "Tangan Kilat");
  }

  const savior = [...candidates]
    .filter((c) => c.revivesGiven > 0 && !awards.has(c.characterId))
    .sort((a, b) => b.revivesGiven - a.revivesGiven)[0];
  if (savior) {
    awards.set(savior.characterId, "Penyelamat Tim");
  }

  return awards;
}

// --- Engine Combat Versus 1v1 (Tahap 6B) ---

export const VERSUS_BASE_HP = 100;
export const VERSUS_SUDDEN_DEATH_HP = 20;
export const VERSUS_BASE_ATK = 20;
export const VERSUS_CRIT_ATK = 30;
export const VERSUS_PARRY_DMG = 10;
export const VERSUS_SIMULTANEOUS_DMG = 15;
export const VERSUS_OVERDRIVE_BONUS = 5;
export const VERSUS_OVERDRIVE_STREAK = 3;
export const VERSUS_SUDDEN_PRESSURE_DMG = 10;
export const VERSUS_SUDDEN_PRESSURE_START_ROUND = 8;
export const VERSUS_RANKED_ROUNDS = 10;
export const VERSUS_MAX_CONSECUTIVE_TIMEOUTS = 2;

export function getRankNameForMmr(mmr: number): string {
  const safe = Math.max(0, Math.floor(mmr));
  if (safe >= 2000) return "Aruji";
  if (safe >= 1500) return "Shogun";
  if (safe >= 1000) return "Jonin";
  if (safe >= 600) return "Chunin";
  if (safe >= 300) return "Genin";
  return "Minarai";
}

export function getVersusStartingHp(
  mode: VersusMode,
  modifier?: VersusModifier,
): number {
  return mode === "versus_friendly" && modifier === "sudden_death"
    ? VERSUS_SUDDEN_DEATH_HP
    : VERSUS_BASE_HP;
}

export function getVersusTimeLimitMs(
  jlptLevel: JlptLevel,
  mode: VersusMode,
  friendlyConfig?: VersusFriendlyConfig | null,
): number {
  if (mode === "versus_friendly" && friendlyConfig) {
    if (friendlyConfig.modifier === "blitz_5s") return 5_000;
    return friendlyConfig.timeLimitSec * 1000;
  }
  return jlptLevel === "N2" || jlptLevel === "N1" ? 12_000 : 10_000;
}

export interface VersusRoundParticipantInput {
  characterId: string;
  hp: number;
  correctStreak: number;
  consecutiveTimeouts: number;
  fastCorrectStreak: number;
  suspiciousSpeedFlag: boolean;
  answerIndex: number | null;
  answerMs: number | null;
}

export interface VersusRoundResolution {
  clashType: VersusRoundRevealView["clashType"];
  suddenPressureApplied: boolean;
  suddenDeathWinnerId: string | null;
  outcomes: VersusRoundRevealPlayerOutcome[];
  updatedPlayers: Array<{
    characterId: string;
    hp: number;
    correctStreak: number;
    overdrive: boolean;
    consecutiveTimeouts: number;
    fastCorrectStreak: number;
    suspiciousSpeedFlag: boolean;
  }>;
}

export function resolveVersusRound(params: {
  players: [VersusRoundParticipantInput, VersusRoundParticipantInput];
  correctIndex: 0 | 1 | 2 | 3;
  timeLimitMs: number;
  roundNumber: number;
  isSuddenDeath: boolean;
}): VersusRoundResolution {
  const evals = params.players.map((p) => {
    const timedOut = p.answerIndex === null;
    const isCorrect = !timedOut && p.answerIndex === params.correctIndex;
    const answerMs =
      p.answerMs !== null && Number.isFinite(p.answerMs)
        ? Math.max(0, Math.min(params.timeLimitMs, Math.round(p.answerMs)))
        : null;

    let fastCorrectStreak = p.fastCorrectStreak;
    let suspiciousSpeedFlag = p.suspiciousSpeedFlag;
    if (isCorrect && answerMs !== null && answerMs < ANTI_BOT_FAST_MS) {
      fastCorrectStreak += 1;
      if (fastCorrectStreak >= ANTI_BOT_STREAK_LIMIT) {
        suspiciousSpeedFlag = true;
      }
    } else if (isCorrect) {
      fastCorrectStreak = 0;
    }

    const remainingRatio =
      answerMs !== null ? Math.max(0, 1 - answerMs / params.timeLimitMs) : 0;
    const isCritical =
      isCorrect &&
      !suspiciousSpeedFlag &&
      remainingRatio >= COOP_CRIT_REMAINING_RATIO;
    const nextStreak = isCorrect ? p.correctStreak + 1 : 0;
    const overdriveApplied = isCorrect && nextStreak >= VERSUS_OVERDRIVE_STREAK;
    const consecutiveTimeouts = timedOut ? p.consecutiveTimeouts + 1 : 0;

    return {
      player: p,
      isCorrect,
      isCritical,
      answerMs,
      nextStreak,
      overdriveApplied,
      consecutiveTimeouts,
      fastCorrectStreak,
      suspiciousSpeedFlag,
    };
  });

  const a = evals[0] as (typeof evals)[number];
  const b = evals[1] as (typeof evals)[number];

  let clashType: VersusRoundRevealView["clashType"] = "double_miss";
  let suddenPressureApplied = false;
  let suddenDeathWinnerId: string | null = null;

  let dmgDealtA = 0;
  let dmgDealtB = 0;
  let roleA: VersusRoundRevealPlayerOutcome["role"] = "miss";
  let roleB: VersusRoundRevealPlayerOutcome["role"] = "miss";
  let selfDmgA = 0;
  let selfDmgB = 0;

  if (params.isSuddenDeath) {
    clashType = "sudden_death";
    if (a.isCorrect && !b.isCorrect) {
      suddenDeathWinnerId = a.player.characterId;
      dmgDealtA = Math.max(1, b.player.hp);
      roleA = "attacker";
      roleB = "stunned";
    } else if (!a.isCorrect && b.isCorrect) {
      suddenDeathWinnerId = b.player.characterId;
      dmgDealtB = Math.max(1, a.player.hp);
      roleB = "attacker";
      roleA = "stunned";
    } else if (a.isCorrect && b.isCorrect) {
      const msA = a.answerMs ?? params.timeLimitMs;
      const msB = b.answerMs ?? params.timeLimitMs;
      if (msA < msB) {
        suddenDeathWinnerId = a.player.characterId;
        dmgDealtA = Math.max(1, b.player.hp);
        roleA = "attacker";
        roleB = "stunned";
      } else if (msB < msA) {
        suddenDeathWinnerId = b.player.characterId;
        dmgDealtB = Math.max(1, a.player.hp);
        roleB = "attacker";
        roleA = "stunned";
      } else {
        suddenDeathWinnerId = null;
        roleA = "simultaneous";
        roleB = "simultaneous";
      }
    }
  } else if (a.isCorrect && !b.isCorrect) {
    clashType = "clean_hit";
    dmgDealtA =
      (a.isCritical ? VERSUS_CRIT_ATK : VERSUS_BASE_ATK) +
      (a.overdriveApplied ? VERSUS_OVERDRIVE_BONUS : 0);
    roleA = "attacker";
    roleB = "stunned";
  } else if (!a.isCorrect && b.isCorrect) {
    clashType = "clean_hit";
    dmgDealtB =
      (b.isCritical ? VERSUS_CRIT_ATK : VERSUS_BASE_ATK) +
      (b.overdriveApplied ? VERSUS_OVERDRIVE_BONUS : 0);
    roleB = "attacker";
    roleA = "stunned";
  } else if (a.isCorrect && b.isCorrect) {
    const msA = a.answerMs ?? params.timeLimitMs;
    const msB = b.answerMs ?? params.timeLimitMs;
    if (msA < msB) {
      clashType = "speed_clash";
      dmgDealtA =
        (a.isCritical ? VERSUS_CRIT_ATK : VERSUS_BASE_ATK) +
        (a.overdriveApplied ? VERSUS_OVERDRIVE_BONUS : 0);
      dmgDealtB =
        VERSUS_PARRY_DMG + (b.overdriveApplied ? VERSUS_OVERDRIVE_BONUS : 0);
      roleA = "attacker";
      roleB = "parry";
    } else if (msB < msA) {
      clashType = "speed_clash";
      dmgDealtB =
        (b.isCritical ? VERSUS_CRIT_ATK : VERSUS_BASE_ATK) +
        (b.overdriveApplied ? VERSUS_OVERDRIVE_BONUS : 0);
      dmgDealtA =
        VERSUS_PARRY_DMG + (a.overdriveApplied ? VERSUS_OVERDRIVE_BONUS : 0);
      roleB = "attacker";
      roleA = "parry";
    } else {
      clashType = "simultaneous_clash";
      dmgDealtA =
        VERSUS_SIMULTANEOUS_DMG +
        (a.overdriveApplied ? VERSUS_OVERDRIVE_BONUS : 0);
      dmgDealtB =
        VERSUS_SIMULTANEOUS_DMG +
        (b.overdriveApplied ? VERSUS_OVERDRIVE_BONUS : 0);
      roleA = "simultaneous";
      roleB = "simultaneous";
    }
  } else {
    clashType = "double_miss";
    if (params.roundNumber >= VERSUS_SUDDEN_PRESSURE_START_ROUND) {
      suddenPressureApplied = true;
      selfDmgA = VERSUS_SUDDEN_PRESSURE_DMG;
      selfDmgB = VERSUS_SUDDEN_PRESSURE_DMG;
    }
  }

  const takenA = dmgDealtB + selfDmgA;
  const takenB = dmgDealtA + selfDmgB;

  return {
    clashType,
    suddenPressureApplied,
    suddenDeathWinnerId,
    outcomes: [
      {
        characterId: a.player.characterId,
        isCorrect: a.isCorrect,
        isCritical: a.isCritical,
        answerMs: a.answerMs,
        damageDealt: dmgDealtA,
        damageTaken: takenA,
        role: roleA,
        overdriveApplied: a.overdriveApplied,
      },
      {
        characterId: b.player.characterId,
        isCorrect: b.isCorrect,
        isCritical: b.isCritical,
        answerMs: b.answerMs,
        damageDealt: dmgDealtB,
        damageTaken: takenB,
        role: roleB,
        overdriveApplied: b.overdriveApplied,
      },
    ],
    updatedPlayers: [
      {
        characterId: a.player.characterId,
        hp: Math.max(0, a.player.hp - takenA),
        correctStreak: a.nextStreak,
        overdrive: a.nextStreak >= VERSUS_OVERDRIVE_STREAK,
        consecutiveTimeouts: a.consecutiveTimeouts,
        fastCorrectStreak: a.fastCorrectStreak,
        suspiciousSpeedFlag: a.suspiciousSpeedFlag,
      },
      {
        characterId: b.player.characterId,
        hp: Math.max(0, b.player.hp - takenB),
        correctStreak: b.nextStreak,
        overdrive: b.nextStreak >= VERSUS_OVERDRIVE_STREAK,
        consecutiveTimeouts: b.consecutiveTimeouts,
        fastCorrectStreak: b.fastCorrectStreak,
        suspiciousSpeedFlag: b.suspiciousSpeedFlag,
      },
    ],
  };
}
