import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, questions } from "@/db";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { createChallengeToken } from "@/lib/challenge-token";
import { getQuestionTimeLimitSec } from "@/lib/combat";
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
    .limit(50);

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
      .limit(50);
  }

  if (rows.length === 0) {
    return apiError(
      404,
      "NOT_FOUND",
      `Belum ada soal tersedia untuk tingkat ${jlptLevel}.`,
    );
  }

  const freshRows = rows.filter((row) => !excludeSet.has(row.id));
  const pool = freshRows.length > 0 ? freshRows : rows;
  const selected = pool[Math.floor(Math.random() * pool.length)];
  if (!selected) {
    return apiError(404, "NOT_FOUND", "Soal tidak ditemukan.");
  }

  const options = parseOptionsJson(selected.optionsJson);
  if (!options) {
    return apiError(500, "INTERNAL_ERROR", "Format opsi soal tidak valid.");
  }

  const effectiveDifficulty =
    difficulty === "shortcut" ? "shortcut" : selected.difficulty;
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
      audioUrl: selected.audioUrl,
    },
    challengeToken,
  });
}
