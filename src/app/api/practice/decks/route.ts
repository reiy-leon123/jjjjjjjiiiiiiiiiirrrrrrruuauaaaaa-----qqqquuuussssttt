import { randomUUID } from "node:crypto";
import { and, count, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, practiceDecks } from "@/db";
import type { LessonCategory, LessonJlptLevel, StudyMode } from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import {
  deletePracticeDeckSchema,
  savePracticeDeckSchema,
} from "@/lib/validators";

const MAX_PRACTICE_DECKS = 10;

export interface PracticeDeckDTO {
  id: string;
  name: string;
  jlptLevels: LessonJlptLevel[];
  categories: LessonCategory[];
  lessonIds: string[];
  studyMode: StudyMode;
  updatedAt: number;
}

function parseJsonArray<T extends string>(raw: string): T[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is T => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function toDeckDTO(row: typeof practiceDecks.$inferSelect): PracticeDeckDTO {
  return {
    id: row.id,
    name: row.name,
    jlptLevels: parseJsonArray<LessonJlptLevel>(row.jlptLevelsJson),
    categories: parseJsonArray<LessonCategory>(row.categoriesJson),
    lessonIds: parseJsonArray<string>(row.lessonIdsJson),
    studyMode: row.studyMode,
    updatedAt: row.updatedAt,
  };
}

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rows = await db
    .select()
    .from(practiceDecks)
    .where(eq(practiceDecks.characterId, auth.character.id))
    .orderBy(desc(practiceDecks.updatedAt))
    .limit(MAX_PRACTICE_DECKS);

  return NextResponse.json({
    decks: rows.map(toDeckDTO),
  });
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

  const parsed = savePracticeDeckSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Data deck tidak valid.",
    );
  }

  const data = parsed.data;
  const now = Date.now();
  const uniqueLevels = [...new Set(data.jlptLevels)];
  const uniqueCategories = [...new Set(data.categories)];
  const uniqueLessons = [...new Set(data.lessonIds)];

  if (data.id) {
    const [updated] = await db
      .update(practiceDecks)
      .set({
        name: data.name,
        jlptLevelsJson: JSON.stringify(uniqueLevels),
        categoriesJson: JSON.stringify(uniqueCategories),
        lessonIdsJson: JSON.stringify(uniqueLessons),
        studyMode: data.studyMode,
        updatedAt: now,
      })
      .where(
        and(
          eq(practiceDecks.id, data.id),
          eq(practiceDecks.characterId, auth.character.id),
        ),
      )
      .returning();

    if (!updated) {
      return apiError(404, "NOT_FOUND", "Deck tidak ditemukan.");
    }

    return NextResponse.json({ deck: toDeckDTO(updated) });
  }

  const txResult = await db.transaction(async (tx) => {
    const [deckCount] = await tx
      .select({ value: count() })
      .from(practiceDecks)
      .where(eq(practiceDecks.characterId, auth.character.id));

    if ((deckCount?.value ?? 0) >= MAX_PRACTICE_DECKS) {
      return { conflict: true as const };
    }

    const [created] = await tx
      .insert(practiceDecks)
      .values({
        id: `deck-${randomUUID()}`,
        characterId: auth.character.id,
        name: data.name,
        jlptLevelsJson: JSON.stringify(uniqueLevels),
        categoriesJson: JSON.stringify(uniqueCategories),
        lessonIdsJson: JSON.stringify(uniqueLessons),
        studyMode: data.studyMode,
        updatedAt: now,
      })
      .returning();

    return { conflict: false as const, deck: created };
  });

  if (txResult.conflict || !txResult.deck) {
    return apiError(
      409,
      "CONFLICT",
      `Maksimal ${MAX_PRACTICE_DECKS} custom deck tersimpan per karakter.`,
    );
  }

  return NextResponse.json({ deck: toDeckDTO(txResult.deck) }, { status: 201 });
}

export async function DELETE(request: Request) {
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

  const parsed = deletePracticeDeckSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Permintaan hapus deck tidak valid.",
    );
  }

  const deleted = await db
    .delete(practiceDecks)
    .where(
      and(
        eq(practiceDecks.id, parsed.data.deckId),
        eq(practiceDecks.characterId, auth.character.id),
      ),
    )
    .returning({ id: practiceDecks.id });

  if (deleted.length === 0) {
    return apiError(404, "NOT_FOUND", "Deck tidak ditemukan.");
  }

  return NextResponse.json({ deletedId: parsed.data.deckId });
}
