import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  characters,
  db,
  learningHistory,
  questions,
  srsCards,
  stageProgress,
} from "@/db";
import type {
  LessonJlptLevel,
  QuestionFormat,
  SrsSourceType,
  StudyMode,
} from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import {
  type SealedAnswerData,
  unsealAnswerData,
  verifyChallengeToken,
} from "@/lib/challenge-token";
import {
  calculateBossRageFailure,
  calculateBossRagePlayerDamage,
  calculateBossRagePlayerHeal,
  calculateCoinReward,
  calculateExpAndLevelUp,
  calculateMonsterDamage,
  calculatePlayerDamage,
  calculateSrsNextReview,
  clampTimeRatio,
  EXP_REWARDS,
  getMonsterForEncounter,
  getQuestionTimeLimitSec,
  getShortcutAmbushMiniBoss,
  getStageEnderForStage,
  isBossCheckpointSegment,
  type MonsterSpec,
} from "@/lib/combat";
import { gradeFromAdventureAnswer, scheduleFsrsCard } from "@/lib/fsrs";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { buildCardKey } from "@/lib/question-engine";
import { getEquippedBonuses } from "@/lib/shop-service";
import { submitAnswerSchema } from "@/lib/validators";

function parseJsonStringArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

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

  const [[stage], bonuses] = await Promise.all([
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
    getEquippedBonuses(character.id),
  ]);

  if (!stage) {
    return apiError(404, "NOT_FOUND", "Progres zona JLPT tidak ditemukan.");
  }

  if (
    (data.difficulty === "boss" || data.difficulty === "boss_rage") &&
    !isBossCheckpointSegment(stage.lastCheckpoint)
  ) {
    return apiError(
      403,
      "FORBIDDEN",
      "Pertarungan Boss belum terbuka pada checkpoint ini.",
    );
  }

  let tokenPayload:
    | (ReturnType<typeof verifyChallengeToken> & { valid: true })
    | null = null;
  let sealed: SealedAnswerData | null = null;

  if (data.challengeToken) {
    const tokenResult = verifyChallengeToken(data.challengeToken, {
      characterId: character.id,
      questionId: data.questionId,
    });
    if (tokenResult.valid) {
      if (tokenResult.payload.difficulty !== data.difficulty) {
        return apiError(
          400,
          "VALIDATION_ERROR",
          "Tingkat kesulitan soal tidak cocok dengan token.",
        );
      }
      tokenPayload = tokenResult;
      if (tokenResult.payload.sealedAnswer) {
        sealed = unsealAnswerData(tokenResult.payload.sealedAnswer);
      }
    }
  }

  let questionFormat: QuestionFormat = "mcq";
  let resolvedCorrectIndex: number | null = null;
  let expectedTokens: string[] | null = null;
  let answerText = "";
  let explanation = "";
  let sourceType: SrsSourceType = "question";
  let sourceId = data.questionId;
  let cardKey = buildCardKey("question", data.questionId, "mixed");
  let direction: StudyMode = "mixed";
  let srsJlptLevel: LessonJlptLevel = data.jlptLevel;
  let baseTimeLimitMs = 10_000;

  if (sealed) {
    questionFormat = sealed.format;
    resolvedCorrectIndex =
      typeof sealed.answerIndex === "number" ? sealed.answerIndex : null;
    expectedTokens = Array.isArray(sealed.expectedTokens)
      ? sealed.expectedTokens
      : null;
    answerText = sealed.answerText;
    explanation = sealed.explanation;
    sourceType = sealed.sourceType;
    sourceId = sealed.sourceId;
    cardKey = sealed.cardKey;
    direction = sealed.direction;
    srsJlptLevel =
      data.jlptLevel === "N5" && sealed.sourceId.startsWith("lesson-hira-")
        ? "BASIC"
        : data.jlptLevel === "N5" && sealed.sourceId.startsWith("lesson-kata-")
          ? "BASIC"
          : data.jlptLevel;
    baseTimeLimitMs = tokenPayload?.payload.timeLimitMs ?? 10_000;
  } else {
    if (data.questionId.startsWith("dyn:")) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Token soal dinamis tidak valid atau sudah kedaluwarsa.",
      );
    }

    const [question] = await db
      .select()
      .from(questions)
      .where(eq(questions.id, data.questionId))
      .limit(1);

    if (!question) {
      return apiError(404, "NOT_FOUND", "Soal tidak ditemukan.");
    }

    const options = parseJsonStringArray(question.optionsJson);
    questionFormat = question.questionFormat;
    resolvedCorrectIndex = question.correctIndex;
    expectedTokens = questionFormat === "sentence_builder" ? options : null;
    answerText =
      questionFormat === "sentence_builder"
        ? options.join(" ")
        : (options[question.correctIndex] ?? "");
    explanation = question.explanation;
    sourceType = "question";
    sourceId = question.id;
    cardKey = buildCardKey("question", question.id, "mixed");
    direction = "mixed";
    srsJlptLevel = question.jlptLevel;
    baseTimeLimitMs =
      getQuestionTimeLimitSec(
        question.jlptLevel,
        question.category,
        data.difficulty,
        {
          textLength: (question.subPrompt ?? question.prompt).length,
          questionFormat: question.questionFormat,
          stage: stage.currentStage,
        },
      ) * 1000;
  }

  let effectiveTimeLimitMs = baseTimeLimitMs;
  let effectiveElapsedMs = data.elapsedMs;
  if (tokenPayload) {
    effectiveTimeLimitMs = Math.max(
      baseTimeLimitMs,
      Math.min(baseTimeLimitMs + 30_000, tokenPayload.payload.timeLimitMs),
    );
    effectiveElapsedMs = Math.max(
      data.elapsedMs,
      Math.max(0, tokenPayload.elapsedMs - 400),
    );
  }

  const remainingTimeRatio = clampTimeRatio(
    1 - effectiveElapsedMs / effectiveTimeLimitMs,
  );

  const isBossFight =
    data.difficulty === "boss" || data.difficulty === "boss_rage";
  const isBossRage = data.difficulty === "boss_rage";
  const isAmbushFight = data.difficulty === "normal" && data.isAmbush;

  const monster: MonsterSpec = isBossFight
    ? getStageEnderForStage(data.jlptLevel, stage.currentStage)
    : isAmbushFight
      ? getShortcutAmbushMiniBoss(
          data.jlptLevel,
          stage.currentStage,
          stage.lastCheckpoint,
        )
      : getMonsterForEncounter(
          data.jlptLevel,
          stage.currentStage,
          stage.lastCheckpoint,
          data.encounterIndex,
        );

  const isCorrect =
    questionFormat === "sentence_builder"
      ? !data.isTimeout &&
        Array.isArray(data.selectedTokens) &&
        expectedTokens !== null &&
        data.selectedTokens.length === expectedTokens.length &&
        data.selectedTokens.every((token, idx) => token === expectedTokens[idx])
      : !data.isTimeout &&
        data.selectedIndex !== null &&
        resolvedCorrectIndex !== null &&
        data.selectedIndex === resolvedCorrectIndex;

  let damageDealt = 0;
  let damageTaken = 0;
  let isCritical = false;
  let expGained = 0;
  let monsterDefeated = false;
  let playerHealedAmount = 0;
  let bossHealedAmount = 0;
  let rageBroken = false;
  let shortcutAmbush = false;
  let ambushMonster: MonsterSpec | undefined;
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
    if (isBossRage) {
      const rageAtk = calculateBossRagePlayerDamage(
        character.atk,
        remainingTimeRatio,
        bonuses.weaponBonus,
      );
      damageDealt = rageAtk.damage;
      isCritical = rageAtk.isCritical;
      rageBroken = true;
      monsterHpAfter = Math.max(0, monsterHpAfter - damageDealt);
      monsterDefeated = monsterHpAfter <= 0;
      const defeatBonus =
        monster.tier === "mega_boss"
          ? EXP_REWARDS.megaBossDefeatBonus
          : EXP_REWARDS.monsterDefeatBonus;
      expGained = EXP_REWARDS.bossRage + (monsterDefeated ? defeatBonus : 0);

      const healResult = calculateBossRagePlayerHeal(
        stage.currentHp,
        character.maxHp,
      );
      playerHealedAmount = healResult.healedAmount;
      nextStageHp = healResult.nextHp;
    } else {
      const atkResult = calculatePlayerDamage(
        character.atk,
        remainingTimeRatio,
        bonuses.weaponBonus,
      );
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
          monster.tier === "mega_boss"
            ? EXP_REWARDS.boss
            : monster.tier === "mini_boss"
              ? EXP_REWARDS.miniBoss
              : monster.tier === "captain"
                ? EXP_REWARDS.captain
                : EXP_REWARDS.normal;
        const defeatBonus =
          monster.tier === "mega_boss"
            ? EXP_REWARDS.megaBossDefeatBonus
            : EXP_REWARDS.monsterDefeatBonus;
        expGained = baseExp + (monsterDefeated ? defeatBonus : 0);
      }
    }

    const levelResult = calculateExpAndLevelUp(
      {
        level: character.level,
        exp: character.exp,
        maxHp: character.maxHp,
        atk: character.atk,
        def: character.def,
      },
      nextStageHp,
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
  } else if (isBossRage) {
    const rageFail = calculateBossRageFailure({
      monsterAtk: monster.atk,
      bossCurrentHp: monsterHpAfter,
      bossMaxHp: monster.maxHp,
      playerDef: character.def,
      playerMaxHp: character.maxHp,
      armorBonus: bonuses.armorBonus,
    });
    damageTaken = rageFail.damageTaken;
    bossHealedAmount = rageFail.bossHealedAmount;
    monsterHpAfter = rageFail.bossHpAfter;
    nextStageHp = Math.max(0, stage.currentHp - damageTaken);
    isGameOver = nextStageHp <= 0;
  } else if (data.difficulty === "shortcut") {
    // Gagal di Jalan Pintas: tanpa damage penalti awal, langsung disergap Ambush Mini-Boss!
    damageTaken = 0;
    nextStageHp = stage.currentHp;
    isGameOver = false;
    shortcutAmbush = true;
    ambushMonster = getShortcutAmbushMiniBoss(
      data.jlptLevel,
      stage.currentStage,
      stage.lastCheckpoint,
    );
  } else {
    damageTaken = calculateMonsterDamage(monster.atk, character.def, {
      armorBonus: bonuses.armorBonus,
    });
    nextStageHp = Math.max(0, stage.currentHp - damageTaken);
    isGameOver = nextStageHp <= 0;
  }

  const coinsGained = calculateCoinReward(
    data.difficulty,
    isCorrect,
    monsterDefeated,
    {
      monsterTier: monster.tier,
      isAmbush: Boolean(monster.isAmbush),
    },
  );
  const isBossDefeated = isBossFight && monsterDefeated;
  const now = Date.now();
  const fsrsRating = gradeFromAdventureAnswer({
    isCorrect,
    isTimeout: data.isTimeout,
    remainingTimeRatio,
    usedAssistItem: data.usedAssistItem,
  });

  const txResult = await db.transaction(async (tx) => {
    const [charRow] = await tx
      .update(characters)
      .set({
        level: nextLevel,
        exp: nextExp,
        maxHp: nextMaxHp,
        atk: nextAtk,
        def: nextDef,
        coins: sql`${characters.coins} + ${coinsGained}`,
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

    const [existingSrs] = await tx
      .select()
      .from(srsCards)
      .where(
        and(
          eq(srsCards.characterId, character.id),
          eq(srsCards.cardKey, cardKey),
        ),
      )
      .limit(1);

    const scheduled = scheduleFsrsCard(existingSrs ?? null, fsrsRating, now);

    if (existingSrs) {
      await tx
        .update(srsCards)
        .set({
          srsState: scheduled.srsState,
          stability: scheduled.stability,
          difficulty: scheduled.difficulty,
          elapsedDays: scheduled.elapsedDays,
          scheduledDays: scheduled.scheduledDays,
          reps: scheduled.reps,
          lapses: scheduled.lapses,
          lastRating: scheduled.lastRating,
          correctCount: existingSrs.correctCount + (isCorrect ? 1 : 0),
          wrongCount: existingSrs.wrongCount + (isCorrect ? 0 : 1),
          nextReviewAt: scheduled.nextReviewAt,
          lastAnsweredAt: now,
        })
        .where(eq(srsCards.id, existingSrs.id));
    } else {
      await tx.insert(srsCards).values({
        id: `srs-${randomUUID()}`,
        characterId: character.id,
        cardKey,
        sourceType,
        sourceId,
        direction,
        jlptLevel: srsJlptLevel,
        srsState: scheduled.srsState,
        stability: scheduled.stability,
        difficulty: scheduled.difficulty,
        elapsedDays: scheduled.elapsedDays,
        scheduledDays: scheduled.scheduledDays,
        reps: scheduled.reps,
        lapses: scheduled.lapses,
        lastRating: scheduled.lastRating,
        correctCount: isCorrect ? 1 : 0,
        wrongCount: isCorrect ? 0 : 1,
        nextReviewAt: scheduled.nextReviewAt,
        lastAnsweredAt: now,
      });
    }

    if (sourceType === "question") {
      const [existingHistory] = await tx
        .select()
        .from(learningHistory)
        .where(
          and(
            eq(learningHistory.characterId, character.id),
            eq(learningHistory.questionId, sourceId),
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
          questionId: sourceId,
          correctCount: isCorrect ? 1 : 0,
          wrongCount: isCorrect ? 0 : 1,
          masteryScore: srs.masteryScore,
          nextReviewAt: srs.nextReviewAt,
          lastAnsweredAt: now,
        });
      }
    }

    return { charRow, scheduled };
  });

  return NextResponse.json({
    isCorrect,
    isTimeout: data.isTimeout,
    correctIndex: resolvedCorrectIndex ?? 0,
    correctAnswerText: answerText,
    expectedTokens: expectedTokens ?? undefined,
    explanation,
    damageDealt,
    damageTaken,
    isCritical,
    expGained,
    coinsGained,
    monsterDefeated,
    isBossDefeated,
    isBossRage,
    rageBroken,
    shortcutAmbush,
    ambushMonster,
    playerHealedAmount,
    bossHealedAmount,
    monsterHpAfter,
    leveledUp,
    levelsGained,
    isGameOver,
    srsFeedback: {
      cardKey,
      rating: fsrsRating,
      ratingLabel: txResult.scheduled.ratingLabel,
      nextReviewAt: txResult.scheduled.nextReviewAt,
      intervalLabel: txResult.scheduled.intervalLabel,
    },
    updatedCharacter: txResult.charRow ?? {
      ...character,
      level: nextLevel,
      exp: nextExp,
      maxHp: nextMaxHp,
      atk: nextAtk,
      def: nextDef,
      coins: character.coins + coinsGained,
      lastPlayedJlpt: data.jlptLevel,
    },
    updatedStageHp: nextStageHp,
  });
}
