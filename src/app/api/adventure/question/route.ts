import path from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import {
  db,
  learningHistory,
  lessonProgress,
  questions,
  stageProgress,
} from "@/db";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { createChallengeToken } from "@/lib/challenge-token";
import { getQuestionTimeLimitSec, isBossCheckpointSegment } from "@/lib/combat";
import { getLessonAudioPath } from "@/lib/dojo-audio";
import { resolveAvailableJaAudioFiles } from "@/lib/dojo-service";
import { selectWeightedQuestion } from "@/lib/srs";
import { questionQuerySchema } from "@/lib/validators";

function parseOptionsJson(
  raw: string,
): [string, string, string, string] | null {
  try {
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length === 4 &&
      parsed.every((item) => typeof item === "string")
    ) {
      return [parsed[0], parsed[1], parsed[2], parsed[3]];
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const rawExclude = searchParams.get("exclude");
  const excludeIds = rawExclude
    ? rawExclude
        .split(",")
        .map((id) => id.trim())
        .filter((id) => id.length > 0)
        .slice(0, 20)
    : undefined;

  const parsedQuery = questionQuerySchema.safeParse({
    jlptLevel: (searchParams.get("jlptLevel") ?? "").trim().toUpperCase(),
    difficulty: (searchParams.get("difficulty") ?? "normal")
      .trim()
      .toLowerCase(),
    excludeIds,
  });

  if (!parsedQuery.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Parameter pertanyaan tidak valid.",
    );
  }

  const { jlptLevel, difficulty } = parsedQuery.data;
  const excludeSet = new Set(parsedQuery.data.excludeIds ?? []);

  if (difficulty === "boss") {
    const [stage] = await db
      .select({ lastCheckpoint: stageProgress.lastCheckpoint })
      .from(stageProgress)
      .where(
        and(
          eq(stageProgress.characterId, auth.character.id),
          eq(stageProgress.jlptLevel, jlptLevel),
        ),
      )
      .limit(1);

    if (!stage || !isBossCheckpointSegment(stage.lastCheckpoint)) {
      return apiError(
        403,
        "FORBIDDEN",
        "Boss hanya muncul di akhir setiap 3 checkpoint.",
      );
    }
  }

  let rows = await db
    .select({
      id: questions.id,
      jlptLevel: questions.jlptLevel,
      category: questions.category,
      difficulty: questions.difficulty,
      prompt: questions.prompt,
      subPrompt: questions.subPrompt,
      optionsJson: questions.optionsJson,
      lessonId: questions.lessonId,
      audioUrl: questions.audioUrl,
    })
    .from(questions)
    .where(
      and(
        eq(questions.jlptLevel, jlptLevel),
        eq(questions.difficulty, difficulty),
      ),
    )
    .limit(200);

  if (rows.length === 0 && difficulty !== "normal") {
    rows = await db
      .select({
        id: questions.id,
        jlptLevel: questions.jlptLevel,
        category: questions.category,
        difficulty: questions.difficulty,
        prompt: questions.prompt,
        subPrompt: questions.subPrompt,
        optionsJson: questions.optionsJson,
        lessonId: questions.lessonId,
        audioUrl: questions.audioUrl,
      })
      .from(questions)
      .where(
        and(
          eq(questions.jlptLevel, jlptLevel),
          eq(questions.difficulty, "normal"),
        ),
      )
      .limit(200);
  }

  if (rows.length === 0) {
    return apiError(
      404,
      "NOT_FOUND",
      `Belum ada soal tersedia untuk tingkat ${jlptLevel}.`,
    );
  }

  const candidateIds = rows.map((row) => row.id);
  const [historyRows, learningLessonRows] = await Promise.all([
    db
      .select({
        questionId: learningHistory.questionId,
        correctCount: learningHistory.correctCount,
        wrongCount: learningHistory.wrongCount,
        masteryScore: learningHistory.masteryScore,
        nextReviewAt: learningHistory.nextReviewAt,
      })
      .from(learningHistory)
      .where(
        and(
          eq(learningHistory.characterId, auth.character.id),
          inArray(learningHistory.questionId, candidateIds),
        ),
      )
      .limit(200),
    db
      .select({ lessonId: lessonProgress.lessonId })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, auth.character.id),
          eq(lessonProgress.status, "learning"),
        ),
      )
      .limit(1000),
  ]);

  const historyMap = new Map(
    historyRows.map((entry) => [entry.questionId, entry]),
  );
  const learningLessonIds = new Set(
    learningLessonRows.map((entry) => entry.lessonId),
  );

  const selection = selectWeightedQuestion({
    candidates: rows,
    historyMap,
    learningLessonIds,
    excludeIds: excludeSet,
    nowMs: Date.now(),
  });
  const selected = selection?.question;
  if (!selected) {
    return apiError(404, "NOT_FOUND", "Soal tidak ditemukan.");
  }

  const options = parseOptionsJson(selected.optionsJson);
  if (!options) {
    return apiError(500, "INTERNAL_ERROR", "Format opsi soal tidak valid.");
  }

  const effectiveDifficulty =
    difficulty === "shortcut"
      ? "shortcut"
      : difficulty === "boss"
        ? "boss"
        : selected.difficulty;
  const timeLimitSec = getQuestionTimeLimitSec(
    selected.jlptLevel,
    selected.category,
    effectiveDifficulty,
  );
  const challengeToken = createChallengeToken({
    characterId: auth.character.id,
    questionId: selected.id,
    jlptLevel: selected.jlptLevel,
    difficulty: effectiveDifficulty,
    issuedAt: Date.now(),
    timeLimitMs: timeLimitSec * 1000,
  });

  let resolvedAudioUrl = selected.audioUrl;
  if (
    !resolvedAudioUrl &&
    selected.lessonId &&
    selected.subPrompt?.trim().length === 1
  ) {
    const candidatePath = getLessonAudioPath(selected.lessonId);
    const available = resolveAvailableJaAudioFiles();
    if (available.has(path.basename(candidatePath))) {
      resolvedAudioUrl = candidatePath;
    }
  }

  return NextResponse.json({
    question: {
      id: selected.id,
      jlptLevel: selected.jlptLevel,
      category: selected.category,
      difficulty: effectiveDifficulty,
      prompt: selected.prompt,
      subPrompt: selected.subPrompt,
      options,
      timeLimitSec,
      lessonId: selected.lessonId,
      audioUrl: resolvedAudioUrl,
    },
    challengeToken,
  });
}
