import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { DojoClient } from "@/components/dojo/DojoClient";
import { AudioToggle } from "@/components/ui/AudioToggle";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { requireCharacterPage } from "@/lib/character-service";
import { getDojoLessonsForCharacter } from "@/lib/dojo-service";
import { getTodayQueueLessonIds } from "@/lib/goal-service";

export const dynamic = "force-dynamic";

interface DojoPageProps {
  searchParams: Promise<{ focus?: string }>;
}

export default async function DojoPage({ searchParams }: DojoPageProps) {
  const { character } = await requireCharacterPage();
  const [params, data, todayQueueLessonIds] = await Promise.all([
    searchParams,
    getDojoLessonsForCharacter(character.id),
    getTodayQueueLessonIds(character.id),
  ]);
  const initialFocusToday = params.focus === "today";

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

      <DojoClient
        characterName={character.name}
        initialLessons={data.lessons}
        initialSummary={data.summary}
        todayQueueLessonIds={todayQueueLessonIds}
        initialFocusToday={initialFocusToday}
      />

      <SiteFooter />
    </main>
  );
}
