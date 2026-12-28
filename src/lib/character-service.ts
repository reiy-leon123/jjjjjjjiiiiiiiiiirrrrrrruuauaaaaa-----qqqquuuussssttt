import { and, count, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import {
  adventureLogs,
  type Character,
  characters,
  db,
  JLPT_LEVELS,
  lessonProgress,
  lessons,
  type StageProgress,
  saveSlots,
  stageProgress,
} from "@/db";
import type { AuthSession } from "./auth";
import { getCurrentSession } from "./auth-guard";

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
  return character ?? null;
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
  const [totalRow] = await db.select({ value: count() }).from(lessons);
  const totalLessons = totalRow?.value ?? 0;

  if (!characterId) {
    return { masteredCount: 0, learningCount: 0, totalLessons };
  }

  const [masteredRow] = await db
    .select({ value: count() })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.characterId, characterId),
        eq(lessonProgress.status, "mastered"),
      ),
    );

  const [learningRow] = await db
    .select({ value: count() })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.characterId, characterId),
        eq(lessonProgress.status, "learning"),
      ),
    );

  return {
    masteredCount: masteredRow?.value ?? 0,
    learningCount: learningRow?.value ?? 0,
    totalLessons,
  };
}

export async function getHubProgressBundle(
  characterId: string,
): Promise<HubProgressBundle> {
  const [stagesRaw, dojoSummary, saveRows, logRows] = await Promise.all([
    db
      .select()
      .from(stageProgress)
      .where(eq(stageProgress.characterId, characterId)),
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
