import type {
  HeroId,
  JlptLevel,
  QuestionCategory,
  QuestionDifficulty,
  QuestionFormat,
} from "@/db/schema";

export const CRITICAL_TIME_RATIO_THRESHOLD = 0.7;
export const CHECKPOINTS_PER_STAGE = 3;
export const STAGES_PER_BOSS_CYCLE = 5;
export const BOSS_RAGE_HP_RATIO = 0.5;
export const BOSS_RAGE_MAX_PER_FIGHT = 2;
export const BOSS_RAGE_COOLDOWN_TURNS = 2;
export const BOSS_RAGE_HEAL_CAP_RATIO = 0.75;
export const BOSS_RAGE_PLAYER_DMG_CAP_RATIO = 0.4;

export type MonsterTier = "normal" | "captain" | "mini_boss" | "mega_boss";
export type StageEnderTier = Exclude<MonsterTier, "normal">;
export type StageDifficultyKey =
  "pemula" | "standar" | "sulit" | "ahli" | "master";

export interface StageDifficultyProfile {
  stage: number;
  tierNumber: number;
  tierKey: StageDifficultyKey;
  label: string;
  badgeClass: string;
  timerDeltaSec: number;
  hpScaleMultiplier: number;
  maxBossRageCount: number;
  stageEnderTier: StageEnderTier;
  cycleNumber: number;
  stageInCycle: number;
}

export const EXP_REWARDS = {
  normal: 15,
  shortcut: 25,
  captain: 30,
  miniBoss: 35,
  boss: 45,
  bossRage: 65,
  monsterDefeatBonus: 20,
  megaBossDefeatBonus: 35,
} as const;

export const COIN_REWARDS = {
  normalDefeat: 10,
  shortcutSuccess: 25,
  captainDefeat: 60,
  miniBossDefeat: 80,
  ambushMiniBossDefeat: 50,
  bossDefeat: 150,
  bossRageBreakBonus: 25,
} as const;

export function getStageEnderTier(stage: number): StageEnderTier {
  const safeStage = Math.max(1, Math.floor(stage));
  const rem = safeStage % STAGES_PER_BOSS_CYCLE;
  if (rem === 0) return "mega_boss";
  if (rem === 4) return "captain";
  return "mini_boss";
}

export function getStageDifficultyProfile(
  stage: number,
): StageDifficultyProfile {
  const safeStage = Math.max(1, Math.floor(stage));
  const cycleNumber = Math.ceil(safeStage / STAGES_PER_BOSS_CYCLE);
  const stageInCycle = ((safeStage - 1) % STAGES_PER_BOSS_CYCLE) + 1;
  const stageEnderTier = getStageEnderTier(safeStage);
  const hpScaleMultiplier = Number(
    (1 + Math.min(2.5, (safeStage - 1) * 0.08)).toFixed(2),
  );
  const maxBossRageCount = safeStage >= 10 ? 3 : BOSS_RAGE_MAX_PER_FIGHT;

  if (safeStage <= 2) {
    return {
      stage: safeStage,
      tierNumber: 1,
      tierKey: "pemula",
      label: "Pemula",
      badgeClass: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300",
      timerDeltaSec: 2,
      hpScaleMultiplier,
      maxBossRageCount,
      stageEnderTier,
      cycleNumber,
      stageInCycle,
    };
  }
  if (safeStage <= 5) {
    return {
      stage: safeStage,
      tierNumber: 2,
      tierKey: "standar",
      label: "Standar",
      badgeClass: "border-sky-400/45 bg-sky-500/15 text-sky-300",
      timerDeltaSec: 0,
      hpScaleMultiplier,
      maxBossRageCount,
      stageEnderTier,
      cycleNumber,
      stageInCycle,
    };
  }
  if (safeStage <= 10) {
    return {
      stage: safeStage,
      tierNumber: 3,
      tierKey: "sulit",
      label: "Sulit",
      badgeClass: "border-amber-400/45 bg-amber-500/15 text-amber-300",
      timerDeltaSec: -1,
      hpScaleMultiplier,
      maxBossRageCount,
      stageEnderTier,
      cycleNumber,
      stageInCycle,
    };
  }
  if (safeStage <= 15) {
    return {
      stage: safeStage,
      tierNumber: 4,
      tierKey: "ahli",
      label: "Ahli",
      badgeClass: "border-rose-400/45 bg-rose-500/15 text-rose-300",
      timerDeltaSec: -2,
      hpScaleMultiplier,
      maxBossRageCount,
      stageEnderTier,
      cycleNumber,
      stageInCycle,
    };
  }
  return {
    stage: safeStage,
    tierNumber: 5,
    tierKey: "master",
    label: "Master",
    badgeClass: "border-purple-400/50 bg-purple-500/20 text-purple-200",
    timerDeltaSec: -2,
    hpScaleMultiplier,
    maxBossRageCount,
    stageEnderTier,
    cycleNumber,
    stageInCycle,
  };
}

export function getHighestUnlockedStage(highestCheckpoint: number): number {
  const safeCp = Math.max(0, Math.floor(highestCheckpoint));
  return Math.floor(safeCp / CHECKPOINTS_PER_STAGE) + 1;
}

export function isBossCheckpointSegment(currentCheckpoint: number): boolean {
  const safeCheckpoint = Math.max(0, Math.floor(currentCheckpoint));
  return (safeCheckpoint + 1) % CHECKPOINTS_PER_STAGE === 0;
}

export function calculateCoinReward(
  difficulty: QuestionDifficulty,
  isCorrect: boolean,
  monsterDefeated: boolean,
  options?: { monsterTier?: MonsterTier; isAmbush?: boolean },
): number {
  if (!isCorrect) return 0;
  if (difficulty === "shortcut") return COIN_REWARDS.shortcutSuccess;
  if (difficulty === "boss_rage") {
    return (
      COIN_REWARDS.bossRageBreakBonus +
      (monsterDefeated ? COIN_REWARDS.bossDefeat : 0)
    );
  }
  if (!monsterDefeated) return 0;
  if (options?.isAmbush) return COIN_REWARDS.ambushMiniBossDefeat;
  if (options?.monsterTier === "captain") return COIN_REWARDS.captainDefeat;
  if (options?.monsterTier === "mini_boss") return COIN_REWARDS.miniBossDefeat;
  if (options?.monsterTier === "mega_boss" || difficulty === "boss") {
    return COIN_REWARDS.bossDefeat;
  }
  return COIN_REWARDS.normalDefeat;
}

export function expToNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return safeLevel * 50;
}

export function getBossRageTimeLimitSec(
  jlptLevel: JlptLevel,
  textLength: number,
  questionFormat: QuestionFormat = "mcq",
  stage?: number,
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
  const stageDelta =
    stage !== undefined
      ? Math.min(0, getStageDifficultyProfile(stage).timerDeltaSec)
      : 0;
  return Math.min(
    35,
    Math.max(
      18,
      baseByLevel[jlptLevel] + lengthBonus + formatBonus + stageDelta,
    ),
  );
}

export function getQuestionTimeLimitSec(
  jlptLevel: JlptLevel,
  category: QuestionCategory,
  difficulty: QuestionDifficulty,
  options?: {
    textLength?: number;
    questionFormat?: QuestionFormat;
    stage?: number;
  },
): number {
  if (difficulty === "boss_rage") {
    return getBossRageTimeLimitSec(
      jlptLevel,
      options?.textLength ?? 30,
      options?.questionFormat ?? "mcq",
      options?.stage,
    );
  }
  if (difficulty === "shortcut") return 8;

  const stageDelta =
    options?.stage !== undefined
      ? getStageDifficultyProfile(options.stage).timerDeltaSec
      : 0;

  if (difficulty === "boss") {
    return Math.max(9, 12 + stageDelta);
  }
  if (category === "kanji" && (jlptLevel === "N2" || jlptLevel === "N1")) {
    return Math.max(9, 12 + stageDelta);
  }
  return Math.max(7, 10 + stageDelta);
}

export function shouldTriggerBossRage(params: {
  isBoss: boolean;
  canRage?: boolean;
  monsterHp: number;
  monsterMaxHp: number;
  rageCountUsed: number;
  turnsSinceLastRage: number;
  maxRageCount?: number;
}): boolean {
  if (!params.isBoss) return false;
  if (params.canRage === false) return false;
  if (params.monsterHp <= 0 || params.monsterMaxHp <= 0) return false;
  const maxRage = params.maxRageCount ?? BOSS_RAGE_MAX_PER_FIGHT;
  if (params.rageCountUsed >= maxRage) return false;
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
  let def = Math.max(1, Math.floor(stats.def));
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
  tier: MonsterTier;
  spriteIndex: number;
  isBoss: boolean;
  canRage: boolean;
  isAmbush?: boolean;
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

const MINI_BOSS_POOLS: Record<
  JlptLevel,
  readonly [MonsterArchetype, MonsterArchetype, MonsterArchetype]
> = {
  N5: [
    {
      slug: "raja-tikus",
      name: "Raja Tikus Ritz",
      titleJp: "大鼠リッツ",
      accentColor: 0xf59e0b,
      secondaryColor: 0x78350f,
    },
    {
      slug: "kelelawar-malam",
      name: "Kelelawar Malam",
      titleJp: "夜闇のコウモリ",
      accentColor: 0x818cf8,
      secondaryColor: 0x1e1b4b,
    },
    {
      slug: "slime-kembar",
      name: "Slime Kembar",
      titleJp: "双子スライム",
      accentColor: 0x22d3ee,
      secondaryColor: 0x155e75,
    },
  ],
  N4: [
    {
      slug: "lamia-rawa",
      name: "Lamia Rawa",
      titleJp: "沼のラミア",
      accentColor: 0x34d399,
      secondaryColor: 0x064e3b,
    },
    {
      slug: "merak-mistis",
      name: "Merak Mistis",
      titleJp: "神秘の孔雀",
      accentColor: 0x38bdf8,
      secondaryColor: 0x1e3a8a,
    },
    {
      slug: "kobra-bambu",
      name: "Kobra Bambu",
      titleJp: "竹林の大蛇",
      accentColor: 0x2dd4bf,
      secondaryColor: 0x134e4a,
    },
  ],
  N3: [
    {
      slug: "siluman-vi",
      name: "Siluman Kabut Vi",
      titleJp: "霧の妖魔ヴィ",
      accentColor: 0xf472b6,
      secondaryColor: 0x500724,
    },
    {
      slug: "kraken-kabut",
      name: "Kraken Kabut",
      titleJp: "深霧のクラーケン",
      accentColor: 0x38bdf8,
      secondaryColor: 0x172554,
    },
    {
      slug: "lamia-kuil",
      name: "Lamia Kuil",
      titleJp: "古寺の蛇姫",
      accentColor: 0xfb923c,
      secondaryColor: 0x7c2d12,
    },
  ],
  N2: [
    {
      slug: "naga-mekanik",
      name: "Naga Mekanik Gearex",
      titleJp: "歯車龍ギアレクス",
      accentColor: 0xfbbf24,
      secondaryColor: 0x451a03,
    },
    {
      slug: "lamia-kastel",
      name: "Lamia Kastel",
      titleJp: "城砦の蛇姫",
      accentColor: 0xf43f5e,
      secondaryColor: 0x4c0519,
    },
    {
      slug: "iblis-senja",
      name: "Iblis Senja",
      titleJp: "黄昏の魔姫",
      accentColor: 0xe11d48,
      secondaryColor: 0x500724,
    },
  ],
  N1: [
    {
      slug: "paus-waktu",
      name: "Paus Waktu Khronos",
      titleJp: "時空鯨クロノス",
      accentColor: 0x818cf8,
      secondaryColor: 0x1e1b4b,
    },
    {
      slug: "dewi-surya",
      name: "Dewi Surya",
      titleJp: "太陽の女神",
      accentColor: 0xfbbf24,
      secondaryColor: 0x78350f,
    },
    {
      slug: "pengawas-kosmik",
      name: "Pengawas Kosmik",
      titleJp: "深淵の監視者",
      accentColor: 0xd946ef,
      secondaryColor: 0x3b0764,
    },
  ],
};

const CAPTAIN_POOLS: Record<JlptLevel, MonsterArchetype> = {
  N5: {
    slug: "kapten-kobra-desa",
    name: "Kapten Kobra",
    titleJp: "毒蛇の隊長",
    accentColor: 0x34d399,
    secondaryColor: 0x064e3b,
  },
  N4: {
    slug: "kapten-arriette",
    name: "Kapten Arriette",
    titleJp: "森の騎士アリエット",
    accentColor: 0x38bdf8,
    secondaryColor: 0x1e3a8a,
  },
  N3: {
    slug: "kapten-golem-emas",
    name: "Kapten Golem Emas",
    titleJp: "黄金の石兵長",
    accentColor: 0xfbbf24,
    secondaryColor: 0x78350f,
  },
  N2: {
    slug: "kapten-golem-besi",
    name: "Kapten Golem Besi",
    titleJp: "黒鉄の石兵長",
    accentColor: 0x94a3b8,
    secondaryColor: 0x1e293b,
  },
  N1: {
    slug: "kapten-jupiter",
    name: "Kapten Petir Jupiter",
    titleJp: "雷撃将ジュピター",
    accentColor: 0xc084fc,
    secondaryColor: 0x3b0764,
  },
};

const MEGA_BOSS_POOLS: Record<
  JlptLevel,
  readonly [MonsterArchetype, MonsterArchetype]
> = {
  N5: [
    {
      slug: "minotaur-ganas",
      name: "Minotaur Ganas",
      titleJp: "猛牛の鬼",
      accentColor: 0xe11d48,
      secondaryColor: 0x4c0519,
    },
    {
      slug: "leviathan-danau",
      name: "Leviathan Danau",
      titleJp: "湖の巨魚",
      accentColor: 0x0ea5e9,
      secondaryColor: 0x0c4a6e,
    },
  ],
  N4: [
    {
      slug: "garuda-es",
      name: "Garuda Es",
      titleJp: "氷の怪鳥",
      accentColor: 0x38bdf8,
      secondaryColor: 0x1e1b4b,
    },
    {
      slug: "naga-bumi",
      name: "Naga Bumi",
      titleJp: "大地の古龍",
      accentColor: 0x10b981,
      secondaryColor: 0x064e3b,
    },
  ],
  N3: [
    {
      slug: "phoenix-api",
      name: "Phoenix Api",
      titleJp: "不死鳥・鳳凰",
      accentColor: 0xf59e0b,
      secondaryColor: 0x581c87,
    },
    {
      slug: "naga-langit-quetzal",
      name: "Naga Langit Quetzal",
      titleJp: "翼蛇ケツァル",
      accentColor: 0x2dd4bf,
      secondaryColor: 0x134e4a,
    },
  ],
  N2: [
    {
      slug: "panglima-bertaring",
      name: "Panglima Bertaring",
      titleJp: "牙の戦神",
      accentColor: 0xf43f5e,
      secondaryColor: 0x1e1b4b,
    },
    {
      slug: "serafim-alfadriel",
      name: "Serafim Gelap Alfadriel",
      titleJp: "堕天使アルファドリエル",
      accentColor: 0xe11d48,
      secondaryColor: 0x3b0764,
    },
  ],
  N1: [
    {
      slug: "naga-agung-tiamat",
      name: "Naga Agung Tiamat",
      titleJp: "至高の龍神",
      accentColor: 0xd946ef,
      secondaryColor: 0x3b0764,
    },
    {
      slug: "dewa-novus",
      name: "Dewa Novus",
      titleJp: "創世神ノヴス",
      accentColor: 0xfbbf24,
      secondaryColor: 0x4a044e,
    },
  ],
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
  const diff = getStageDifficultyProfile(safeStage);

  const archetypeIndex =
    (safeCheckpoint + safeEncounter) % pool.archetypes.length;
  const archetype = pool.archetypes[archetypeIndex] ?? pool.archetypes[0];

  const progressFactor = Math.min(
    1,
    (safeStage - 1) * 0.2 +
      (safeCheckpoint % CHECKPOINTS_PER_STAGE) * 0.15 +
      Math.min(2, safeEncounter) * 0.15,
  );

  const baseHp = pool.minHp + (pool.maxHp - pool.minHp) * progressFactor;
  const maxHp = Math.round(baseHp * diff.hpScaleMultiplier);
  // Damage/ATK tetap terkunci dalam batas zona aman (tidak melesat liar di stage tinggi)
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
    tier: "normal",
    spriteIndex: archetypeIndex,
    isBoss: false,
    canRage: false,
  };
}

export function getShortcutAmbushMiniBoss(
  jlptLevel: JlptLevel,
  stage: number,
  checkpoint: number,
): MonsterSpec {
  const safeStage = Math.max(1, Math.floor(stage));
  const safeCheckpoint = Math.max(0, Math.floor(checkpoint));
  const miniPool = MINI_BOSS_POOLS[jlptLevel];
  const spriteIndex = (safeStage + safeCheckpoint) % miniPool.length;
  const archetype = miniPool[spriteIndex] ?? miniPool[0];
  const base = getMonsterForEncounter(jlptLevel, safeStage, safeCheckpoint, 1);

  return {
    id: `${jlptLevel.toLowerCase()}-s${safeStage}-cp${safeCheckpoint}-ambush`,
    slug: archetype.slug,
    name: archetype.name,
    titleJp: archetype.titleJp,
    jlptLevel,
    maxHp: Math.round(base.maxHp * 2.1),
    atk: base.atk,
    accentColor: archetype.accentColor,
    secondaryColor: archetype.secondaryColor,
    tier: "mini_boss",
    spriteIndex,
    isBoss: false,
    canRage: false,
    isAmbush: true,
  };
}

export function getStageEnderForStage(
  jlptLevel: JlptLevel,
  stage: number,
): MonsterSpec {
  const safeStage = Math.max(1, Math.floor(stage));
  const pool = MONSTER_POOLS[jlptLevel];
  const diff = getStageDifficultyProfile(safeStage);
  const base = getMonsterForEncounter(
    jlptLevel,
    safeStage,
    CHECKPOINTS_PER_STAGE - 1,
    2,
  );

  if (diff.stageEnderTier === "mega_boss") {
    const bossPool = MEGA_BOSS_POOLS[jlptLevel];
    const bossCycleIdx = Math.max(
      0,
      Math.floor(safeStage / STAGES_PER_BOSS_CYCLE) - 1,
    );
    const spriteIndex = bossCycleIdx % bossPool.length;
    const archetype = bossPool[spriteIndex] ?? bossPool[0];
    const cycleBonus = 1 + Math.min(1.0, bossCycleIdx * 0.15);

    return {
      id: `${jlptLevel.toLowerCase()}-s${safeStage}-megaboss`,
      slug: archetype.slug,
      name: archetype.name,
      titleJp: archetype.titleJp,
      jlptLevel,
      maxHp: Math.round(base.maxHp * 5.5 * cycleBonus),
      // Damage Mega Boss tetap di batas plafon zona (tidak meledak di stage tinggi)
      atk: Math.round(pool.maxAtk * 1.15),
      accentColor: archetype.accentColor,
      secondaryColor: archetype.secondaryColor,
      tier: "mega_boss",
      spriteIndex,
      isBoss: true,
      canRage: true,
    };
  }

  if (diff.stageEnderTier === "captain") {
    const archetype = CAPTAIN_POOLS[jlptLevel];
    return {
      id: `${jlptLevel.toLowerCase()}-s${safeStage}-captain`,
      slug: archetype.slug,
      name: archetype.name,
      titleJp: archetype.titleJp,
      jlptLevel,
      maxHp: Math.round(base.maxHp * 1.6),
      atk: base.atk,
      accentColor: archetype.accentColor,
      secondaryColor: archetype.secondaryColor,
      tier: "captain",
      spriteIndex: 0,
      isBoss: true,
      canRage: false,
    };
  }

  const miniPool = MINI_BOSS_POOLS[jlptLevel];
  const spriteIndex =
    (diff.stageInCycle - 1 + (diff.cycleNumber - 1)) % miniPool.length;
  const archetype = miniPool[spriteIndex] ?? miniPool[0];
  return {
    id: `${jlptLevel.toLowerCase()}-s${safeStage}-miniboss`,
    slug: archetype.slug,
    name: archetype.name,
    titleJp: archetype.titleJp,
    jlptLevel,
    maxHp: Math.round(base.maxHp * 2.5),
    atk: Math.min(pool.maxAtk, Math.round(base.atk * 1.05)),
    accentColor: archetype.accentColor,
    secondaryColor: archetype.secondaryColor,
    tier: "mini_boss",
    spriteIndex,
    isBoss: true,
    canRage: false,
  };
}

/** Alias kompatibilitas ke belakang untuk penutup Stage (Mini-Boss / Captain / Mega Boss). */
export function getBossForStage(
  jlptLevel: JlptLevel,
  stage: number,
): MonsterSpec {
  return getStageEnderForStage(jlptLevel, stage);
}

// --- Spirit Gauge (Ki) & 4 Jurus Khas Hero (Fase 8B) ---

export const SPIRIT_GAUGE_MAX = 100;
export const SKILL_WRITING_PERFECT_BONUS_COINS = 5;

export const HERO_SKILL_MULTIPLIERS: Record<HeroId, number> = {
  kenji: 2.2,
  yuki: 1.8,
  fist: 1.9,
  onmyouji: 1.75,
};

export function calculateSpiritGaugeGain(
  isCorrect: boolean,
  remainingTimeRatio: number,
): number {
  if (!isCorrect) return 0;
  const ratio = clampTimeRatio(remainingTimeRatio);
  if (ratio >= CRITICAL_TIME_RATIO_THRESHOLD) {
    // Critical Hit: +25 hingga +45 sesuai kecepatan
    const speedNorm =
      (ratio - CRITICAL_TIME_RATIO_THRESHOLD) /
      Math.max(0.001, 1 - CRITICAL_TIME_RATIO_THRESHOLD);
    return Math.round(25 + speedNorm * 20);
  }
  // Jawaban benar normal: +15 hingga +20
  const norm = ratio / Math.max(0.001, CRITICAL_TIME_RATIO_THRESHOLD);
  return Math.round(15 + norm * 5);
}

export function applySpiritGaugeGain(current: number, gain: number): number {
  const safeCurrent = Number.isFinite(current) ? current : 0;
  const safeGain = Number.isFinite(gain) ? Math.max(0, gain) : 0;
  return Math.max(
    0,
    Math.min(SPIRIT_GAUGE_MAX, Math.round(safeCurrent + safeGain)),
  );
}

export function applyGuardBreakToMonsterDamage(
  rawDamage: number,
  hasGuardBreak: boolean,
): number {
  const safeDmg = Math.max(0, Math.round(rawDamage));
  if (!hasGuardBreak || safeDmg <= 0) return safeDmg;
  return Math.max(1, Math.round(safeDmg * 0.5));
}

export type SkillTriggerMode = "writing" | "mcq";
export type SkillWritingGrade = "perfect" | "good" | "miss";

export interface HeroSkillOutcomeInput {
  heroId: HeroId;
  triggerMode: SkillTriggerMode;
  writingGrade?: SkillWritingGrade;
  usedGuide?: boolean;
  isMcqCorrect?: boolean;
  atk: number;
  weaponBonus?: number;
  def: number;
  armorBonus?: number;
  playerCurrentHp: number;
  playerMaxHp: number;
  monsterAtk: number;
}

export interface HeroSkillOutcomeResult {
  damage: number;
  isCritical: boolean;
  bonusCoins: number;
  healAmount: number;
  nextPlayerHp: number;
  counterattackDamage: number;
  isCounterattack: boolean;
  appliedSpecialEffect: boolean;
  buffToApply:
    | {
        type: "yuki_extra_time";
        remainingTurns: number;
        extraTimeSec: number;
      }
    | {
        type: "fist_guard_break";
        remainingTurns: number;
        damageReductionRatio: number;
      }
    | null;
  effectiveMultiplier: number;
}

export function calculateHeroSkillOutcome(
  input: HeroSkillOutcomeInput,
): HeroSkillOutcomeResult {
  const baseMultiplier = HERO_SKILL_MULTIPLIERS[input.heroId] ?? 1.8;
  const effectiveAtk = Math.max(
    1,
    Math.round(input.atk + (input.weaponBonus ?? 0)),
  );
  const safeMaxHp = Math.max(1, Math.floor(input.playerMaxHp));
  const safeCurHp = Math.max(
    0,
    Math.min(safeMaxHp, Math.round(input.playerCurrentHp)),
  );

  let triggerScale = 0;
  let isCritical = false;
  let bonusCoins = 0;
  let appliedSpecialEffect = false;
  let counterattackDamage = 0;
  let isCounterattack = false;

  if (input.triggerMode === "mcq") {
    if (input.isMcqCorrect) {
      triggerScale = 1.0;
      appliedSpecialEffect = true;
    } else {
      triggerScale = 0;
      appliedSpecialEffect = false;
      isCounterattack = true;
      counterattackDamage = calculateMonsterDamage(
        input.monsterAtk,
        input.def,
        {
          armorBonus: input.armorBonus,
        },
      );
    }
  } else {
    const grade = input.writingGrade ?? "miss";
    const usedGuide = Boolean(input.usedGuide);
    if (grade === "perfect") {
      if (!usedGuide) {
        triggerScale = 1.15;
        isCritical = true;
        bonusCoins = SKILL_WRITING_PERFECT_BONUS_COINS;
      } else {
        triggerScale = 0.8;
      }
      appliedSpecialEffect = true;
    } else if (grade === "good") {
      triggerScale = usedGuide ? 0.6 : 0.75;
      appliedSpecialEffect = true;
    } else {
      triggerScale = 0.3;
      appliedSpecialEffect = false;
      isCounterattack = true;
      counterattackDamage = calculateMonsterDamage(
        input.monsterAtk,
        input.def,
        {
          isShortcutFail: true,
          armorBonus: input.armorBonus,
        },
      );
    }
  }

  const effectiveMultiplier = Number(
    (baseMultiplier * triggerScale).toFixed(3),
  );
  const damage =
    triggerScale > 0
      ? Math.max(1, Math.round(effectiveAtk * effectiveMultiplier))
      : 0;

  let healAmount = 0;
  let buffToApply: HeroSkillOutcomeResult["buffToApply"] = null;

  if (appliedSpecialEffect) {
    if (input.heroId === "onmyouji") {
      const rawHeal = Math.round(safeMaxHp * 0.2);
      const capped = Math.min(safeMaxHp, safeCurHp + rawHeal);
      healAmount = Math.max(0, capped - safeCurHp);
    } else if (input.heroId === "yuki") {
      buffToApply = {
        type: "yuki_extra_time",
        remainingTurns: 1,
        extraTimeSec: 4,
      };
    } else if (input.heroId === "fist") {
      buffToApply = {
        type: "fist_guard_break",
        remainingTurns: 1,
        damageReductionRatio: 0.5,
      };
    }
  }

  const nextPlayerHp = Math.max(
    0,
    Math.min(safeMaxHp, safeCurHp + healAmount - counterattackDamage),
  );

  return {
    damage,
    isCritical,
    bonusCoins,
    healAmount,
    nextPlayerHp,
    counterattackDamage,
    isCounterattack,
    appliedSpecialEffect,
    buffToApply,
    effectiveMultiplier,
  };
}
