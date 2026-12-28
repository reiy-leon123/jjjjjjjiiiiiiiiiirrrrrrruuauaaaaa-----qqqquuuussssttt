import type {
  JlptLevel,
  QuestionCategory,
  QuestionDifficulty,
} from "@/db/schema";

export const CRITICAL_TIME_RATIO_THRESHOLD = 0.7;
export const CHECKPOINTS_PER_STAGE = 3;

export const EXP_REWARDS = {
  normal: 15,
  shortcut: 25,
  boss: 40,
  monsterDefeatBonus: 20,
} as const;

export const COIN_REWARDS = {
  normalDefeat: 10,
  shortcutSuccess: 25,
  bossDefeat: 100,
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
  if (difficulty === "boss") {
    return monsterDefeated ? COIN_REWARDS.bossDefeat : 0;
  }
  return monsterDefeated ? COIN_REWARDS.normalDefeat : 0;
}

export function expToNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return safeLevel * 50;
}

export function getQuestionTimeLimitSec(
  jlptLevel: JlptLevel,
  category: QuestionCategory,
  difficulty: QuestionDifficulty,
): number {
  if (difficulty === "shortcut") return 8;
  if (
    difficulty === "boss" ||
    (category === "kanji" && (jlptLevel === "N2" || jlptLevel === "N1"))
  ) {
    return 12;
  }
  return 10;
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
    archetypes: [MonsterArchetype, MonsterArchetype, MonsterArchetype];
  }
> = {
  N5: {
    minHp: 30,
    maxHp: 45,
    minAtk: 12,
    maxAtk: 16,
    archetypes: [
      {
        slug: "slime-kana",
        name: "Slime Kana",
        titleJp: "仮名スライム",
        accentColor: 0x34d399,
        secondaryColor: 0x065f46,
      },
      {
        slug: "tanuki-nakal",
        name: "Tanuki Nakal",
        titleJp: "化け狸",
        accentColor: 0xf59e0b,
        secondaryColor: 0x78350f,
      },
      {
        slug: "kodama-kabut",
        name: "Kodama Kabut",
        titleJp: "木霊",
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
        slug: "kitsune-bambu",
        name: "Kitsune Bambu",
        titleJp: "竹狐",
        accentColor: 0x38bdf8,
        secondaryColor: 0x1e3a8a,
      },
      {
        slug: "kappa-sungai",
        name: "Kappa Sungai",
        titleJp: "河童",
        accentColor: 0x2dd4bf,
        secondaryColor: 0x134e4a,
      },
      {
        slug: "tengu-muda",
        name: "Tengu Muda",
        titleJp: "小天狗",
        accentColor: 0xfb7185,
        secondaryColor: 0x881337,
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
        slug: "oni-kuil",
        name: "Oni Kuil",
        titleJp: "社鬼",
        accentColor: 0xf97316,
        secondaryColor: 0x7c2d12,
      },
      {
        slug: "karakasa-kuno",
        name: "Karakasa Kuno",
        titleJp: "唐傘お化け",
        accentColor: 0xfacc15,
        secondaryColor: 0x713f12,
      },
      {
        slug: "yurei-aksara",
        name: "Yurei Aksara",
        titleJp: "文字幽霊",
        accentColor: 0xc084fc,
        secondaryColor: 0x581c87,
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
        slug: "samurai-senja",
        name: "Samurai Senja",
        titleJp: "黄昏武者",
        accentColor: 0xe11d48,
        secondaryColor: 0x4c0519,
      },
      {
        slug: "tengu-besar",
        name: "Tengu Besar",
        titleJp: "大烏天狗",
        accentColor: 0xf43f5e,
        secondaryColor: 0x500724,
      },
      {
        slug: "kuro-oni",
        name: "Kuro-Oni",
        titleJp: "黒鬼",
        accentColor: 0x94a3b8,
        secondaryColor: 0x1e293b,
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
        slug: "shogun-bayangan",
        name: "Shogun Bayangan",
        titleJp: "影将軍",
        accentColor: 0xd946ef,
        secondaryColor: 0x4a044e,
      },
      {
        slug: "ryu-kanji",
        name: "Ryu Kanji",
        titleJp: "漢字龍",
        accentColor: 0xfbbf24,
        secondaryColor: 0x78350f,
      },
      {
        slug: "daitengu-puncak",
        name: "Daitengu Puncak",
        titleJp: "頂上大天狗",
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
    slug: "oni-hiragana",
    name: "Oni Hiragana",
    titleJp: "平仮名大鬼",
    accentColor: 0xe11d48,
    secondaryColor: 0x4c0519,
  },
  N4: {
    slug: "tengu-kanji",
    name: "Tengu Kanji",
    titleJp: "漢字大天狗",
    accentColor: 0x38bdf8,
    secondaryColor: 0x1e1b4b,
  },
  N3: {
    slug: "kitsune-kyuubi",
    name: "Kitsune Sembilan Ekor",
    titleJp: "九尾の狐",
    accentColor: 0xf59e0b,
    secondaryColor: 0x581c87,
  },
  N2: {
    slug: "shogun-senja",
    name: "Shogun Senja",
    titleJp: "黄昏大将軍",
    accentColor: 0xf43f5e,
    secondaryColor: 0x1e1b4b,
  },
  N1: {
    slug: "kaisar-aruji",
    name: "Kaisar Aruji",
    titleJp: "主皇帝・龍神",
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
