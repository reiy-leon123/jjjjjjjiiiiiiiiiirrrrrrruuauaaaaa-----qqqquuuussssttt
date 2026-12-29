import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, srsCards } from "@/db";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { scheduleFsrsCard } from "@/lib/fsrs";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { srsOverrideSchema } from "@/lib/validators";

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

  const parsed = srsOverrideSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload override SRS tidak valid.",
    );
  }

  const { cardKey, rating } = parsed.data;

  const [existing] = await db
    .select({
      id: srsCards.id,
      srsState: srsCards.srsState,
      stability: srsCards.stability,
      difficulty: srsCards.difficulty,
      elapsedDays: srsCards.elapsedDays,
      scheduledDays: srsCards.scheduledDays,
      reps: srsCards.reps,
      lapses: srsCards.lapses,
      lastRating: srsCards.lastRating,
      nextReviewAt: srsCards.nextReviewAt,
      lastAnsweredAt: srsCards.lastAnsweredAt,
    })
    .from(srsCards)
    .where(
      and(
        eq(srsCards.characterId, auth.character.id),
        eq(srsCards.cardKey, cardKey),
      ),
    )
    .limit(1);

  if (!existing) {
    return apiError(404, "NOT_FOUND", "Kartu SRS tidak ditemukan.");
  }

  const now = Date.now();
  const scheduled = scheduleFsrsCard(existing, rating, now);

  await db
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
      nextReviewAt: scheduled.nextReviewAt,
      lastAnsweredAt: scheduled.lastAnsweredAt,
    })
    .where(
      and(
        eq(srsCards.id, existing.id),
        eq(srsCards.characterId, auth.character.id),
      ),
    );

  return NextResponse.json({
    srsFeedback: {
      cardKey,
      rating,
      ratingLabel: scheduled.ratingLabel,
      nextReviewAt: scheduled.nextReviewAt,
      intervalLabel: scheduled.intervalLabel,
    },
  });
}
