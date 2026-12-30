import { randomUUID } from "node:crypto";
import { and, count, desc, eq } from "drizzle-orm";
import { adventureLogs, characters, db, saveSlots, stageProgress } from "@/db";
import { resetEncounterState } from "@/lib/adventure-encounter";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { JLPT_ZONE_META } from "@/lib/assets";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import {
  createSaveSchema,
  deleteSaveSchema,
  loadSaveSchema,
} from "@/lib/validators";

const MAX_MANUAL_SAVES = 3;

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rows = await db
    .select()
    .from(saveSlots)
    .where(eq(saveSlots.characterId, auth.character.id))
    .orderBy(desc(saveSlots.savedAt))
    .limit(10);

  const autoSave = rows.find((row) => row.isAutoSave) ?? null;
  const manualSlots = rows
    .filter((row) => !row.isAutoSave)
    .slice(0, MAX_MANUAL_SAVES);

  return noStoreJson({ autoSave, manualSlots });
}

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = createSaveSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload simpan game tidak valid.",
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
  const zoneLabel = JLPT_ZONE_META[data.jlptLevel].label;
  const snapshotMetaJson = JSON.stringify({
    level: character.level,
    exp: character.exp,
    zoneLabel,
  });

  const outcome = await db.transaction(async (tx) => {
    let savedSlot: typeof saveSlots.$inferSelect | undefined;

    if (data.overwriteSlotId) {
      const [updated] = await tx
        .update(saveSlots)
        .set({
          slotName: data.slotName,
          jlptLevel: data.jlptLevel,
          stageNumber: stage.currentStage,
          checkpointNumber: stage.lastCheckpoint,
          savedHp: stage.currentHp,
          snapshotMetaJson,
          savedAt: now,
        })
        .where(
          and(
            eq(saveSlots.id, data.overwriteSlotId),
            eq(saveSlots.characterId, character.id),
            eq(saveSlots.isAutoSave, false),
          ),
        )
        .returning();

      if (!updated) {
        return { error: "NOT_FOUND" as const };
      }
      savedSlot = updated;
    } else {
      const [manualCountRow] = await tx
        .select({ value: count() })
        .from(saveSlots)
        .where(
          and(
            eq(saveSlots.characterId, character.id),
            eq(saveSlots.isAutoSave, false),
          ),
        );

      if ((manualCountRow?.value ?? 0) >= MAX_MANUAL_SAVES) {
        return { error: "LIMIT_REACHED" as const };
      }

      const [inserted] = await tx
        .insert(saveSlots)
        .values({
          id: `save-${randomUUID()}`,
          characterId: character.id,
          slotName: data.slotName,
          isAutoSave: false,
          jlptLevel: data.jlptLevel,
          stageNumber: stage.currentStage,
          checkpointNumber: stage.lastCheckpoint,
          savedHp: stage.currentHp,
          snapshotMetaJson,
          savedAt: now,
        })
        .returning();

      savedSlot = inserted;
    }

    if (data.logSession) {
      await tx.insert(adventureLogs).values({
        id: `log-${randomUUID()}`,
        characterId: character.id,
        jlptLevel: data.jlptLevel,
        startedFromCheckpoint: data.logSession.startedFromCheckpoint,
        endedAtCheckpoint: stage.lastCheckpoint,
        monstersDefeated: data.logSession.monstersDefeated,
        questionsCorrect: data.logSession.questionsCorrect,
        questionsWrong: data.logSession.questionsWrong,
        outcome: "saved",
        createdAt: now,
      });
    }

    return { error: null, slot: savedSlot };
  });

  if (outcome.error === "NOT_FOUND") {
    return apiError(404, "NOT_FOUND", "Slot simpan tidak ditemukan.");
  }
  if (outcome.error === "LIMIT_REACHED") {
    return apiError(
      409,
      "CONFLICT",
      "Maksimal 3 slot simpan manual. Timpa atau hapus salah satu slot terlebih dahulu.",
    );
  }

  return noStoreJson({ slot: outcome.slot }, { status: 201 });
}

export async function PATCH(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = loadSaveSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "ID slot simpan tidak valid.");
  }

  const character = auth.character;

  const [slot] = await db
    .select()
    .from(saveSlots)
    .where(
      and(
        eq(saveSlots.id, parsed.data.slotId),
        eq(saveSlots.characterId, character.id),
      ),
    )
    .limit(1);

  if (!slot) {
    return apiError(404, "NOT_FOUND", "Slot simpan tidak ditemukan.");
  }

  const restoredHp =
    slot.savedHp > 0
      ? Math.min(slot.savedHp, character.maxHp)
      : Math.ceil(character.maxHp * 0.5);
  const now = Date.now();

  const updatedStage = await db.transaction(async (tx) => {
    const [stage] = await tx
      .select()
      .from(stageProgress)
      .where(
        and(
          eq(stageProgress.characterId, character.id),
          eq(stageProgress.jlptLevel, slot.jlptLevel),
        ),
      )
      .limit(1);

    let nextStageRow: typeof stageProgress.$inferSelect | undefined;
    if (stage) {
      const [row] = await tx
        .update(stageProgress)
        .set({
          currentStage: slot.stageNumber,
          lastCheckpoint: slot.checkpointNumber,
          currentHp: restoredHp,
          updatedAt: now,
        })
        .where(eq(stageProgress.id, stage.id))
        .returning();
      nextStageRow = row;
    } else {
      const [row] = await tx
        .insert(stageProgress)
        .values({
          id: `sp-${randomUUID()}`,
          characterId: character.id,
          jlptLevel: slot.jlptLevel,
          currentStage: slot.stageNumber,
          lastCheckpoint: slot.checkpointNumber,
          highestCheckpoint: slot.checkpointNumber,
          currentHp: restoredHp,
          updatedAt: now,
        })
        .returning();
      nextStageRow = row;
    }

    await tx
      .update(characters)
      .set({
        lastPlayedJlpt: slot.jlptLevel,
        updatedAt: now,
      })
      .where(eq(characters.id, character.id));

    await resetEncounterState(
      character.id,
      slot.jlptLevel,
      slot.checkpointNumber,
      tx,
      now,
    );

    return nextStageRow;
  });

  return noStoreJson({
    jlptLevel: slot.jlptLevel,
    stageProgress: updatedStage,
  });
}

export async function DELETE(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = deleteSaveSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "ID slot simpan tidak valid.");
  }

  const deleted = await db
    .delete(saveSlots)
    .where(
      and(
        eq(saveSlots.id, parsed.data.slotId),
        eq(saveSlots.characterId, auth.character.id),
        eq(saveSlots.isAutoSave, false),
      ),
    )
    .returning({ id: saveSlots.id });

  if (deleted.length === 0) {
    return apiError(
      404,
      "NOT_FOUND",
      "Slot simpan manual tidak ditemukan atau tidak dapat dihapus.",
    );
  }

  return noStoreJson({ deletedId: parsed.data.slotId });
}
