import { asc, desc, eq } from "drizzle-orm";
import type { SaveSlotDTO } from "@/components/game/SaveLoadModal";
import { adventureLogs, db, learningHistory, questions, saveSlots } from "@/db";
import type {
  AdventureOutcome,
  JlptLevel,
  QuestionCategory,
  QuestionDifficulty,
} from "@/db/schema";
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
  questionId: string;
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  prompt: string;
  subPrompt: string | null;
  correctAnswerText: string;
  explanation: string;
  lessonId: string | null;
  correctCount: number;
  wrongCount: number;
  masteryScore: number;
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

export async function getHistorySummaryForCharacter(
  characterId: string,
): Promise<HistorySummaryResult> {
  const [logRows, slotRows, historyRows] = await Promise.all([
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

  let weakCount = 0;
  let learningCount = 0;
  let masteredCount = 0;

  const grimoire: GrimoireItemDTO[] = historyRows.map((row) => {
    const group = classifyGrimoireStatus({
      correctCount: row.correctCount,
      wrongCount: row.wrongCount,
      masteryScore: row.masteryScore,
    });
    if (group === "weak") weakCount += 1;
    else if (group === "mastered") masteredCount += 1;
    else learningCount += 1;

    return {
      id: row.id,
      questionId: row.questionId,
      jlptLevel: row.jlptLevel,
      category: row.category,
      difficulty: row.difficulty,
      prompt: row.prompt,
      subPrompt: row.subPrompt,
      correctAnswerText: extractOptionText(row.optionsJson, row.correctIndex),
      explanation: row.explanation,
      lessonId: row.lessonId,
      correctCount: row.correctCount,
      wrongCount: row.wrongCount,
      masteryScore: row.masteryScore,
      nextReviewAt: row.nextReviewAt,
      lastAnsweredAt: row.lastAnsweredAt,
      group,
    };
  });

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
