import { and, count, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import {
  adventureLogs,
  type Character,
  characters,
  db,
  JLPT_LEVELS,
  lessonProgress,
  type StageProgress,
  saveSlots,
  stageProgress,
} from "@/db";
import { resolveHeroId } from "./assets";
import type { AuthSession } from "./auth";
import { getCurrentSession } from "./auth-guard";
import { getCachedLessonsLight } from "./static-catalog-cache";

export interface DojoSummary {
  masteredCount: number;
  learningCount: number;
  totalLessons: number;
}

export interface HubProgressBundle {
  stageProgress: StageProgress[];
  dojoSummary: DojoSummary;
  saveSlotCount: number;
  adventureLogCount: number;
}

export async function getCharacterByUserId(
  userId: string,
): Promise<Character | null> {
  const [character] = await db
    .select()
    .from(characters)
    .where(eq(characters.userId, userId))
    .limit(1);
  if (!character) return null;
  return {
    ...character,
    heroId: resolveHeroId(character.heroId, character.gender),
  };
}

export function sortStageProgressByJlpt(
  rows: StageProgress[],
): StageProgress[] {
  return [...rows].sort(
    (a, b) =>
      JLPT_LEVELS.indexOf(a.jlptLevel) - JLPT_LEVELS.indexOf(b.jlptLevel),
  );
}

export async function getDojoSummary(
  characterId: string | null,
): Promise<DojoSummary> {
  if (!characterId) {
    const allLessons = await getCachedLessonsLight();
    return {
      masteredCount: 0,
      learningCount: 0,
      totalLessons: allLessons.length,
    };
  }

  const [allLessons, masteredRows, learningRows] = await Promise.all([
    getCachedLessonsLight(),
    db
      .select({ value: count() })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, characterId),
          eq(lessonProgress.status, "mastered"),
        ),
      ),
    db
      .select({ value: count() })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.characterId, characterId),
          eq(lessonProgress.status, "learning"),
        ),
      ),
  ]);

  return {
    masteredCount: masteredRows[0]?.value ?? 0,
    learningCount: learningRows[0]?.value ?? 0,
    totalLessons: allLessons.length,
  };
}

export async function getHubProgressBundle(
  characterId: string,
): Promise<HubProgressBundle> {
  const [stagesRaw, dojoSummary, saveRows, logRows] = await Promise.all([
    db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.characterId, characterId))
      .limit(10),
    getDojoSummary(characterId),
    db
      .select({ value: count() })
      .from(saveSlots)
      .where(eq(saveSlots.characterId, characterId)),
    db
      .select({ value: count() })
      .from(adventureLogs)
      .where(eq(adventureLogs.characterId, characterId)),
  ]);

  return {
    stageProgress: sortStageProgressByJlpt(stagesRaw),
    dojoSummary,
    saveSlotCount: saveRows[0]?.value ?? 0,
    adventureLogCount: logRows[0]?.value ?? 0,
  };
}

export async function requireAuthenticatedPage(): Promise<AuthSession> {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireCharacterPage(): Promise<{
  session: AuthSession;
  character: Character;
}> {
  const session = await requireAuthenticatedPage();
  const character = await getCharacterByUserId(session.user.id);
  if (!character) {
    redirect("/create-character");
  }
  return { session, character };
}
