import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  characters,
  db,
  learningHistory,
  questions,
  stageProgress,
} from "@/db";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { verifyChallengeToken } from "@/lib/challenge-token";
import {
  calculateExpAndLevelUp,
  calculateMonsterDamage,
  calculatePlayerDamage,
  calculateSrsNextReview,
  clampTimeRatio,
  EXP_REWARDS,
  getMonsterForEncounter,
  getQuestionTimeLimitSec,
} from "@/lib/combat";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { submitAnswerSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "Format JSON tidak valid.");
  }

  const parsed = submitAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload jawaban tidak valid.",
    );
  }

  const data = parsed.data;
  const character = auth.character;

  const [[question], [stage]] = await Promise.all([
    db
      .select()
      .from(questions)
      .where(eq(questions.id, data.questionId))
      .limit(1),
    db
      .select()
      .from(stageProgress)
      .where(
        and(
          eq(stageProgress.characterId, character.id),
          eq(stageProgress.jlptLevel, data.jlptLevel),
        ),
      )
      .limit(1),
  ]);

  if (!question) {
    return apiError(404, "NOT_FOUND", "Soal tidak ditemukan.");
  }
  if (!stage) {
    return apiError(404, "NOT_FOUND", "Progres zona JLPT tidak ditemukan.");
  }

  const timeLimitSec = getQuestionTimeLimitSec(
    question.jlptLevel,
    question.category,
    data.difficulty,
  );
  const timeLimitMs = timeLimitSec * 1000;

  let effectiveElapsedMs = data.elapsedMs;
  if (data.challengeToken) {
    const tokenResult = verifyChallengeToken(data.challengeToken, {
      characterId: character.id,
      questionId: question.id,
    });
    if (tokenResult.valid) {
      // Beri toleransi latensi 400ms agar jawaban cepat asli tetap dapat Critical Hit
      effectiveElapsedMs = Math.max(
        data.elapsedMs,
        Math.max(0, tokenResult.elapsedMs - 400),
      );
    }
  }

  const remainingTimeRatio = clampTimeRatio(
    1 - effectiveElapsedMs / timeLimitMs,
  );

  const monster = getMonsterForEncounter(
    data.jlptLevel,
    stage.currentStage,
    stage.lastCheckpoint,
    data.encounterIndex,
  );

  const isCorrect =
    !data.isTimeout &&
    data.selectedIndex !== null &&
    data.selectedIndex === question.correctIndex;

  let damageDealt = 0;
  let damageTaken = 0;
  let isCritical = false;
  let expGained = 0;
  let monsterDefeated = false;
  let monsterHpAfter = Math.min(
    monster.maxHp,
    Math.max(1, data.monsterRemainingHp ?? monster.maxHp),
  );
  let leveledUp = false;
  let levelsGained = 0;
  let isGameOver = false;

  let nextLevel = character.level;
  let nextExp = character.exp;
  let nextMaxHp = character.maxHp;
  let nextAtk = character.atk;
  let nextDef = character.def;
  let nextStageHp = stage.currentHp;

  if (isCorrect) {
    const atkResult = calculatePlayerDamage(character.atk, remainingTimeRatio);
    damageDealt = atkResult.damage;
    isCritical = atkResult.isCritical;

    if (data.difficulty === "shortcut") {
      monsterHpAfter = 0;
      monsterDefeated = false;
      expGained = EXP_REWARDS.shortcut;
    } else {
      monsterHpAfter = Math.max(0, monsterHpAfter - damageDealt);
      monsterDefeated = monsterHpAfter <= 0;
      const baseExp =
        data.difficulty === "boss" ? EXP_REWARDS.boss : EXP_REWARDS.normal;
      expGained =
        baseExp + (monsterDefeated ? EXP_REWARDS.monsterDefeatBonus : 0);
    }

    const levelResult = calculateExpAndLevelUp(
      {
        level: character.level,
        exp: character.exp,
        maxHp: character.maxHp,
        atk: character.atk,
        def: character.def,
      },
      stage.currentHp,
      expGained,
    );

    nextLevel = levelResult.level;
    nextExp = levelResult.exp;
    nextMaxHp = levelResult.maxHp;
    nextAtk = levelResult.atk;
    nextDef = levelResult.def;
    nextStageHp = levelResult.currentHp;
    leveledUp = levelResult.leveledUp;
    levelsGained = levelResult.levelsGained;
  } else {
    damageTaken = calculateMonsterDamage(monster.atk, character.def, {
      isShortcutFail: data.difficulty === "shortcut",
    });
    nextStageHp = Math.max(0, stage.currentHp - damageTaken);
    isGameOver = nextStageHp <= 0;
  }

  const now = Date.now();

  const updatedCharacter = await db.transaction(async (tx) => {
    const [charRow] = await tx
      .update(characters)
      .set({
        level: nextLevel,
        exp: nextExp,
        maxHp: nextMaxHp,
        atk: nextAtk,
        def: nextDef,
        lastPlayedJlpt: data.jlptLevel,
        updatedAt: now,
      })
      .where(eq(characters.id, character.id))
      .returning();

    await tx
      .update(stageProgress)
      .set({
        currentHp: nextStageHp,
        updatedAt: now,
      })
      .where(eq(stageProgress.id, stage.id));

    const [existingHistory] = await tx
      .select()
      .from(learningHistory)
      .where(
        and(
          eq(learningHistory.characterId, character.id),
          eq(learningHistory.questionId, question.id),
        ),
      )
      .limit(1);

    const srs = calculateSrsNextReview(
      now,
      existingHistory?.masteryScore ?? 0,
      isCorrect,
    );

    if (existingHistory) {
      await tx
        .update(learningHistory)
        .set({
          correctCount: existingHistory.correctCount + (isCorrect ? 1 : 0),
          wrongCount: existingHistory.wrongCount + (isCorrect ? 0 : 1),
          masteryScore: srs.masteryScore,
          nextReviewAt: srs.nextReviewAt,
          lastAnsweredAt: now,
        })
        .where(eq(learningHistory.id, existingHistory.id));
    } else {
      await tx.insert(learningHistory).values({
        id: `lh-${randomUUID()}`,
        characterId: character.id,
        questionId: question.id,
        correctCount: isCorrect ? 1 : 0,
        wrongCount: isCorrect ? 0 : 1,
        masteryScore: srs.masteryScore,
        nextReviewAt: srs.nextReviewAt,
        lastAnsweredAt: now,
      });
    }

    return charRow;
  });

  return NextResponse.json({
    isCorrect,
    isTimeout: data.isTimeout,
    correctIndex: question.correctIndex,
    explanation: question.explanation,
    damageDealt,
    damageTaken,
    isCritical,
    expGained,
    monsterDefeated,
    monsterHpAfter,
    leveledUp,
    levelsGained,
    isGameOver,
    updatedCharacter: updatedCharacter ?? {
      ...character,
      level: nextLevel,
      exp: nextExp,
      maxHp: nextMaxHp,
      atk: nextAtk,
      def: nextDef,
      lastPlayedJlpt: data.jlptLevel,
    },
    updatedStageHp: nextStageHp,
  });
}
