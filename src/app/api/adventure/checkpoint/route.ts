import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { adventureLogs, characters, db, saveSlots, stageProgress } from "@/db";
import {
  canClearBossStage,
  canReachRegularCheckpoint,
  getOrInitEncounterState,
  parseActiveSkillBuff,
  resetEncounterState,
} from "@/lib/adventure-encounter";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { JLPT_ZONE_META } from "@/lib/assets";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import {
  CHECKPOINTS_PER_STAGE,
  calculateCheckpointHeal,
  getHighestUnlockedStage,
} from "@/lib/combat";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { getStageBriefingData } from "@/lib/stage-curriculum";
import { checkpointActionSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.adventureCheckpoint,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = checkpointActionSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload checkpoint tidak valid.",
    );
  }

  const data = parsed.data;
  const character = auth.character;

  const [stage] = await db
    .select()
    .from(stageProgress)
    .where(
      and(
        eq(stageProgress.characterId, character.id),
        eq(stageProgress.jlptLevel, data.jlptLevel),
      ),
    )
    .limit(1);

  if (!stage) {
    return apiError(404, "NOT_FOUND", "Progres zona JLPT tidak ditemukan.");
  }

  const now = Date.now();
  const encounter = await getOrInitEncounterState(
    character.id,
    data.jlptLevel,
    stage.lastCheckpoint,
    db,
    now,
  );

  if (
    data.mode === "reach" &&
    !canReachRegularCheckpoint(encounter, stage.lastCheckpoint)
  ) {
    return apiError(
      403,
      "FORBIDDEN",
      "Kalahkan monster pada segmen ini terlebih dahulu sebelum mencapai checkpoint.",
    );
  }

  if (
    data.mode === "stage_clear" &&
    !canClearBossStage(encounter, stage.lastCheckpoint)
  ) {
    return apiError(
      403,
      "FORBIDDEN",
      "Stage Clear hanya dapat dicatat setelah Boss di akhir zona dikalahkan.",
    );
  }

  if (data.mode === "respawn" && stage.currentHp > 0) {
    return apiError(
      409,
      "CONFLICT",
      "Karakter masih aktif; respawn hanya dapat dilakukan saat HP habis.",
    );
  }

  const zoneLabel = JLPT_ZONE_META[data.jlptLevel].label;

  const result = await db.transaction(async (tx) => {
    if (data.mode === "reach" || data.mode === "stage_clear") {
      const isStageClear = data.mode === "stage_clear";
      const nextCheckpoint = stage.lastCheckpoint + 1;
      const nextHighest = Math.max(stage.highestCheckpoint, nextCheckpoint);
      const nextStage = Math.floor(nextCheckpoint / CHECKPOINTS_PER_STAGE) + 1;
      const healedHp = isStageClear
        ? character.maxHp
        : calculateCheckpointHeal(stage.currentHp, character.maxHp);

      const [updatedStage] = await tx
        .update(stageProgress)
        .set({
          currentStage: nextStage,
          lastCheckpoint: nextCheckpoint,
          highestCheckpoint: nextHighest,
          currentHp: healedHp,
          updatedAt: now,
        })
        .where(eq(stageProgress.id, stage.id))
        .returning();

      const [updatedChar] = await tx
        .update(characters)
        .set({
          lastPlayedJlpt: data.jlptLevel,
          updatedAt: now,
        })
        .where(eq(characters.id, character.id))
        .returning();

      const [existingAuto] = await tx
        .select()
        .from(saveSlots)
        .where(
          and(
            eq(saveSlots.characterId, character.id),
            eq(saveSlots.isAutoSave, true),
          ),
        )
        .limit(1);

      const snapshotMetaJson = JSON.stringify({
        level: character.level,
        exp: character.exp,
        zoneLabel,
      });

      let autoSaveSlot: typeof saveSlots.$inferSelect | undefined;
      if (existingAuto) {
        const [row] = await tx
          .update(saveSlots)
          .set({
            slotName: "Auto-Save",
            jlptLevel: data.jlptLevel,
            stageNumber: nextStage,
            checkpointNumber: nextCheckpoint,
            savedHp: healedHp,
            snapshotMetaJson,
            savedAt: now,
          })
          .where(eq(saveSlots.id, existingAuto.id))
          .returning();
        autoSaveSlot = row;
      } else {
        const [row] = await tx
          .insert(saveSlots)
          .values({
            id: `save-${randomUUID()}`,
            characterId: character.id,
            slotName: "Auto-Save",
            isAutoSave: true,
            jlptLevel: data.jlptLevel,
            stageNumber: nextStage,
            checkpointNumber: nextCheckpoint,
            savedHp: healedHp,
            snapshotMetaJson,
            savedAt: now,
          })
          .returning();
        autoSaveSlot = row;
      }

      // Gunakan statistik terverifikasi server agar adventure_logs tidak bisa dipalsukan
      await tx.insert(adventureLogs).values({
        id: `log-${randomUUID()}`,
        characterId: character.id,
        jlptLevel: data.jlptLevel,
        startedFromCheckpoint: stage.lastCheckpoint,
        endedAtCheckpoint: nextCheckpoint,
        monstersDefeated: encounter.monstersDefeatedInSegment,
        questionsCorrect: encounter.questionsCorrectInSegment,
        questionsWrong: encounter.questionsWrongInSegment,
        outcome: isStageClear ? "stage_clear" : "checkpoint",
        createdAt: now,
      });

      const resetSpirit = await resetEncounterState(
        character.id,
        data.jlptLevel,
        nextCheckpoint,
        tx,
        now,
        { resetSpiritGauge: false },
      );

      return {
        stageProgress: updatedStage ?? stage,
        character: updatedChar ?? character,
        autoSaveSlot: autoSaveSlot ?? null,
        healedAmount: Math.max(0, healedHp - stage.currentHp),
        unlockedStage: isStageClear ? nextStage : undefined,
        spiritGauge: resetSpirit.spiritGauge,
        activeSkillBuff: parseActiveSkillBuff(resetSpirit.activeSkillBuffJson),
      };
    }

    if (data.mode === "respawn") {
      await tx.insert(adventureLogs).values({
        id: `log-${randomUUID()}`,
        characterId: character.id,
        jlptLevel: data.jlptLevel,
        startedFromCheckpoint: stage.lastCheckpoint,
        endedAtCheckpoint: stage.lastCheckpoint,
        monstersDefeated: encounter.monstersDefeatedInSegment,
        questionsCorrect: encounter.questionsCorrectInSegment,
        questionsWrong: encounter.questionsWrongInSegment,
        outcome: "game_over",
        createdAt: now,
      });

      const [updatedStage] = await tx
        .update(stageProgress)
        .set({
          currentHp: character.maxHp,
          updatedAt: now,
        })
        .where(eq(stageProgress.id, stage.id))
        .returning();

      await resetEncounterState(
        character.id,
        data.jlptLevel,
        stage.lastCheckpoint,
        tx,
        now,
        { resetSpiritGauge: true },
      );

      return {
        stageProgress: updatedStage ?? stage,
        character,
        autoSaveSlot: null,
        healedAmount: Math.max(0, character.maxHp - stage.currentHp),
        spiritGauge: 0,
        activeSkillBuff: null,
      };
    }

    if (data.mode === "select_stage") {
      const highestUnlockedStage = Math.max(
        stage.currentStage,
        getHighestUnlockedStage(stage.highestCheckpoint),
      );
      const targetStage = data.targetStage ?? stage.currentStage;
      if (targetStage < 1 || targetStage > highestUnlockedStage) {
        return {
          forbiddenMessage: `Stage ${targetStage} belum terbuka. Maksimal Stage ${highestUnlockedStage}.`,
        };
      }

      const targetCheckpoint = (targetStage - 1) * CHECKPOINTS_PER_STAGE;
      const [updatedStage] = await tx
        .update(stageProgress)
        .set({
          currentStage: targetStage,
          lastCheckpoint: targetCheckpoint,
          currentHp: character.maxHp,
          updatedAt: now,
        })
        .where(eq(stageProgress.id, stage.id))
        .returning();

      const [updatedChar] = await tx
        .update(characters)
        .set({
          lastPlayedJlpt: data.jlptLevel,
          updatedAt: now,
        })
        .where(eq(characters.id, character.id))
        .returning();

      await resetEncounterState(
        character.id,
        data.jlptLevel,
        targetCheckpoint,
        tx,
        now,
        { resetSpiritGauge: true },
      );

      return {
        stageProgress: updatedStage ?? stage,
        character: updatedChar ?? character,
        autoSaveSlot: null,
        healedAmount: 0,
        highestUnlockedStage,
        spiritGauge: 0,
        activeSkillBuff: null,
      };
    }

    // restart_stage
    const [updatedStage] = await tx
      .update(stageProgress)
      .set({
        currentStage: 1,
        lastCheckpoint: 0,
        currentHp: character.maxHp,
        updatedAt: now,
      })
      .where(eq(stageProgress.id, stage.id))
      .returning();

    const [updatedChar] = await tx
      .update(characters)
      .set({
        lastPlayedJlpt: data.jlptLevel,
        updatedAt: now,
      })
      .where(eq(characters.id, character.id))
      .returning();

    await resetEncounterState(character.id, data.jlptLevel, 0, tx, now, {
      resetSpiritGauge: true,
    });

    return {
      stageProgress: updatedStage ?? stage,
      character: updatedChar ?? character,
      autoSaveSlot: null,
      healedAmount: 0,
      spiritGauge: 0,
      activeSkillBuff: null,
    };
  });

  if ("forbiddenMessage" in result && result.forbiddenMessage) {
    return apiError(403, "FORBIDDEN", result.forbiddenMessage);
  }

  if (data.mode === "select_stage" && result.stageProgress) {
    const briefing = await getStageBriefingData({
      characterId: character.id,
      jlptLevel: data.jlptLevel,
      stage: result.stageProgress.currentStage,
      highestUnlockedStage:
        result.highestUnlockedStage ??
        getHighestUnlockedStage(result.stageProgress.highestCheckpoint),
    });
    return noStoreJson({ ...result, briefing });
  }

  return noStoreJson(result);
}
