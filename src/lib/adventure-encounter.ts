import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { type AdventureEncounter, adventureEncounters, db } from "@/db";
import type { JlptLevel, QuestionDifficulty } from "@/db/schema";
import { isBossCheckpointSegment } from "./combat";

export type ActiveSkillBuffType = "yuki_extra_time" | "fist_guard_break";

export interface ActiveSkillBuff {
  type: ActiveSkillBuffType;
  remainingTurns: number;
  extraTimeSec?: number;
  damageReductionRatio?: number;
}

export function parseActiveSkillBuff(
  raw: string | null | undefined,
): ActiveSkillBuff | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    if (obj.type !== "yuki_extra_time" && obj.type !== "fist_guard_break") {
      return null;
    }
    const remainingTurns =
      typeof obj.remainingTurns === "number" &&
      Number.isFinite(obj.remainingTurns)
        ? Math.max(0, Math.floor(obj.remainingTurns))
        : 0;
    if (remainingTurns <= 0) return null;
    const buff: ActiveSkillBuff = {
      type: obj.type,
      remainingTurns,
    };
    if (
      typeof obj.extraTimeSec === "number" &&
      Number.isFinite(obj.extraTimeSec) &&
      obj.extraTimeSec > 0
    ) {
      buff.extraTimeSec = Math.round(obj.extraTimeSec);
    }
    if (
      typeof obj.damageReductionRatio === "number" &&
      Number.isFinite(obj.damageReductionRatio) &&
      obj.damageReductionRatio > 0 &&
      obj.damageReductionRatio < 1
    ) {
      buff.damageReductionRatio = obj.damageReductionRatio;
    }
    return buff;
  } catch {
    return null;
  }
}

export const ENCOUNTER_BIT_NORMAL_0 = 1 << 0;
export const ENCOUNTER_BIT_NORMAL_1 = 1 << 1;
export const ENCOUNTER_BIT_NORMAL_2 = 1 << 2;
export const ENCOUNTER_BIT_AMBUSH = 1 << 3;
export const ALL_NORMAL_MONSTERS_MASK =
  ENCOUNTER_BIT_NORMAL_0 | ENCOUNTER_BIT_NORMAL_1 | ENCOUNTER_BIT_NORMAL_2;

export function clampEncounterIndex(index: number): 0 | 1 | 2 {
  if (!Number.isFinite(index) || index <= 0) return 0;
  if (index >= 2) return 2;
  return 1;
}

export function buildEncounterKey(params: {
  difficulty: QuestionDifficulty;
  encounterIndex?: number;
  isAmbush?: boolean;
}): string {
  if (params.difficulty === "shortcut") return "shortcut";
  if (params.difficulty === "boss" || params.difficulty === "boss_rage") {
    return "boss";
  }
  if (params.isAmbush) return "ambush";
  return `normal:${clampEncounterIndex(params.encounterIndex ?? 0)}`;
}

export function getEncounterSlotBit(encounterKey: string): number {
  switch (encounterKey) {
    case "normal:0":
      return ENCOUNTER_BIT_NORMAL_0;
    case "normal:1":
      return ENCOUNTER_BIT_NORMAL_1;
    case "normal:2":
      return ENCOUNTER_BIT_NORMAL_2;
    case "ambush":
      return ENCOUNTER_BIT_AMBUSH;
    default:
      return 0;
  }
}

export function isSegmentMonstersCleared(
  state: Pick<AdventureEncounter, "defeatedSlotsMask" | "shortcutCleared">,
): boolean {
  const allThree =
    (state.defeatedSlotsMask & ALL_NORMAL_MONSTERS_MASK) ===
    ALL_NORMAL_MONSTERS_MASK;
  const shortcutPath =
    state.shortcutCleared &&
    (state.defeatedSlotsMask & ENCOUNTER_BIT_NORMAL_0) ===
      ENCOUNTER_BIT_NORMAL_0;
  return allThree || shortcutPath;
}

export function canAttemptShortcut(
  state: Pick<AdventureEncounter, "defeatedSlotsMask" | "shortcutAttempted">,
): boolean {
  return (
    !state.shortcutAttempted &&
    (state.defeatedSlotsMask & ENCOUNTER_BIT_NORMAL_0) ===
      ENCOUNTER_BIT_NORMAL_0
  );
}

export function canStartBossEncounter(
  state: Pick<AdventureEncounter, "defeatedSlotsMask" | "shortcutCleared">,
  lastCheckpoint: number,
): boolean {
  return (
    isBossCheckpointSegment(lastCheckpoint) && isSegmentMonstersCleared(state)
  );
}

export function canReachRegularCheckpoint(
  state: Pick<AdventureEncounter, "defeatedSlotsMask" | "shortcutCleared">,
  lastCheckpoint: number,
): boolean {
  return (
    !isBossCheckpointSegment(lastCheckpoint) && isSegmentMonstersCleared(state)
  );
}

export function canClearBossStage(
  state: Pick<AdventureEncounter, "bossDefeated">,
  lastCheckpoint: number,
): boolean {
  return isBossCheckpointSegment(lastCheckpoint) && state.bossDefeated;
}

type DbOrTx = Pick<typeof db, "select" | "insert" | "update">;

export async function getOrInitEncounterState(
  characterId: string,
  jlptLevel: JlptLevel,
  checkpointNumber: number,
  database: DbOrTx = db,
  nowMs = Date.now(),
): Promise<AdventureEncounter> {
  const [existing] = await database
    .select()
    .from(adventureEncounters)
    .where(
      and(
        eq(adventureEncounters.characterId, characterId),
        eq(adventureEncounters.jlptLevel, jlptLevel),
      ),
    )
    .limit(1);

  if (existing && existing.checkpointNumber === checkpointNumber) {
    return existing;
  }

  const fresh = {
    checkpointNumber,
    activeChallengeId: null,
    activeEncounterKey: null,
    monsterHp: null,
    monsterMaxHp: null,
    defeatedSlotsMask: 0,
    shortcutAttempted: false,
    shortcutCleared: false,
    ambushPending: false,
    bossDefeated: false,
    bossRageCountUsed: 0,
    turnsSinceLastRage: 0,
    monstersDefeatedInSegment: 0,
    questionsCorrectInSegment: 0,
    questionsWrongInSegment: 0,
    spiritGauge: existing?.spiritGauge ?? 0,
    activeSkillBuffJson: existing?.activeSkillBuffJson ?? null,
    updatedAt: nowMs,
  };

  if (existing) {
    const [resetRow] = await database
      .update(adventureEncounters)
      .set(fresh)
      .where(eq(adventureEncounters.id, existing.id))
      .returning();
    if (resetRow) return resetRow;
  }

  const id = `enc-${randomUUID()}`;
  const [inserted] = await database
    .insert(adventureEncounters)
    .values({
      id,
      characterId,
      jlptLevel,
      ...fresh,
    })
    .onConflictDoUpdate({
      target: [adventureEncounters.characterId, adventureEncounters.jlptLevel],
      set: fresh,
    })
    .returning();

  if (inserted) return inserted;
  return {
    id,
    characterId,
    jlptLevel,
    ...fresh,
  };
}

export async function resetEncounterState(
  characterId: string,
  jlptLevel: JlptLevel,
  nextCheckpointNumber: number,
  database: DbOrTx = db,
  nowMs = Date.now(),
  options?: { resetSpiritGauge?: boolean },
): Promise<{ spiritGauge: number; activeSkillBuffJson: string | null }> {
  const shouldResetSpirit = options?.resetSpiritGauge ?? false;

  let preservedSpirit = 0;
  let preservedBuff: string | null = null;
  if (!shouldResetSpirit) {
    const [existing] = await database
      .select({
        spiritGauge: adventureEncounters.spiritGauge,
        activeSkillBuffJson: adventureEncounters.activeSkillBuffJson,
      })
      .from(adventureEncounters)
      .where(
        and(
          eq(adventureEncounters.characterId, characterId),
          eq(adventureEncounters.jlptLevel, jlptLevel),
        ),
      )
      .limit(1);
    preservedSpirit = existing?.spiritGauge ?? 0;
    preservedBuff = existing?.activeSkillBuffJson ?? null;
  }

  const fresh = {
    checkpointNumber: nextCheckpointNumber,
    activeChallengeId: null,
    activeEncounterKey: null,
    monsterHp: null,
    monsterMaxHp: null,
    defeatedSlotsMask: 0,
    shortcutAttempted: false,
    shortcutCleared: false,
    ambushPending: false,
    bossDefeated: false,
    bossRageCountUsed: 0,
    turnsSinceLastRage: 0,
    monstersDefeatedInSegment: 0,
    questionsCorrectInSegment: 0,
    questionsWrongInSegment: 0,
    spiritGauge: shouldResetSpirit ? 0 : preservedSpirit,
    activeSkillBuffJson: shouldResetSpirit ? null : preservedBuff,
    updatedAt: nowMs,
  };

  await database
    .insert(adventureEncounters)
    .values({
      id: `enc-${randomUUID()}`,
      characterId,
      jlptLevel,
      ...fresh,
    })
    .onConflictDoUpdate({
      target: [adventureEncounters.characterId, adventureEncounters.jlptLevel],
      set: fresh,
    });

  return {
    spiritGauge: fresh.spiritGauge,
    activeSkillBuffJson: fresh.activeSkillBuffJson,
  };
}
