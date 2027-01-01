import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import {
  adventureEncounters,
  characters,
  db,
  learningHistory,
  lessonProgress,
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
import {
  clampEncounterIndex,
  getEncounterSlotBit,
  parseActiveSkillBuff,
} from "@/lib/adventure-encounter";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import {
  type SealedAnswerData,
  unsealAnswerData,
  verifyChallengeToken,
} from "@/lib/challenge-token";
import {
  applyGuardBreakToMonsterDamage,
  applySpiritGaugeGain,
  calculateBossRageFailure,
  calculateBossRagePlayerDamage,
  calculateBossRagePlayerHeal,
  calculateCoinReward,
  calculateExpAndLevelUp,
  calculateMonsterDamage,
  calculatePlayerDamage,
  calculateSpiritGaugeGain,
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
import {
  isDailyTargetClaimedTodayInTx,
  recordDailyStudyProgressInTx,
} from "@/lib/goal-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { buildCardKey } from "@/lib/question-engine";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { getEquippedBonuses } from "@/lib/shop-service";
import {
  formatDateWib,
  resolveLessonMasteryTransition,
} from "@/lib/study-goal";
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

function parseEncounterSlotFromKey(
  encounterKey: string | null,
  fallbackIndex: number,
): { isAmbush: boolean; encounterIndex: 0 | 1 | 2 } {
  if (encounterKey === "ambush") {
    return { isAmbush: true, encounterIndex: 0 };
  }
  if (encounterKey?.startsWith("normal:")) {
    const raw = Number.parseInt(encounterKey.slice(7), 10);
    return { isAmbush: false, encounterIndex: clampEncounterIndex(raw) };
  }
  return {
    isAmbush: false,
    encounterIndex: clampEncounterIndex(fallbackIndex),
  };
}

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.adventureAnswer,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = submitAnswerSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload jawaban tidak valid.",
    );
  }

  const data = parsed.data;
  const character = auth.character;

  const tokenResult = verifyChallengeToken(data.challengeToken, {
    characterId: character.id,
    questionId: data.questionId,
  });
  if (!tokenResult.valid || !tokenResult.payload.challengeId) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Token soal tidak valid atau sudah kedaluwarsa.",
    );
  }
  if (
    tokenResult.payload.jlptLevel !== data.jlptLevel ||
    tokenResult.payload.difficulty !== data.difficulty
  ) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Zona atau tingkat kesulitan soal tidak cocok dengan token.",
    );
  }

  const challengeId = tokenResult.payload.challengeId;
  const sealed: SealedAnswerData | null = tokenResult.payload.sealedAnswer
    ? unsealAnswerData(tokenResult.payload.sealedAnswer)
    : null;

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

  let questionFormat: QuestionFormat = "mcq";
  let resolvedCorrectIndex: number | null = null;
  let expectedTokens: string[] | null = null;
  let answerText = "";
  let explanation = "";
  let sourceType: SrsSourceType = "question";
  let sourceId = data.questionId;
  let linkedLessonId: string | null = null;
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
    linkedLessonId = sealed.sourceType === "lesson" ? sealed.sourceId : null;
    cardKey = sealed.cardKey;
    direction = sealed.direction;
    srsJlptLevel =
      data.jlptLevel === "N5" && sealed.sourceId.startsWith("lesson-hira-")
        ? "BASIC"
        : data.jlptLevel === "N5" && sealed.sourceId.startsWith("lesson-kata-")
          ? "BASIC"
          : data.jlptLevel;
    baseTimeLimitMs = tokenResult.payload.timeLimitMs;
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
    linkedLessonId = question.lessonId ?? null;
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

  const effectiveTimeLimitMs = Math.max(
    baseTimeLimitMs,
    Math.min(baseTimeLimitMs + 30_000, tokenResult.payload.timeLimitMs),
  );
  const effectiveElapsedMs = Math.max(
    data.elapsedMs,
    Math.max(0, tokenResult.elapsedMs - 400),
  );
  const remainingTimeRatio = clampTimeRatio(
    1 - effectiveElapsedMs / effectiveTimeLimitMs,
  );

  const isBossFight =
    data.difficulty === "boss" || data.difficulty === "boss_rage";
  const isBossRage = data.difficulty === "boss_rage";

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

  const now = Date.now();
  const fsrsRating = gradeFromAdventureAnswer({
    isCorrect,
    isTimeout: data.isTimeout,
    remainingTimeRatio,
    usedAssistItem: data.usedAssistItem,
  });

  const txResult = await db.transaction(async (tx) => {
    // Klaim atomik token sekali-pakai agar replay & request paralel mustahil menggandakan reward
    const [claimedEncounter] = await tx
      .update(adventureEncounters)
      .set({
        activeChallengeId: null,
        updatedAt: now,
      })
      .where(
        and(
          eq(adventureEncounters.characterId, character.id),
          eq(adventureEncounters.jlptLevel, data.jlptLevel),
          eq(adventureEncounters.checkpointNumber, stage.lastCheckpoint),
          eq(adventureEncounters.activeChallengeId, challengeId),
        ),
      )
      .returning();

    if (!claimedEncounter) {
      return { conflict: true as const };
    }

    const slotInfo = parseEncounterSlotFromKey(
      claimedEncounter.activeEncounterKey,
      data.encounterIndex,
    );
    const isAmbushFight = data.difficulty === "normal" && slotInfo.isAmbush;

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
            slotInfo.encounterIndex,
          );

    const serverMonsterHp =
      claimedEncounter.monsterHp !== null && claimedEncounter.monsterHp > 0
        ? Math.min(monster.maxHp, claimedEncounter.monsterHp)
        : monster.maxHp;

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
    let monsterHpAfter = serverMonsterHp;
    let leveledUp = false;
    let levelsGained = 0;
    let isGameOver = false;
    let spiritGain = 0;
    let guardBreakApplied = false;
    let nextActiveSkillBuffJson = claimedEncounter.activeSkillBuffJson;
    const currentBuff = parseActiveSkillBuff(
      claimedEncounter.activeSkillBuffJson,
    );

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
        monsterHpAfter = Math.max(0, serverMonsterHp - damageDealt);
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
          monsterHpAfter = Math.max(0, serverMonsterHp - damageDealt);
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
      spiritGain = calculateSpiritGaugeGain(true, remainingTimeRatio);
    } else if (isBossRage) {
      const rageFail = calculateBossRageFailure({
        monsterAtk: monster.atk,
        bossCurrentHp: serverMonsterHp,
        bossMaxHp: monster.maxHp,
        playerDef: character.def,
        playerMaxHp: character.maxHp,
        armorBonus: bonuses.armorBonus,
      });
      damageTaken = rageFail.damageTaken;
      if (currentBuff?.type === "fist_guard_break") {
        damageTaken = applyGuardBreakToMonsterDamage(damageTaken, true);
        guardBreakApplied = true;
        nextActiveSkillBuffJson = null;
      }
      bossHealedAmount = rageFail.bossHealedAmount;
      monsterHpAfter = rageFail.bossHpAfter;
      nextStageHp = Math.max(0, stage.currentHp - damageTaken);
      isGameOver = nextStageHp <= 0;
    } else if (data.difficulty === "shortcut") {
      damageTaken = 0;
      nextStageHp = stage.currentHp;
      isGameOver = false;
      shortcutAmbush = true;
      ambushMonster = getShortcutAmbushMiniBoss(
        data.jlptLevel,
        stage.currentStage,
        stage.lastCheckpoint,
      );
      monsterHpAfter = ambushMonster.maxHp;
    } else {
      damageTaken = calculateMonsterDamage(monster.atk, character.def, {
        armorBonus: bonuses.armorBonus,
      });
      if (currentBuff?.type === "fist_guard_break") {
        damageTaken = applyGuardBreakToMonsterDamage(damageTaken, true);
        guardBreakApplied = true;
        nextActiveSkillBuffJson = null;
      }
      nextStageHp = Math.max(0, stage.currentHp - damageTaken);
      isGameOver = nextStageHp <= 0;
    }

    const nextSpiritGauge = isGameOver
      ? 0
      : applySpiritGaugeGain(claimedEncounter.spiritGauge, spiritGain);
    if (isGameOver) {
      nextActiveSkillBuffJson = null;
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

    // Perbarui state encounter server-authoritative
    let nextActiveKey = claimedEncounter.activeEncounterKey;
    let nextMonsterHpDb: number | null = monsterHpAfter;
    let nextMonsterMaxHpDb: number | null = claimedEncounter.monsterMaxHp;
    let nextDefeatedMask = claimedEncounter.defeatedSlotsMask;
    let nextShortcutAttempted = claimedEncounter.shortcutAttempted;
    let nextShortcutCleared = claimedEncounter.shortcutCleared;
    let nextAmbushPending = claimedEncounter.ambushPending;
    let nextBossDefeated = claimedEncounter.bossDefeated;
    let nextTurnsSinceLastRage = claimedEncounter.turnsSinceLastRage;

    if (data.difficulty === "shortcut") {
      nextShortcutAttempted = true;
      if (isCorrect) {
        nextShortcutCleared = true;
        nextAmbushPending = false;
        nextActiveKey = null;
        nextMonsterHpDb = null;
        nextMonsterMaxHpDb = null;
      } else if (ambushMonster) {
        nextAmbushPending = true;
        nextActiveKey = "ambush";
        nextMonsterHpDb = ambushMonster.maxHp;
        nextMonsterMaxHpDb = ambushMonster.maxHp;
      }
    } else if (isBossFight) {
      if (isBossDefeated) {
        nextBossDefeated = true;
        nextActiveKey = null;
        nextMonsterHpDb = 0;
      } else {
        nextMonsterHpDb = monsterHpAfter;
        nextTurnsSinceLastRage = isBossRage
          ? 0
          : claimedEncounter.turnsSinceLastRage + 1;
      }
    } else if (monsterDefeated) {
      const slotBit = getEncounterSlotBit(
        claimedEncounter.activeEncounterKey ??
          `normal:${slotInfo.encounterIndex}`,
      );
      nextDefeatedMask = claimedEncounter.defeatedSlotsMask | slotBit;
      if (isAmbushFight) {
        nextAmbushPending = false;
      }
      nextActiveKey = null;
      nextMonsterHpDb = 0;
    }

    await tx
      .update(adventureEncounters)
      .set({
        activeEncounterKey: nextActiveKey,
        monsterHp: nextMonsterHpDb,
        monsterMaxHp: nextMonsterMaxHpDb,
        defeatedSlotsMask: nextDefeatedMask,
        shortcutAttempted: nextShortcutAttempted,
        shortcutCleared: nextShortcutCleared,
        ambushPending: nextAmbushPending,
        bossDefeated: nextBossDefeated,
        turnsSinceLastRage: nextTurnsSinceLastRage,
        monstersDefeatedInSegment:
          claimedEncounter.monstersDefeatedInSegment +
          (monsterDefeated ? 1 : 0),
        questionsCorrectInSegment:
          claimedEncounter.questionsCorrectInSegment + (isCorrect ? 1 : 0),
        questionsWrongInSegment:
          claimedEncounter.questionsWrongInSegment + (isCorrect ? 0 : 1),
        spiritGauge: nextSpiritGauge,
        activeSkillBuffJson: nextActiveSkillBuffJson,
        updatedAt: now,
      })
      .where(eq(adventureEncounters.id, claimedEncounter.id));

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

    let newMasteredDelta = 0;
    const todayWib = formatDateWib(now);
    if (isCorrect && linkedLessonId) {
      const [existingLessonProg] = await tx
        .select({
          id: lessonProgress.id,
          status: lessonProgress.status,
          practiceCount: lessonProgress.practiceCount,
          firstMasteredDateWib: lessonProgress.firstMasteredDateWib,
        })
        .from(lessonProgress)
        .where(
          and(
            eq(lessonProgress.characterId, character.id),
            eq(lessonProgress.lessonId, linkedLessonId),
          ),
        )
        .limit(1);

      const nextPractice = (existingLessonProg?.practiceCount ?? 0) + 1;
      const shouldPromote =
        existingLessonProg?.status === "learning" &&
        nextPractice >= 3 &&
        fsrsRating >= 3;
      const nextLessonStatus = shouldPromote
        ? "mastered"
        : existingLessonProg?.status === "new" || !existingLessonProg
          ? "learning"
          : existingLessonProg.status;
      const dailyTargetClaimedToday = shouldPromote
        ? await isDailyTargetClaimedTodayInTx(tx, character.id, todayWib)
        : false;
      const masteryTransition = resolveLessonMasteryTransition({
        prevStatus: existingLessonProg?.status ?? null,
        prevFirstMasteredDateWib:
          existingLessonProg?.firstMasteredDateWib ?? null,
        nextStatus: nextLessonStatus,
        todayWib,
        dailyTargetClaimedToday,
      });
      newMasteredDelta = masteryTransition.newMasteredDelta;

      if (existingLessonProg) {
        await tx
          .update(lessonProgress)
          .set({
            status: nextLessonStatus,
            practiceCount: nextPractice,
            firstMasteredDateWib: masteryTransition.firstMasteredDateWib,
            updatedAt: now,
          })
          .where(eq(lessonProgress.id, existingLessonProg.id));
      } else {
        await tx.insert(lessonProgress).values({
          id: `lp-${randomUUID()}`,
          characterId: character.id,
          lessonId: linkedLessonId,
          status: nextLessonStatus,
          practiceCount: nextPractice,
          firstMasteredDateWib: masteryTransition.firstMasteredDateWib,
          updatedAt: now,
        });
      }
    }

    const newlyCompletedMissions = isCorrect
      ? await recordDailyStudyProgressInTx(tx, {
          characterId: character.id,
          nowMs: now,
          newMasteredDelta,
          questionsCorrectDelta: 1,
        })
      : [];

    return {
      conflict: false as const,
      charRow: charRow as typeof characters.$inferSelect | undefined,
      scheduled,
      newlyCompletedMissions,
      damageDealt,
      damageTaken,
      isCritical,
      expGained,
      coinsGained,
      monsterDefeated,
      isBossDefeated,
      rageBroken,
      shortcutAmbush,
      ambushMonster,
      playerHealedAmount,
      bossHealedAmount,
      monsterHpAfter,
      leveledUp,
      levelsGained,
      isGameOver,
      spiritGauge: nextSpiritGauge,
      spiritGain,
      guardBreakApplied,
      activeSkillBuff: parseActiveSkillBuff(nextActiveSkillBuffJson),
      nextLevel,
      nextExp,
      nextMaxHp,
      nextAtk,
      nextDef,
      nextStageHp,
    };
  });

  if (txResult.conflict) {
    return apiError(
      409,
      "CONFLICT",
      "Soal ini sudah dijawab, kedaluwarsa, atau tergantikan oleh soal baru.",
    );
  }

  return noStoreJson({
    isCorrect,
    isTimeout: data.isTimeout,
    correctIndex: resolvedCorrectIndex ?? 0,
    correctAnswerText: answerText,
    expectedTokens: expectedTokens ?? undefined,
    explanation,
    damageDealt: txResult.damageDealt,
    damageTaken: txResult.damageTaken,
    isCritical: txResult.isCritical,
    expGained: txResult.expGained,
    coinsGained: txResult.coinsGained,
    monsterDefeated: txResult.monsterDefeated,
    isBossDefeated: txResult.isBossDefeated,
    isBossRage,
    rageBroken: txResult.rageBroken,
    shortcutAmbush: txResult.shortcutAmbush,
    ambushMonster: txResult.ambushMonster,
    playerHealedAmount: txResult.playerHealedAmount,
    bossHealedAmount: txResult.bossHealedAmount,
    monsterHpAfter: txResult.monsterHpAfter,
    leveledUp: txResult.leveledUp,
    levelsGained: txResult.levelsGained,
    isGameOver: txResult.isGameOver,
    spiritGauge: txResult.spiritGauge,
    spiritGain: txResult.spiritGain,
    guardBreakApplied: txResult.guardBreakApplied,
    activeSkillBuff: txResult.activeSkillBuff,
    srsFeedback: {
      cardKey,
      rating: fsrsRating,
      ratingLabel: txResult.scheduled.ratingLabel,
      nextReviewAt: txResult.scheduled.nextReviewAt,
      intervalLabel: txResult.scheduled.intervalLabel,
    },
    updatedCharacter: txResult.charRow ?? {
      ...character,
      level: txResult.nextLevel,
      exp: txResult.nextExp,
      maxHp: txResult.nextMaxHp,
      atk: txResult.nextAtk,
      def: txResult.nextDef,
      coins: character.coins + txResult.coinsGained,
      lastPlayedJlpt: data.jlptLevel,
    },
    updatedStageHp: txResult.nextStageHp,
    newlyCompletedMissions: txResult.newlyCompletedMissions,
  });
}
