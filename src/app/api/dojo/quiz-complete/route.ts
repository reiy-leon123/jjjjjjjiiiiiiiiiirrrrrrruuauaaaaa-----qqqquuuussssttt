import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, lessonProgress, lessons } from "@/db";
import type { LessonStatus } from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getDojoSummary } from "@/lib/character-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { dojoQuizCompleteSchema } from "@/lib/validators";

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

  const parsed = dojoQuizCompleteSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload hasil kuis Dojo tidak valid.",
    );
  }

  const { results, promoteCorrectToMastered } = parsed.data;

  const aggregated = new Map<string, { count: number; anyCorrect: boolean }>();
  for (const entry of results) {
    const prev = aggregated.get(entry.lessonId);
    if (prev) {
      prev.count += 1;
      prev.anyCorrect = prev.anyCorrect || entry.isCorrect;
    } else {
      aggregated.set(entry.lessonId, {
        count: 1,
        anyCorrect: entry.isCorrect,
      });
    }
  }

  const lessonIds = [...aggregated.keys()];
  const validRows = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(inArray(lessons.id, lessonIds))
    .limit(50);

  if (validRows.length !== lessonIds.length) {
    return apiError(404, "NOT_FOUND", "Sebagian materi Dojo tidak ditemukan.");
  }

  const now = Date.now();
  const updatedProgress = await db.transaction(async (tx) => {
    const existingRows = await tx
      .select({
        id: lessonProgress.id,
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
        practiceCount: lessonProgress.practiceCount,
      })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, auth.character.id),
          inArray(lessonProgress.lessonId, lessonIds),
        ),
      )
      .limit(50);

    const existingMap = new Map(existingRows.map((row) => [row.lessonId, row]));
    const saved: Array<{
      lessonId: string;
      status: LessonStatus;
      practiceCount: number;
      updatedAt: number;
    }> = [];

    for (const [lessonId, agg] of aggregated.entries()) {
      const existing = existingMap.get(lessonId);
      const nextPracticeCount =
        (existing?.practiceCount ?? 0) +
        (promoteCorrectToMastered ? 0 : agg.count);

      let nextStatus: LessonStatus;
      if (promoteCorrectToMastered && agg.anyCorrect) {
        nextStatus = "mastered";
      } else if (!existing || existing.status === "new") {
        nextStatus = "learning";
      } else {
        nextStatus = existing.status;
      }

      if (existing) {
        await tx
          .update(lessonProgress)
          .set({
            status: nextStatus,
            practiceCount: nextPracticeCount,
            updatedAt: now,
          })
          .where(eq(lessonProgress.id, existing.id));
      } else {
        await tx.insert(lessonProgress).values({
          id: `lp-${randomUUID()}`,
          characterId: auth.character.id,
          lessonId,
          status: nextStatus,
          practiceCount: nextPracticeCount,
          updatedAt: now,
        });
      }

      saved.push({
        lessonId,
        status: nextStatus,
        practiceCount: nextPracticeCount,
        updatedAt: now,
      });
    }

    return saved;
  });

  const summary = await getDojoSummary(auth.character.id);
  return NextResponse.json({ updatedProgress, summary });
}
