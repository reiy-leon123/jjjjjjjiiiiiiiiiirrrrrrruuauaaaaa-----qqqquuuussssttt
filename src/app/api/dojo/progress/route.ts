import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, lessonProgress, lessons } from "@/db";
import type { LessonStatus } from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getDojoSummary } from "@/lib/character-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { updateDojoProgressSchema } from "@/lib/validators";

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

  const parsed = updateDojoProgressSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload progres Dojo tidak valid.",
    );
  }

  const { lessonId, status, incrementPractice } = parsed.data;

  const [lesson] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  if (!lesson) {
    return apiError(404, "NOT_FOUND", "Materi Dojo tidak ditemukan.");
  }

  const now = Date.now();
  const updatedProgress = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: lessonProgress.id,
        status: lessonProgress.status,
        practiceCount: lessonProgress.practiceCount,
      })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, auth.character.id),
          eq(lessonProgress.lessonId, lessonId),
        ),
      )
      .limit(1);

    const nextPracticeCount =
      (existing?.practiceCount ?? 0) + (incrementPractice ? 1 : 0);

    let nextStatus: LessonStatus;
    if (status !== undefined) {
      nextStatus = status;
    } else if (!existing || existing.status === "new") {
      nextStatus = "learning";
    } else {
      nextStatus = existing.status;
    }

    if (existing) {
      const [updated] = await tx
        .update(lessonProgress)
        .set({
          status: nextStatus,
          practiceCount: nextPracticeCount,
          updatedAt: now,
        })
        .where(eq(lessonProgress.id, existing.id))
        .returning();
      return updated;
    }

    const [inserted] = await tx
      .insert(lessonProgress)
      .values({
        id: `lp-${randomUUID()}`,
        characterId: auth.character.id,
        lessonId,
        status: nextStatus,
        practiceCount: nextPracticeCount,
        updatedAt: now,
      })
      .returning();
    return inserted;
  });

  const summary = await getDojoSummary(auth.character.id);
  return NextResponse.json({
    progress: updatedProgress,
    summary,
  });
}
