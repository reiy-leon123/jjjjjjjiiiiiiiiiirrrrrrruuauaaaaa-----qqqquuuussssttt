import { desc, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { PracticeDeckDTO } from "@/app/api/practice/decks/route";
import { PracticeClient } from "@/components/practice/PracticeClient";
import { AudioToggle } from "@/components/ui/AudioToggle";
import { db, practiceDecks, srsCards } from "@/db";
import type { LessonCategory, LessonJlptLevel, StudyMode } from "@/db/schema";
import { requireCharacterPage } from "@/lib/character-service";
import { getDojoLessonsForCharacter } from "@/lib/dojo-service";
import { getTodayQueueLessonIds } from "@/lib/goal-service";

export const dynamic = "force-dynamic";

const VALID_LEVELS = new Set<LessonJlptLevel>([
  "BASIC",
  "N5",
  "N4",
  "N3",
  "N2",
  "N1",
]);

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

interface PracticePageProps {
  searchParams: Promise<{ level?: string; focus?: string }>;
}

export default async function PracticePage({
  searchParams,
}: PracticePageProps) {
  const { character } = await requireCharacterPage();
  const { level: rawLevel, focus: rawFocus } = await searchParams;
  const initialFocusToday = rawFocus === "today";
  const normalizedLevel = rawLevel?.trim().toUpperCase() as
    | LessonJlptLevel
    | undefined;
  const initialLevel =
    normalizedLevel && VALID_LEVELS.has(normalizedLevel)
      ? normalizedLevel
      : null;

  const [dojoData, deckRows, srsRows, todayQueueLessonIds] = await Promise.all([
    getDojoLessonsForCharacter(character.id, {
      includeDetails: false,
      lightweight: true,
    }),
    db
      .select()
      .from(practiceDecks)
      .where(eq(practiceDecks.characterId, character.id))
      .orderBy(desc(practiceDecks.updatedAt))
      .limit(10),
    db
      .select({
        sourceType: srsCards.sourceType,
        sourceId: srsCards.sourceId,
        lastRating: srsCards.lastRating,
        lapses: srsCards.lapses,
        wrongCount: srsCards.wrongCount,
        correctCount: srsCards.correctCount,
        nextReviewAt: srsCards.nextReviewAt,
      })
      .from(srsCards)
      .where(eq(srsCards.characterId, character.id))
      .limit(3000),
    getTodayQueueLessonIds(character.id),
  ]);

  const initialDecks: PracticeDeckDTO[] = deckRows.map((row) => ({
    id: row.id,
    name: row.name,
    jlptLevels: parseJsonArray<LessonJlptLevel>(row.jlptLevelsJson),
    categories: parseJsonArray<LessonCategory>(row.categoriesJson),
    lessonIds: parseJsonArray<string>(row.lessonIdsJson),
    studyMode: row.studyMode as StudyMode,
    updatedAt: row.updatedAt,
  }));

  const now = Date.now();
  const leechLessonIds: string[] = [];
  let dueCount = 0;

  for (const row of srsRows) {
    if (row.nextReviewAt <= now) {
      dueCount += 1;
    }
    if (
      row.sourceType === "lesson" &&
      (row.lastRating === 1 ||
        row.lapses > 0 ||
        row.wrongCount > row.correctCount)
    ) {
      leechLessonIds.push(row.sourceId);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/hub"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-night-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Hub Utama</span>
        </Link>
        <AudioToggle />
      </div>

      <PracticeClient
        characterName={character.name}
        characterHeroId={character.heroId}
        characterGender={character.gender}
        preferredStudyMode={character.preferredStudyMode}
        lessons={dojoData.lessons}
        initialDecks={initialDecks}
        initialLevel={initialLevel}
        leechLessonIds={[...new Set(leechLessonIds)]}
        dueCardCount={dueCount}
        todayQueueLessonIds={todayQueueLessonIds}
        initialFocusToday={initialFocusToday}
      />
    </main>
  );
}
