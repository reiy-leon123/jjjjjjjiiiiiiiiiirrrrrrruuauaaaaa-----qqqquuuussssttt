import { randomUUID } from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import {
  adventureEncounters,
  characters,
  db,
  lessonProgress,
  srsCards,
  stageProgress,
} from "@/db";
import type { LessonJlptLevel } from "@/db/schema";
import {
  type ActiveSkillBuff,
  clampEncounterIndex,
  getEncounterSlotBit,
} from "@/lib/adventure-encounter";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { getHeroProfile } from "@/lib/assets";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import {
  unsealAnswerData,
  verifySkillChallengeToken,
} from "@/lib/challenge-token";
import {
  calculateCoinReward,
  calculateExpAndLevelUp,
  calculateHeroSkillOutcome,
  EXP_REWARDS,
  getMonsterForEncounter,
  getShortcutAmbushMiniBoss,
  getStageEnderForStage,
  type MonsterSpec,
  SPIRIT_GAUGE_MAX,
} from "@/lib/combat";
import { gradeFromAdventureAnswer, scheduleFsrsCard } from "@/lib/fsrs";
import { recordDailyStudyProgressInTx } from "@/lib/goal-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { getEquippedBonuses } from "@/lib/shop-service";
import { parseStrokeDataJson } from "@/lib/srs";
import { getCachedLessonStrokeData } from "@/lib/static-catalog-cache";
import {
  evaluateHandwritingStrokes,
  type StrokeEvaluationResult,
} from "@/lib/stroke-evaluator";
import { skillResolveRequestSchema } from "@/lib/validators";

function parseEncounterSlotFromKey(encounterKey: string | null): {
  isBossFight: boolean;
  isAmbushFight: boolean;
  encounterIndex: 0 | 1 | 2;
} {
  if (encounterKey === "boss") {
    return { isBossFight: true, isAmbushFight: false, encounterIndex: 0 };
  }
  if (encounterKey === "ambush") {
    return { isBossFight: false, isAmbushFight: true, encounterIndex: 0 };
  }
  if (encounterKey?.startsWith("normal:")) {
    const raw = Number.parseInt(encounterKey.slice(7), 10);
    return {
      isBossFight: false,
      isAmbushFight: false,
      encounterIndex: clampEncounterIndex(raw),
    };
  }
  return { isBossFight: false, isAmbushFight: false, encounterIndex: 0 };
}

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.adventureSkillResolve,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request, 65_536);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = skillResolveRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ??
        "Payload penyelesaian Jurus tidak valid.",
    );
  }

  const data = parsed.data;
  const character = auth.character;
  const expectedKind =
    data.triggerMode === "writing" ? "skill_writing" : "skill_mcq";

  const tokenResult = verifySkillChallengeToken(data.challengeToken, {
    characterId: character.id,
    jlptLevel: data.jlptLevel,
    kind: expectedKind,
  });

  if (!tokenResult.valid) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Token Jurus tidak valid atau sudah kedaluwarsa.",
    );
  }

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

  const now = Date.now();
  const payload = tokenResult.payload;

  let strokeEvaluation: StrokeEvaluationResult | null = null;
  let correctionStrokePaths: ReturnType<typeof parseStrokeDataJson> | undefined;
  let isMcqCorrect = false;
  let mcqCorrectIndex: number | undefined;
  let mcqAnswerText: string | undefined;
  let mcqExplanation: string | undefined;
  let sealedForSrs: ReturnType<typeof unsealAnswerData> = null;

  if (data.triggerMode === "writing") {
    const strokeData = await getCachedLessonStrokeData(payload.lessonId);
    const refPaths = strokeData.found
      ? parseStrokeDataJson(strokeData.strokeDataJson)
      : [];

    if (data.timedOut && (!data.strokes || data.strokes.length === 0)) {
      strokeEvaluation = {
        score: 0,
        grade: "miss",
        sanityRejected: true,
        reason: "Waktu habis sebelum huruf selesai ditulis.",
        strokeCountExpected: refPaths.length,
        strokeCountDrawn: 0,
        tips: ["Waktu habis! Perhatikan animasi koreksi urutan guratan."],
        weakRefIndices: refPaths.map((_, i) => i),
        matches: [],
      };
    } else {
      strokeEvaluation = evaluateHandwritingStrokes(
        data.strokes ?? [],
        refPaths,
      );
    }

    if (strokeEvaluation.grade === "miss" && refPaths.length > 0) {
      correctionStrokePaths = refPaths;
    }
  } else {
    sealedForSrs = payload.sealedAnswer
      ? unsealAnswerData(payload.sealedAnswer)
      : null;
    if (!sealedForSrs || typeof sealedForSrs.answerIndex !== "number") {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Data jawaban Soal Jurus tidak valid.",
      );
    }
    mcqCorrectIndex = sealedForSrs.answerIndex;
    mcqAnswerText = sealedForSrs.answerText;
    mcqExplanation = sealedForSrs.explanation;
    isMcqCorrect =
      !data.timedOut &&
      typeof data.selectedIndex === "number" &&
      data.selectedIndex === sealedForSrs.answerIndex;
  }

  const hero = getHeroProfile(character.heroId, character.gender);

  const txResult = await db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(adventureEncounters)
      .set({
        activeChallengeId: null,
        spiritGauge: 0,
        updatedAt: now,
      })
      .where(
        and(
          eq(adventureEncounters.characterId, character.id),
          eq(adventureEncounters.jlptLevel, data.jlptLevel),
          eq(adventureEncounters.checkpointNumber, stage.lastCheckpoint),
          eq(adventureEncounters.activeChallengeId, payload.challengeId),
          gte(adventureEncounters.spiritGauge, SPIRIT_GAUGE_MAX),
        ),
      )
      .returning();

    if (!claimed || claimed.monsterHp === null || claimed.monsterHp <= 0) {
      return { conflict: true as const };
    }

    const slot = parseEncounterSlotFromKey(claimed.activeEncounterKey);
    const monster: MonsterSpec = slot.isBossFight
      ? getStageEnderForStage(data.jlptLevel, stage.currentStage)
      : slot.isAmbushFight
        ? getShortcutAmbushMiniBoss(
            data.jlptLevel,
            stage.currentStage,
            stage.lastCheckpoint,
          )
        : getMonsterForEncounter(
            data.jlptLevel,
            stage.currentStage,
            stage.lastCheckpoint,
            slot.encounterIndex,
          );

    const serverMonsterHp = Math.min(monster.maxHp, claimed.monsterHp);

    const outcome = calculateHeroSkillOutcome({
      heroId: hero.id,
      triggerMode: data.triggerMode,
      writingGrade: strokeEvaluation?.grade,
      usedGuide: Boolean(data.usedGuide),
      isMcqCorrect,
      atk: character.atk,
      weaponBonus: bonuses.weaponBonus,
      def: character.def,
      armorBonus: bonuses.armorBonus,
      playerCurrentHp: stage.currentHp,
      playerMaxHp: character.maxHp,
      monsterAtk: monster.atk,
    });

    const monsterHpAfter = Math.max(0, serverMonsterHp - outcome.damage);
    const monsterDefeated = monsterHpAfter <= 0;
    const isBossDefeated = slot.isBossFight && monsterDefeated;
    const isGameOver = outcome.nextPlayerHp <= 0;

    let expGained = 0;
    if (outcome.damage > 0) {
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
      expGained =
        Math.round(baseExp * (outcome.isCritical ? 1.25 : 1)) +
        (monsterDefeated ? defeatBonus : 0);
    }

    const levelResult = calculateExpAndLevelUp(
      {
        level: character.level,
        exp: character.exp,
        maxHp: character.maxHp,
        atk: character.atk,
        def: character.def,
      },
      outcome.nextPlayerHp,
      expGained,
    );

    const defeatCoins = calculateCoinReward(
      slot.isBossFight ? "boss" : "normal",
      monsterDefeated,
      monsterDefeated,
      {
        monsterTier: monster.tier,
        isAmbush: Boolean(monster.isAmbush),
      },
    );
    const totalCoinsGained = defeatCoins + outcome.bonusCoins;

    let nextDefeatedMask = claimed.defeatedSlotsMask;
    let nextAmbushPending = claimed.ambushPending;
    let nextBossDefeated = claimed.bossDefeated;
    let nextActiveKey = claimed.activeEncounterKey;
    let nextMonsterHpDb: number | null = monsterHpAfter;

    if (slot.isBossFight) {
      if (isBossDefeated) {
        nextBossDefeated = true;
        nextActiveKey = null;
        nextMonsterHpDb = 0;
      }
    } else if (monsterDefeated) {
      const bit = getEncounterSlotBit(claimed.activeEncounterKey ?? "normal:0");
      nextDefeatedMask = claimed.defeatedSlotsMask | bit;
      if (slot.isAmbushFight) {
        nextAmbushPending = false;
      }
      nextActiveKey = null;
      nextMonsterHpDb = 0;
    }

    const nextBuff: ActiveSkillBuff | null = isGameOver
      ? null
      : (outcome.buffToApply ?? null);

    await tx
      .update(adventureEncounters)
      .set({
        activeEncounterKey: nextActiveKey,
        monsterHp: nextMonsterHpDb,
        defeatedSlotsMask: nextDefeatedMask,
        ambushPending: nextAmbushPending,
        bossDefeated: nextBossDefeated,
        activeSkillBuffJson: nextBuff ? JSON.stringify(nextBuff) : null,
        monstersDefeatedInSegment:
          claimed.monstersDefeatedInSegment + (monsterDefeated ? 1 : 0),
        questionsCorrectInSegment:
          claimed.questionsCorrectInSegment +
          (outcome.appliedSpecialEffect ? 1 : 0),
        questionsWrongInSegment:
          claimed.questionsWrongInSegment + (outcome.isCounterattack ? 1 : 0),
        updatedAt: now,
      })
      .where(eq(adventureEncounters.id, claimed.id));

    const [updatedChar] = await tx
      .update(characters)
      .set({
        level: levelResult.level,
        exp: levelResult.exp,
        maxHp: levelResult.maxHp,
        atk: levelResult.atk,
        def: levelResult.def,
        coins: sql`${characters.coins} + ${totalCoinsGained}`,
        updatedAt: now,
      })
      .where(eq(characters.id, character.id))
      .returning();

    const finalPlayerHp = isGameOver ? 0 : levelResult.currentHp;
    await tx
      .update(stageProgress)
      .set({
        currentHp: finalPlayerHp,
        updatedAt: now,
      })
      .where(eq(stageProgress.id, stage.id));

    if (
      data.triggerMode === "writing" &&
      strokeEvaluation &&
      !strokeEvaluation.sanityRejected
    ) {
      const [existingLessonProg] = await tx
        .select()
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.characterId, character.id),
            eq(lessonProgress.lessonId, payload.lessonId),
          ),
        )
        .limit(1);

      if (existingLessonProg) {
        const nextBest = Math.max(
          existingLessonProg.bestStrokeScore,
          strokeEvaluation.score,
        );
        await tx
          .update(lessonProgress)
          .set({
            bestStrokeScore: nextBest,
            practiceCount: existingLessonProg.practiceCount + 1,
            updatedAt: now,
          })
          .where(eq(lessonProgress.id, existingLessonProg.id));
      } else {
        await tx.insert(lessonProgress).values({
          id: `lp-${randomUUID()}`,
          characterId: character.id,
          lessonId: payload.lessonId,
          status: strokeEvaluation.score >= 80 ? "learning" : "new",
          practiceCount: 1,
          bestStrokeScore: strokeEvaluation.score,
          updatedAt: now,
        });
      }
    }

    if (data.triggerMode === "mcq" && sealedForSrs) {
      const fsrsRating = gradeFromAdventureAnswer({
        isCorrect: isMcqCorrect,
        isTimeout: Boolean(data.timedOut),
        remainingTimeRatio: Math.max(
          0,
          1 - tokenResult.elapsedMs / payload.timeLimitMs,
        ),
        usedAssistItem: false,
      });
      const [existingSrs] = await tx
        .select()
        .from(srsCards)
        .where(
          and(
            eq(srsCards.characterId, character.id),
            eq(srsCards.cardKey, sealedForSrs.cardKey),
          ),
        )
        .limit(1);

      const scheduled = scheduleFsrsCard(existingSrs ?? null, fsrsRating, now);
      const srsJlptLevel: LessonJlptLevel =
        data.jlptLevel === "N5" &&
        (sealedForSrs.sourceId.startsWith("lesson-hira-") ||
          sealedForSrs.sourceId.startsWith("lesson-kata-"))
          ? "BASIC"
          : data.jlptLevel;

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
            correctCount: existingSrs.correctCount + (isMcqCorrect ? 1 : 0),
            wrongCount: existingSrs.wrongCount + (isMcqCorrect ? 0 : 1),
            nextReviewAt: scheduled.nextReviewAt,
            lastAnsweredAt: now,
          })
          .where(eq(srsCards.id, existingSrs.id));
      } else {
        await tx.insert(srsCards).values({
          id: `srs-${randomUUID()}`,
          characterId: character.id,
          cardKey: sealedForSrs.cardKey,
          sourceType: sealedForSrs.sourceType,
          sourceId: sealedForSrs.sourceId,
          direction: sealedForSrs.direction,
          jlptLevel: srsJlptLevel,
          srsState: scheduled.srsState,
          stability: scheduled.stability,
          difficulty: scheduled.difficulty,
          elapsedDays: scheduled.elapsedDays,
          scheduledDays: scheduled.scheduledDays,
          reps: scheduled.reps,
          lapses: scheduled.lapses,
          lastRating: scheduled.lastRating,
          correctCount: isMcqCorrect ? 1 : 0,
          wrongCount: isMcqCorrect ? 0 : 1,
          nextReviewAt: scheduled.nextReviewAt,
          lastAnsweredAt: now,
        });
      }
    }

    const newlyCompletedMissions = await recordDailyStudyProgressInTx(tx, {
      characterId: character.id,
      nowMs: now,
      skillsCastDelta: 1,
    });

    return {
      conflict: false as const,
      outcome,
      newlyCompletedMissions,
      monsterHpAfter,
      monsterDefeated,
      isBossDefeated,
      isGameOver,
      expGained,
      coinsGained: totalCoinsGained,
      bonusCoins: outcome.bonusCoins,
      leveledUp: levelResult.leveledUp,
      levelsGained: levelResult.levelsGained,
      activeSkillBuff: nextBuff,
      updatedStageHp: finalPlayerHp,
      updatedCharacter: updatedChar ?? {
        ...character,
        level: levelResult.level,
        exp: levelResult.exp,
        maxHp: levelResult.maxHp,
        atk: levelResult.atk,
        def: levelResult.def,
        coins: character.coins + totalCoinsGained,
      },
    };
  });

  if (txResult.conflict) {
    return apiError(
      409,
      "CONFLICT",
      "Jurus sudah dilepaskan, Spirit Gauge belum penuh, atau tidak ada monster aktif.",
    );
  }

  return noStoreJson({
    triggerMode: data.triggerMode,
    heroSkill: {
      heroId: hero.id,
      skillName: hero.skillName,
      skillSummary: hero.skillSummary,
    },
    evaluation: strokeEvaluation,
    correctionStrokePaths,
    isMcqCorrect: data.triggerMode === "mcq" ? isMcqCorrect : undefined,
    correctIndex: mcqCorrectIndex,
    correctAnswerText: mcqAnswerText,
    explanation: mcqExplanation,
    damageDealt: txResult.outcome.damage,
    isCritical: txResult.outcome.isCritical,
    healAmount: txResult.outcome.healAmount,
    counterattackDamage: txResult.outcome.counterattackDamage,
    isCounterattack: txResult.outcome.isCounterattack,
    appliedSpecialEffect: txResult.outcome.appliedSpecialEffect,
    effectiveMultiplier: txResult.outcome.effectiveMultiplier,
    bonusCoins: txResult.bonusCoins,
    coinsGained: txResult.coinsGained,
    expGained: txResult.expGained,
    monsterHpAfter: txResult.monsterHpAfter,
    monsterDefeated: txResult.monsterDefeated,
    isBossDefeated: txResult.isBossDefeated,
    isGameOver: txResult.isGameOver,
    leveledUp: txResult.leveledUp,
    levelsGained: txResult.levelsGained,
    spiritGauge: 0,
    activeSkillBuff: txResult.activeSkillBuff,
    updatedCharacter: txResult.updatedCharacter,
    updatedStageHp: txResult.updatedStageHp,
    newlyCompletedMissions: txResult.newlyCompletedMissions,
  });
}
