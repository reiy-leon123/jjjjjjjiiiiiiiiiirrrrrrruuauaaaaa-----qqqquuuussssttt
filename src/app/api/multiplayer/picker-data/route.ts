import { asc, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, lessonProgress, lessons, practiceDecks, srsCards } from "@/db";
import { getKanjiTheme, KANJI_THEME_LABELS } from "@/db/lessons/kanji-themes";
import type {
  LessonCategory,
  LessonJlptLevel,
  LessonStatus,
} from "@/db/schema";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import type { PickerDeckItem, PickerLessonItem } from "@/lib/mp-picker";

function parseStringArray<T extends string>(raw: string): T[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is T => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const characterId = auth.character.id;

  const [lessonRows, progressRows, srsRows, deckRows] = await Promise.all([
    db
      .select({
        id: lessons.id,
        category: lessons.category,
        jlptLevel: lessons.jlptLevel,
        symbol: lessons.symbol,
        reading: lessons.reading,
        meaning: lessons.meaning,
        orderIndex: lessons.orderIndex,
      })
      .from(lessons)
      .orderBy(asc(lessons.orderIndex))
      .limit(2000),
    db
      .select({
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.characterId, characterId))
      .limit(2000),
    db
      .select({
        sourceType: srsCards.sourceType,
        sourceId: srsCards.sourceId,
        lastRating: srsCards.lastRating,
        lapses: srsCards.lapses,
        wrongCount: srsCards.wrongCount,
        correctCount: srsCards.correctCount,
      })
      .from(srsCards)
      .where(eq(srsCards.characterId, characterId))
      .limit(2000),
    db
      .select({
        id: practiceDecks.id,
        name: practiceDecks.name,
        jlptLevelsJson: practiceDecks.jlptLevelsJson,
        categoriesJson: practiceDecks.categoriesJson,
        lessonIdsJson: practiceDecks.lessonIdsJson,
      })
      .from(practiceDecks)
      .where(eq(practiceDecks.characterId, characterId))
      .orderBy(desc(practiceDecks.updatedAt))
      .limit(10),
  ]);

  const progressMap = new Map<string, LessonStatus>(
    progressRows.map((row) => [row.lessonId, row.status]),
  );

  const items: PickerLessonItem[] = lessonRows.map((lesson) => {
    const theme = getKanjiTheme(lesson);
    return {
      id: lesson.id,
      category: lesson.category,
      jlptLevel: lesson.jlptLevel,
      symbol: lesson.symbol,
      reading: lesson.reading,
      meaning: lesson.meaning,
      theme,
      themeLabel: theme ? KANJI_THEME_LABELS[theme] : null,
      status: progressMap.get(lesson.id) ?? "new",
      orderIndex: lesson.orderIndex,
    };
  });

  const leechSet = new Set<string>();
  for (const row of srsRows) {
    if (
      row.sourceType === "lesson" &&
      (row.lastRating === 1 ||
        row.lapses > 0 ||
        row.wrongCount > row.correctCount)
    ) {
      leechSet.add(row.sourceId);
    }
  }

  const decks: PickerDeckItem[] = deckRows.map((row) => ({
    id: row.id,
    name: row.name,
    jlptLevels: parseStringArray<LessonJlptLevel>(row.jlptLevelsJson),
    categories: parseStringArray<LessonCategory>(row.categoriesJson),
    lessonIds: parseStringArray<string>(row.lessonIdsJson),
  }));

  return NextResponse.json({
    lessons: items,
    leechLessonIds: [...leechSet],
    decks,
  });
}
