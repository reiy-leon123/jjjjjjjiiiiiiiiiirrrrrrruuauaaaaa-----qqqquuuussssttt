import type {
  JlptLevel,
  QuestionCategory,
  QuestionDifficulty,
  QuestionFormat,
} from "@/db/schema";

export const CRITICAL_TIME_RATIO_THRESHOLD = 0.7;
export const CHECKPOINTS_PER_STAGE = 3;
export const BOSS_RAGE_HP_RATIO = 0.5;
export const BOSS_RAGE_MAX_PER_FIGHT = 2;
export const BOSS_RAGE_COOLDOWN_TURNS = 2;
export const BOSS_RAGE_HEAL_CAP_RATIO = 0.75;
export const BOSS_RAGE_PLAYER_DMG_CAP_RATIO = 0.4;

export const EXP_REWARDS = {
  normal: 15,
  shortcut: 25,
  boss: 40,
  bossRage: 60,
  monsterDefeatBonus: 20,
} as const;

export const COIN_REWARDS = {
  normalDefeat: 10,
  shortcutSuccess: 25,
  bossDefeat: 100,
  bossRageBreakBonus: 25,
} as const;

export function isBossCheckpointSegment(currentCheckpoint: number): boolean {
  const safeCheckpoint = Math.max(0, Math.floor(currentCheckpoint));
  return (safeCheckpoint + 1) % CHECKPOINTS_PER_STAGE === 0;
}

export function calculateCoinReward(
  difficulty: QuestionDifficulty,
  isCorrect: boolean,
  monsterDefeated: boolean,
): number {
  if (!isCorrect) return 0;
  if (difficulty === "shortcut") return COIN_REWARDS.shortcutSuccess;
  if (difficulty === "boss_rage") {
    return (
      COIN_REWARDS.bossRageBreakBonus +
      (monsterDefeated ? COIN_REWARDS.bossDefeat : 0)
    );
  }
  if (difficulty === "boss") {
    return monsterDefeated ? COIN_REWARDS.bossDefeat : 0;
  }
  return monsterDefeated ? COIN_REWARDS.normalDefeat : 0;
}

export function expToNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return safeLevel * 50;
}

export function getBossRageTimeLimitSec(
  jlptLevel: JlptLevel,
  textLength: number,
  questionFormat: QuestionFormat = "mcq",
): number {
  const baseByLevel: Record<JlptLevel, number> = {
    N5: 20,
    N4: 23,
    N3: 26,
    N2: 29,
    N1: 31,
  };
  const lengthBonus = Math.min(
    5,
    Math.floor(Math.max(0, textLength - 18) / 14),
  );
  const formatBonus = questionFormat === "sentence_builder" ? 3 : 0;
  return Math.min(
    35,
    Math.max(20, baseByLevel[jlptLevel] + lengthBonus + formatBonus),
  );
}

export function getQuestionTimeLimitSec(
  jlptLevel: JlptLevel,
  category: QuestionCategory,
  difficulty: QuestionDifficulty,
  options?: { textLength?: number; questionFormat?: QuestionFormat },
): number {
  if (difficulty === "boss_rage") {
    return getBossRageTimeLimitSec(
      jlptLevel,
      options?.textLength ?? 30,
      options?.questionFormat ?? "mcq",
    );
  }
  if (difficulty === "shortcut") return 8;
  if (
    difficulty === "boss" ||
    (category === "kanji" && (jlptLevel === "N2" || jlptLevel === "N1"))
  ) {
    return 12;
  }
  return 10;
}

export function shouldTriggerBossRage(params: {
  isBoss: boolean;
  monsterHp: number;
  monsterMaxHp: number;
  rageCountUsed: number;
  turnsSinceLastRage: number;
}): boolean {
  if (!params.isBoss) return false;
  if (params.monsterHp <= 0 || params.monsterMaxHp <= 0) return false;
  if (params.rageCountUsed >= BOSS_RAGE_MAX_PER_FIGHT) return false;
  if (
    params.rageCountUsed > 0 &&
    params.turnsSinceLastRage < BOSS_RAGE_COOLDOWN_TURNS
  ) {
    return false;
  }
  return (
    params.monsterHp <= Math.ceil(params.monsterMaxHp * BOSS_RAGE_HP_RATIO)
  );
}

export function calculateBossRagePlayerDamage(
  atk: number,
  remainingTimeRatio: number,
  weaponBonus = 0,
): { damage: number; isCritical: boolean } {
  const effectiveAtk = Math.max(1, Math.round(atk + weaponBonus));
  const isCritical =
    clampTimeRatio(remainingTimeRatio) >= CRITICAL_TIME_RATIO_THRESHOLD;
  const multiplier = isCritical ? 2.5 : 2.0;
  return {
    damage: Math.round(effectiveAtk * multiplier),
    isCritical,
  };
}

export function calculateBossRagePlayerHeal(
  currentHp: number,
  maxHp: number,
): { healedAmount: number; nextHp: number } {
  const safeMax = Math.max(1, Math.floor(maxHp));
  const safeCurrent = Math.max(0, Math.min(safeMax, Math.round(currentHp)));
  const rawHeal = Math.round(safeMax * 0.25);
  const nextHp = Math.min(safeMax, safeCurrent + rawHeal);
  return {
    healedAmount: Math.max(0, nextHp - safeCurrent),
    nextHp,
  };
}

export function calculateBossRageFailure(params: {
  monsterAtk: number;
  bossCurrentHp: number;
  bossMaxHp: number;
  playerDef: number;
  playerMaxHp: number;
  armorBonus?: number;
}): {
  damageTaken: number;
  bossHealedAmount: number;
  bossHpAfter: number;
} {
  const baseDamage = calculateMonsterDamage(
    params.monsterAtk,
    params.playerDef,
    {
      armorBonus: params.armorBonus,
    },
  );
  const dmgCap = Math.max(
    2,
    Math.round(params.playerMaxHp * BOSS_RAGE_PLAYER_DMG_CAP_RATIO),
  );
  const damageTaken = Math.max(
    2,
    Math.min(dmgCap, Math.round(baseDamage * 1.35)),
  );

  const safeBossMax = Math.max(1, Math.floor(params.bossMaxHp));
  const safeBossCurrent = Math.max(
    1,
    Math.min(safeBossMax, Math.round(params.bossCurrentHp)),
  );
  const healCapHp = Math.round(safeBossMax * BOSS_RAGE_HEAL_CAP_RATIO);
  const rawBossHeal = Math.round(safeBossMax * 0.15);
  const bossHpAfter =
    safeBossCurrent >= healCapHp
      ? safeBossCurrent
      : Math.min(healCapHp, safeBossCurrent + rawBossHeal);

  return {
    damageTaken,
    bossHealedAmount: Math.max(0, bossHpAfter - safeBossCurrent),
    bossHpAfter,
  };
}

export function clampTimeRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return 0;
  return Math.max(0, Math.min(1, ratio));
}

export function calculatePlayerDamage(
  atk: number,
  remainingTimeRatio: number,
  weaponBonus = 0,
): { damage: number; isCritical: boolean } {
  const effectiveAtk = Math.max(1, Math.round(atk + weaponBonus));
  const isCritical =
    clampTimeRatio(remainingTimeRatio) >= CRITICAL_TIME_RATIO_THRESHOLD;
  const damage = isCritical ? Math.round(effectiveAtk * 1.5) : effectiveAtk;
  return { damage, isCritical };
}

export function calculateMonsterDamage(
  monsterAtk: number,
  def: number,
  options?: { isShortcutFail?: boolean; armorBonus?: number },
): number {
  const effectiveDef = Math.max(
    0,
    Math.round(def + (options?.armorBonus ?? 0)),
  );
  const rawAtk = options?.isShortcutFail
    ? Math.floor(monsterAtk * 0.7)
    : monsterAtk;
  return Math.max(2, rawAtk - effectiveDef);
}

export interface CharacterCombatStats {
  level: number;
  exp: number;
  maxHp: number;
  atk: number;
  def: number;
}

export interface ExpLevelUpResult extends CharacterCombatStats {
  currentHp: number;
  leveledUp: boolean;
  levelsGained: number;
  expToNextLevel: number;
}

export function calculateExpAndLevelUp(
  stats: CharacterCombatStats,
  currentHp: number,
  expGained: number,
): ExpLevelUpResult {
  const safeGain = Math.max(0, Math.floor(expGained));
  let level = Math.max(1, Math.floor(stats.level));
  let exp = Math.max(0, Math.floor(stats.exp)) + safeGain;
  let maxHp = Math.max(1, Math.floor(stats.maxHp));
  let atk = Math.max(1, Math.floor(stats.atk));
  let def = Math.max(0, Math.floor(stats.def));
  let levelsGained = 0;

  while (exp >= expToNextLevel(level)) {
    exp -= expToNextLevel(level);
    level += 1;
    maxHp += 10;
    atk += 3;
    def += 1;
    levelsGained += 1;
  }

  const nextCurrentHp =
    levelsGained > 0
      ? maxHp
      : Math.max(0, Math.min(maxHp, Math.round(currentHp)));

  return {
    level,
    exp,
    maxHp,
    atk,
    def,
    currentHp: nextCurrentHp,
    leveledUp: levelsGained > 0,
    levelsGained,
    expToNextLevel: expToNextLevel(level),
  };
}

export function calculateCheckpointHeal(
  currentHp: number,
  maxHp: number,
): number {
  const safeMax = Math.max(1, Math.floor(maxHp));
  const safeCurrent = Math.max(0, Math.round(currentHp));
  return Math.min(safeMax, safeCurrent + Math.ceil(safeMax * 0.5));
}

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

export function calculateSrsNextReview(
  nowMs: number,
  masteryScore: number,
  isCorrect: boolean,
): { masteryScore: number; nextReviewAt: number } {
  const clampedCurrent = Math.max(0, Math.min(5, Math.floor(masteryScore)));
  const nextMastery = isCorrect
    ? Math.min(5, clampedCurrent + 1)
    : Math.max(0, clampedCurrent - 1);

  if (!isCorrect) {
    return { masteryScore: nextMastery, nextReviewAt: nowMs + 10 * MINUTE_MS };
  }

  return {
    masteryScore: nextMastery,
    nextReviewAt: nowMs + nextMastery * 12 * HOUR_MS,
  };
}

export interface MonsterSpec {
  id: string;
  slug: string;
  name: string;
  titleJp: string;
  jlptLevel: JlptLevel;
  maxHp: number;
  atk: number;
  accentColor: number;
  secondaryColor: number;
  isBoss: boolean;
}

interface MonsterArchetype {
  slug: string;
  name: string;
  titleJp: string;
  accentColor: number;
  secondaryColor: number;
}

const MONSTER_POOLS: Record<
  JlptLevel,
  {
    minHp: number;
    maxHp: number;
    minAtk: number;
    maxAtk: number;
    archetypes: [MonsterArchetype, ...MonsterArchetype[]];
  }
> = {
  N5: {
    minHp: 30,
    maxHp: 45,
    minAtk: 12,
    maxAtk: 16,
    archetypes: [
      {
        slug: "slime-biru",
        name: "Slime Biru",
        titleJp: "青スライム",
        accentColor: 0x38bdf8,
        secondaryColor: 0x0c4a6e,
      },
      {
        slug: "kelinci-tanduk",
        name: "Kelinci Bertanduk",
        titleJp: "角ウサギ",
        accentColor: 0xf59e0b,
        secondaryColor: 0x78350f,
      },
      {
        slug: "roh-wispia",
        name: "Roh Cahaya",
        titleJp: "鬼火の精霊",
        accentColor: 0x67e8f9,
        secondaryColor: 0x155e75,
      },
    ],
  },
  N4: {
    minHp: 45,
    maxHp: 60,
    minAtk: 18,
    maxAtk: 22,
    archetypes: [
      {
        slug: "roh-daun",
        name: "Roh Daun",
        titleJp: "葉の精霊",
        accentColor: 0x34d399,
        secondaryColor: 0x065f46,
      },
      {
        slug: "tanaman-pemangsa",
        name: "Tanaman Pemangsa",
        titleJp: "食虫花",
        accentColor: 0x2dd4bf,
        secondaryColor: 0x134e4a,
      },
      {
        slug: "burung-hantu-agung",
        name: "Burung Hantu Agung",
        titleJp: "森の大フクロウ",
        accentColor: 0x38bdf8,
        secondaryColor: 0x1e3a8a,
      },
    ],
  },
  N3: {
    minHp: 60,
    maxHp: 80,
    minAtk: 24,
    maxAtk: 30,
    archetypes: [
      {
        slug: "serigala-putih",
        name: "Serigala Putih",
        titleJp: "白狼レグルス",
        accentColor: 0xf43f5e,
        secondaryColor: 0x4c0519,
      },
      {
        slug: "golem-kuil",
        name: "Golem Kuil",
        titleJp: "古寺の石巨人",
        accentColor: 0xf97316,
        secondaryColor: 0x7c2d12,
      },
      {
        slug: "peti-mimic",
        name: "Peti Mimic",
        titleJp: "呪いの宝箱",
        accentColor: 0xfacc15,
        secondaryColor: 0x713f12,
      },
    ],
  },
  N2: {
    minHp: 80,
    maxHp: 100,
    minAtk: 32,
    maxAtk: 38,
    archetypes: [
      {
        slug: "kesatria-tengkorak",
        name: "Kesatria Tengkorak",
        titleJp: "骸骨の剣士",
        accentColor: 0x94a3b8,
        secondaryColor: 0x1e293b,
      },
      {
        slug: "siluman-merah",
        name: "Siluman Merah",
        titleJp: "紅蓮の魔獣",
        accentColor: 0xe11d48,
        secondaryColor: 0x4c0519,
      },
      {
        slug: "iblis-bangsawan",
        name: "Iblis Bangsawan",
        titleJp: "城の悪魔執事",
        accentColor: 0xf43f5e,
        secondaryColor: 0x500724,
      },
    ],
  },
  N1: {
    minHp: 100,
    maxHp: 130,
    minAtk: 40,
    maxAtk: 50,
    archetypes: [
      {
        slug: "penjaga-anubis",
        name: "Penjaga Anubis",
        titleJp: "冥界の番人",
        accentColor: 0xd946ef,
        secondaryColor: 0x4a044e,
      },
      {
        slug: "naga-demios",
        name: "Naga Demios",
        titleJp: "闇龍デミオス",
        accentColor: 0xfbbf24,
        secondaryColor: 0x78350f,
      },
      {
        slug: "titan-angin",
        name: "Titan Angin",
        titleJp: "風の巨人",
        accentColor: 0xa855f7,
        secondaryColor: 0x3b0764,
      },
    ],
  },
};

export function getMonsterForEncounter(
  jlptLevel: JlptLevel,
  stage: number,
  checkpoint: number,
  encounterIndex: number,
): MonsterSpec {
  const pool = MONSTER_POOLS[jlptLevel];
  const safeStage = Math.max(1, Math.floor(stage));
  const safeCheckpoint = Math.max(0, Math.floor(checkpoint));
  const safeEncounter = Math.max(0, Math.floor(encounterIndex));

  const archetypeIndex =
    (safeCheckpoint + safeEncounter) % pool.archetypes.length;
  const archetype = pool.archetypes[archetypeIndex] ?? pool.archetypes[0];

  const progressFactor = Math.min(
    1,
    (safeStage - 1) * 0.25 +
      (safeCheckpoint % CHECKPOINTS_PER_STAGE) * 0.15 +
      Math.min(2, safeEncounter) * 0.2,
  );

  const maxHp = Math.round(
    pool.minHp + (pool.maxHp - pool.minHp) * progressFactor,
  );
  const atk = Math.round(
    pool.minAtk + (pool.maxAtk - pool.minAtk) * progressFactor,
  );

  return {
    id: `${jlptLevel.toLowerCase()}-s${safeStage}-cp${safeCheckpoint}-m${safeEncounter}`,
    slug: archetype.slug,
    name: archetype.name,
    titleJp: archetype.titleJp,
    jlptLevel,
    maxHp,
    atk,
    accentColor: archetype.accentColor,
    secondaryColor: archetype.secondaryColor,
    isBoss: false,
  };
}

const BOSS_POOLS: Record<JlptLevel, MonsterArchetype> = {
  N5: {
    slug: "minotaur-ganas",
    name: "Minotaur Ganas",
    titleJp: "猛牛の鬼",
    accentColor: 0xe11d48,
    secondaryColor: 0x4c0519,
  },
  N4: {
    slug: "garuda-es",
    name: "Garuda Es",
    titleJp: "氷の怪鳥",
    accentColor: 0x38bdf8,
    secondaryColor: 0x1e1b4b,
  },
  N3: {
    slug: "phoenix-api",
    name: "Phoenix Api",
    titleJp: "不死鳥・鳳凰",
    accentColor: 0xf59e0b,
    secondaryColor: 0x581c87,
  },
  N2: {
    slug: "panglima-bertaring",
    name: "Panglima Bertaring",
    titleJp: "牙の戦神",
    accentColor: 0xf43f5e,
    secondaryColor: 0x1e1b4b,
  },
  N1: {
    slug: "naga-agung-tiamat",
    name: "Naga Agung Tiamat",
    titleJp: "至高の龍神",
    accentColor: 0xd946ef,
    secondaryColor: 0x3b0764,
  },
};

export function getBossForStage(
  jlptLevel: JlptLevel,
  stage: number,
): MonsterSpec {
  const safeStage = Math.max(1, Math.floor(stage));
  const archetype = BOSS_POOLS[jlptLevel];
  const base = getMonsterForEncounter(
    jlptLevel,
    safeStage,
    CHECKPOINTS_PER_STAGE - 1,
    2,
  );

  return {
    id: `${jlptLevel.toLowerCase()}-s${safeStage}-boss`,
    slug: archetype.slug,
    name: archetype.name,
    titleJp: archetype.titleJp,
    jlptLevel,
    maxHp: base.maxHp * 3,
    atk: Math.round(base.atk * 1.15),
    accentColor: archetype.accentColor,
    secondaryColor: archetype.secondaryColor,
    isBoss: true,
  };
}
