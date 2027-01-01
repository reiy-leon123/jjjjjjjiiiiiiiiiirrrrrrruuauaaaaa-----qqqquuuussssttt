import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { characters, db, type HeroId, JLPT_LEVELS, stageProgress } from "@/db";
import type { CharacterGender, StudyMode } from "@/db/schema";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { getHeroGender, resolveHeroId } from "@/lib/assets";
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
    return noStoreJson({
      character: null,
      stageProgress: [],
      dojoSummary,
    });
  }

  const [stages, dojoSummary] = await Promise.all([
    db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.characterId, character.id))
      .limit(10),
    getDojoSummary(character.id),
  ]);

  return noStoreJson({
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

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = createCharacterSchema.safeParse(bodyResult.data);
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

      const heroId =
        parsed.data.heroId ?? resolveHeroId(undefined, parsed.data.gender);
      const gender = getHeroGender(heroId);

      const newCharacter = {
        id: characterId,
        userId: authResult.user.id,
        name: parsed.data.name,
        heroId,
        gender,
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

    return noStoreJson(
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

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = updateCharacterPreferencesSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Preferensi karakter tidak valid.",
    );
  }

  const updates: {
    preferredStudyMode?: StudyMode;
    heroId?: HeroId;
    gender?: CharacterGender;
    name?: string;
    onboardingGoalDone?: boolean;
    onboardingHubTourDone?: boolean;
    onboardingCombatTipDone?: boolean;
    updatedAt: number;
  } = { updatedAt: Date.now() };

  if (parsed.data.preferredStudyMode !== undefined) {
    updates.preferredStudyMode = parsed.data.preferredStudyMode;
  }
  if (parsed.data.heroId !== undefined) {
    updates.heroId = parsed.data.heroId;
    updates.gender = getHeroGender(parsed.data.heroId);
  } else if (parsed.data.gender !== undefined) {
    updates.gender = parsed.data.gender;
    updates.heroId = resolveHeroId(undefined, parsed.data.gender);
  }
  if (parsed.data.name !== undefined) {
    updates.name = parsed.data.name;
  }
  if (parsed.data.onboardingGoalDone !== undefined) {
    updates.onboardingGoalDone = parsed.data.onboardingGoalDone;
  }
  if (parsed.data.onboardingHubTourDone !== undefined) {
    updates.onboardingHubTourDone = parsed.data.onboardingHubTourDone;
  }
  if (parsed.data.onboardingCombatTipDone !== undefined) {
    updates.onboardingCombatTipDone = parsed.data.onboardingCombatTipDone;
  }

  const [updated] = await db
    .update(characters)
    .set(updates)
    .where(eq(characters.id, auth.character.id))
    .returning();

  return noStoreJson({
    character: updated ?? {
      ...auth.character,
      ...updates,
    },
  });
}
