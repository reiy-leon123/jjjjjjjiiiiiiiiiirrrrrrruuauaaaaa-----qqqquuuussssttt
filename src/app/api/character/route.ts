import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { characters, db, JLPT_LEVELS, stageProgress } from "@/db";
import type { CharacterGender, StudyMode } from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter, requireSession } from "@/lib/auth-guard";
import {
  getCharacterByUserId,
  getDojoSummary,
  sortStageProgressByJlpt,
} from "@/lib/character-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import {
  createCharacterSchema,
  INITIAL_CHARACTER_STATS,
  updateCharacterPreferencesSchema,
} from "@/lib/validators";

function isUniqueConstraintError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return /UNIQUE constraint failed|SQLITE_CONSTRAINT/i.test(err.message);
}

export async function GET(request: Request) {
  const authResult = await requireSession(request);
  if (!authResult.ok) return authResult.response;

  const character = await getCharacterByUserId(authResult.user.id);
  if (!character) {
    const dojoSummary = await getDojoSummary(null);
    return NextResponse.json({
      character: null,
      stageProgress: [],
      dojoSummary,
    });
  }

  const [stages, dojoSummary] = await Promise.all([
    db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.characterId, character.id)),
    getDojoSummary(character.id),
  ]);

  return NextResponse.json({
    character,
    stageProgress: sortStageProgressByJlpt(stages),
    dojoSummary,
  });
}

export async function POST(request: Request) {
  const originError = assertSameOriginMutation(request);
  if (originError) return originError;

  const authResult = await requireSession(request);
  if (!authResult.ok) return authResult.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "Format body JSON tidak valid.");
  }

  const parsed = createCharacterSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return apiError(
      400,
      "VALIDATION_ERROR",
      firstIssue?.message ?? "Input karakter tidak valid.",
    );
  }

  const now = Date.now();
  const characterId = crypto.randomUUID();

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: characters.id })
        .from(characters)
        .where(eq(characters.userId, authResult.user.id))
        .limit(1);

      if (existing) {
        return { conflict: true as const };
      }

      const newCharacter = {
        id: characterId,
        userId: authResult.user.id,
        name: parsed.data.name,
        gender: parsed.data.gender,
        ...INITIAL_CHARACTER_STATS,
        createdAt: now,
        updatedAt: now,
      };

      await tx.insert(characters).values(newCharacter);

      const initialStages = JLPT_LEVELS.map((jlptLevel) => ({
        id: crypto.randomUUID(),
        characterId,
        jlptLevel,
        currentStage: 1,
        lastCheckpoint: 0,
        currentHp: INITIAL_CHARACTER_STATS.maxHp,
        highestCheckpoint: 0,
        updatedAt: now,
      }));

      await tx.insert(stageProgress).values(initialStages);

      return {
        conflict: false as const,
        character: newCharacter,
        stageProgress: initialStages,
      };
    });

    if (result.conflict) {
      return apiError(
        409,
        "CONFLICT",
        "Karakter untuk akun ini sudah pernah dibuat.",
      );
    }

    return NextResponse.json(
      {
        character: result.character,
        stageProgress: result.stageProgress,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    if (isUniqueConstraintError(err)) {
      return apiError(
        409,
        "CONFLICT",
        "Karakter untuk akun ini sudah pernah dibuat.",
      );
    }
    console.error("Gagal membuat karakter:", err);
    return apiError(
      500,
      "INTERNAL_ERROR",
      "Terjadi kesalahan saat menyimpan karakter.",
    );
  }
}

export async function PATCH(request: Request) {
  const originError = assertSameOriginMutation(request);
  if (originError) return originError;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "Format body JSON tidak valid.");
  }

  const parsed = updateCharacterPreferencesSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Preferensi karakter tidak valid.",
    );
  }

  const updates: {
    preferredStudyMode?: StudyMode;
    gender?: CharacterGender;
    name?: string;
    updatedAt: number;
  } = { updatedAt: Date.now() };

  if (parsed.data.preferredStudyMode !== undefined) {
    updates.preferredStudyMode = parsed.data.preferredStudyMode;
  }
  if (parsed.data.gender !== undefined) {
    updates.gender = parsed.data.gender;
  }
  if (parsed.data.name !== undefined) {
    updates.name = parsed.data.name;
  }

  const [updated] = await db
    .update(characters)
    .set(updates)
    .where(eq(characters.id, auth.character.id))
    .returning();

  return NextResponse.json({
    character: updated ?? {
      ...auth.character,
      ...updates,
    },
  });
}
