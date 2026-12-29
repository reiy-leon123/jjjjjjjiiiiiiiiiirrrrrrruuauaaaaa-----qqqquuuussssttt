import { asc, desc, eq, inArray } from "drizzle-orm";
import type { SaveSlotDTO } from "@/components/game/SaveLoadModal";
import {
  adventureLogs,
  db,
  learningHistory,
  lessons,
  questions,
  saveSlots,
  srsCards,
} from "@/db";
import type {
  AdventureOutcome,
  JlptLevel,
  LessonJlptLevel,
  QuestionCategory,
  QuestionDifficulty,
  SrsCardState,
  StudyMode,
} from "@/db/schema";
import { classifyFsrsGrimoireGroup } from "./fsrs";
import { classifyGrimoireStatus, type GrimoireGroup } from "./srs";

export interface AdventureLogDTO {
  id: string;
  jlptLevel: JlptLevel;
  startedFromCheckpoint: number;
  endedAtCheckpoint: number;
  monstersDefeated: number;
  questionsCorrect: number;
  questionsWrong: number;
  outcome: AdventureOutcome;
  createdAt: number;
  accuracyPercent: number | null;
}

export interface GrimoireItemDTO {
  id: string;
  cardKey: string;
  questionId: string;
  jlptLevel: LessonJlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  direction: StudyMode;
  prompt: string;
  subPrompt: string | null;
  correctAnswerText: string;
  explanation: string;
  lessonId: string | null;
  correctCount: number;
  wrongCount: number;
  masteryScore: number;
  srsState?: SrsCardState;
  lastRating?: number;
  stability?: number;
  reps?: number;
  lapses?: number;
  nextReviewAt: number;
  lastAnsweredAt: number;
  group: GrimoireGroup;
}

export interface HistorySummaryStats {
  totalLogs: number;
  totalSlots: number;
  totalGrimoire: number;
  weakCount: number;
  learningCount: number;
  masteredCount: number;
}

export interface HistorySummaryResult {
  adventureLogs: AdventureLogDTO[];
  saveSlots: SaveSlotDTO[];
  grimoire: GrimoireItemDTO[];
  stats: HistorySummaryStats;
}

function extractOptionText(optionsJson: string, index: number): string {
  try {
    const parsed: unknown = JSON.parse(optionsJson);
    if (Array.isArray(parsed) && typeof parsed[index] === "string") {
      return parsed[index];
    }
    return "";
  } catch {
    return "";
  }
}

function extractSentenceAnswer(optionsJson: string): string {
  try {
    const parsed: unknown = JSON.parse(optionsJson);
    if (
      Array.isArray(parsed) &&
      parsed.every((item) => typeof item === "string")
    ) {
      return parsed.join(" ");
    }
    return "";
  } catch {
    return "";
  }
}

export async function getHistorySummaryForCharacter(
  characterId: string,
): Promise<HistorySummaryResult> {
  const [logRows, slotRows, srsRows, historyRows] = await Promise.all([
    db
      .select({
        id: adventureLogs.id,
        jlptLevel: adventureLogs.jlptLevel,
        startedFromCheckpoint: adventureLogs.startedFromCheckpoint,
        endedAtCheckpoint: adventureLogs.endedAtCheckpoint,
        monstersDefeated: adventureLogs.monstersDefeated,
        questionsCorrect: adventureLogs.questionsCorrect,
        questionsWrong: adventureLogs.questionsWrong,
        outcome: adventureLogs.outcome,
        createdAt: adventureLogs.createdAt,
      })
      .from(adventureLogs)
      .where(eq(adventureLogs.characterId, characterId))
      .orderBy(desc(adventureLogs.createdAt))
      .limit(50),
    db
      .select({
        id: saveSlots.id,
        slotName: saveSlots.slotName,
        isAutoSave: saveSlots.isAutoSave,
        jlptLevel: saveSlots.jlptLevel,
        stageNumber: saveSlots.stageNumber,
        checkpointNumber: saveSlots.checkpointNumber,
        savedHp: saveSlots.savedHp,
        snapshotMetaJson: saveSlots.snapshotMetaJson,
        savedAt: saveSlots.savedAt,
      })
      .from(saveSlots)
      .where(eq(saveSlots.characterId, characterId))
      .orderBy(desc(saveSlots.savedAt))
      .limit(10),
    db
      .select({
        id: srsCards.id,
        cardKey: srsCards.cardKey,
        sourceType: srsCards.sourceType,
        sourceId: srsCards.sourceId,
        direction: srsCards.direction,
        jlptLevel: srsCards.jlptLevel,
        srsState: srsCards.srsState,
        stability: srsCards.stability,
        reps: srsCards.reps,
        lapses: srsCards.lapses,
        lastRating: srsCards.lastRating,
        correctCount: srsCards.correctCount,
        wrongCount: srsCards.wrongCount,
        nextReviewAt: srsCards.nextReviewAt,
        lastAnsweredAt: srsCards.lastAnsweredAt,
      })
      .from(srsCards)
      .where(eq(srsCards.characterId, characterId))
      .orderBy(asc(srsCards.nextReviewAt))
      .limit(200),
    db
      .select({
        id: learningHistory.id,
        questionId: learningHistory.questionId,
        correctCount: learningHistory.correctCount,
        wrongCount: learningHistory.wrongCount,
        masteryScore: learningHistory.masteryScore,
        nextReviewAt: learningHistory.nextReviewAt,
        lastAnsweredAt: learningHistory.lastAnsweredAt,
        jlptLevel: questions.jlptLevel,
        category: questions.category,
        difficulty: questions.difficulty,
        questionFormat: questions.questionFormat,
        prompt: questions.prompt,
        subPrompt: questions.subPrompt,
        optionsJson: questions.optionsJson,
        correctIndex: questions.correctIndex,
        explanation: questions.explanation,
        lessonId: questions.lessonId,
      })
      .from(learningHistory)
      .innerJoin(questions, eq(learningHistory.questionId, questions.id))
      .where(eq(learningHistory.characterId, characterId))
      .orderBy(
        asc(learningHistory.masteryScore),
        desc(learningHistory.wrongCount),
        desc(learningHistory.lastAnsweredAt),
      )
      .limit(100),
  ]);

  const srsLessonIds = [
    ...new Set(
      srsRows.filter((r) => r.sourceType === "lesson").map((r) => r.sourceId),
    ),
  ];
  const srsQuestionIds = [
    ...new Set(
      srsRows.filter((r) => r.sourceType === "question").map((r) => r.sourceId),
    ),
  ];

  const [lessonLookupRows, questionLookupRows] = await Promise.all([
    srsLessonIds.length > 0
      ? db
          .select({
            id: lessons.id,
            category: lessons.category,
            jlptLevel: lessons.jlptLevel,
            symbol: lessons.symbol,
            reading: lessons.reading,
            meaning: lessons.meaning,
            mnemonicTrick: lessons.mnemonicTrick,
          })
          .from(lessons)
          .where(inArray(lessons.id, srsLessonIds))
          .limit(200)
      : Promise.resolve([]),
    srsQuestionIds.length > 0
      ? db
          .select({
            id: questions.id,
            jlptLevel: questions.jlptLevel,
            category: questions.category,
            difficulty: questions.difficulty,
            questionFormat: questions.questionFormat,
            prompt: questions.prompt,
            subPrompt: questions.subPrompt,
            optionsJson: questions.optionsJson,
            correctIndex: questions.correctIndex,
            explanation: questions.explanation,
            lessonId: questions.lessonId,
          })
          .from(questions)
          .where(inArray(questions.id, srsQuestionIds))
          .limit(200)
      : Promise.resolve([]),
  ]);

  const lessonMap = new Map(lessonLookupRows.map((l) => [l.id, l]));
  const questionMap = new Map(questionLookupRows.map((q) => [q.id, q]));

  const formattedLogs: AdventureLogDTO[] = logRows.map((log) => {
    const totalAnswered = log.questionsCorrect + log.questionsWrong;
    const accuracyPercent =
      totalAnswered > 0
        ? Math.round((log.questionsCorrect / totalAnswered) * 100)
        : null;
    return {
      ...log,
      accuracyPercent,
    };
  });

  const seenCardKeys = new Set<string>();
  const grimoire: GrimoireItemDTO[] = [];

  for (const row of srsRows) {
    seenCardKeys.add(row.cardKey);
    const group = classifyFsrsGrimoireGroup({
      srsState: row.srsState,
      stability: row.stability,
      lastRating: row.lastRating,
      lapses: row.lapses,
      correctCount: row.correctCount,
      wrongCount: row.wrongCount,
    });
    const derivedMastery =
      row.srsState === "review"
        ? Math.min(5, Math.max(3, Math.round(row.stability / 2)))
        : row.lastRating === 1
          ? 0
          : Math.min(3, Math.max(1, row.lastRating));

    if (row.sourceType === "lesson") {
      const lesson = lessonMap.get(row.sourceId);
      if (!lesson) continue;
      const isMeaningDir =
        row.direction === "jp_to_meaning" || row.direction === "meaning_to_jp";
      const prompt = isMeaningDir
        ? `Latihan arti ${lesson.category === "kanji" ? "Kanji" : "Kana"} ${lesson.jlptLevel}`
        : `Latihan bacaan ${lesson.category} ${lesson.jlptLevel}`;
      const answer = isMeaningDir
        ? `${lesson.symbol} = ${lesson.meaning}`
        : `${lesson.symbol} (${lesson.reading})`;

      grimoire.push({
        id: row.id,
        cardKey: row.cardKey,
        questionId: row.sourceId,
        jlptLevel: lesson.jlptLevel,
        category: lesson.category,
        difficulty: "normal",
        direction: row.direction,
        prompt,
        subPrompt: lesson.symbol,
        correctAnswerText: answer,
        explanation: `${lesson.meaning}. Trik: ${lesson.mnemonicTrick}`,
        lessonId: lesson.id,
        correctCount: row.correctCount,
        wrongCount: row.wrongCount,
        masteryScore: derivedMastery,
        srsState: row.srsState,
        lastRating: row.lastRating,
        stability: row.stability,
        reps: row.reps,
        lapses: row.lapses,
        nextReviewAt: row.nextReviewAt,
        lastAnsweredAt: row.lastAnsweredAt,
        group,
      });
    } else {
      const q = questionMap.get(row.sourceId);
      if (!q) continue;
      const answer =
        q.questionFormat === "sentence_builder"
          ? extractSentenceAnswer(q.optionsJson)
          : extractOptionText(q.optionsJson, q.correctIndex);

      grimoire.push({
        id: row.id,
        cardKey: row.cardKey,
        questionId: q.id,
        jlptLevel: q.jlptLevel,
        category: q.category,
        difficulty: q.difficulty,
        direction: row.direction,
        prompt: q.prompt,
        subPrompt: q.subPrompt,
        correctAnswerText: answer,
        explanation: q.explanation,
        lessonId: q.lessonId,
        correctCount: row.correctCount,
        wrongCount: row.wrongCount,
        masteryScore: derivedMastery,
        srsState: row.srsState,
        lastRating: row.lastRating,
        stability: row.stability,
        reps: row.reps,
        lapses: row.lapses,
        nextReviewAt: row.nextReviewAt,
        lastAnsweredAt: row.lastAnsweredAt,
        group,
      });
    }
  }

  for (const row of historyRows) {
    const legacyKey = `q:${row.questionId}`;
    if (seenCardKeys.has(legacyKey)) continue;
    seenCardKeys.add(legacyKey);
    const group = classifyGrimoireStatus({
      correctCount: row.correctCount,
      wrongCount: row.wrongCount,
      masteryScore: row.masteryScore,
    });
    grimoire.push({
      id: row.id,
      cardKey: legacyKey,
      questionId: row.questionId,
      jlptLevel: row.jlptLevel,
      category: row.category,
      difficulty: row.difficulty,
      direction: "mixed",
      prompt: row.prompt,
      subPrompt: row.subPrompt,
      correctAnswerText:
        row.questionFormat === "sentence_builder"
          ? extractSentenceAnswer(row.optionsJson)
          : extractOptionText(row.optionsJson, row.correctIndex),
      explanation: row.explanation,
      lessonId: row.lessonId,
      correctCount: row.correctCount,
      wrongCount: row.wrongCount,
      masteryScore: row.masteryScore,
      nextReviewAt: row.nextReviewAt,
      lastAnsweredAt: row.lastAnsweredAt,
      group,
    });
  }

  let weakCount = 0;
  let learningCount = 0;
  let masteredCount = 0;
  for (const item of grimoire) {
    if (item.group === "weak") weakCount += 1;
    else if (item.group === "mastered") masteredCount += 1;
    else learningCount += 1;
  }

  return {
    adventureLogs: formattedLogs,
    saveSlots: slotRows,
    grimoire,
    stats: {
      totalLogs: formattedLogs.length,
      totalSlots: slotRows.length,
      totalGrimoire: grimoire.length,
      weakCount,
      learningCount,
      masteredCount,
    },
  };
}
