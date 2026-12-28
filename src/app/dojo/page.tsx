import { asc, count } from "drizzle-orm";
import { ArrowLeft, BookOpen, Sparkles } from "lucide-react";
import Link from "next/link";
import { db, lessons } from "@/db";
import { getDojoSummary, requireCharacterPage } from "@/lib/character-service";

export default async function DojoPage() {
  const { character } = await requireCharacterPage();
  const [summary, categoryCounts, sampleLessons] = await Promise.all([
    getDojoSummary(character.id),
    db
      .select({
        category: lessons.category,
        total: count(),
      })
      .from(lessons)
      .groupBy(lessons.category),
    db.select().from(lessons).orderBy(asc(lessons.orderIndex)).limit(6),
  ]);

  const countMap = new Map(categoryCounts.map((c) => [c.category, c.total]));

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/hub"
        className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-night-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Hub Utama</span>
      </Link>

      <section className="mt-6 rounded-3xl border border-slate-800 bg-night-900/95 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/15">
              <BookOpen className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-50">
                Dojo Pembelajaran
              </h1>
              <p className="text-sm text-slate-400">
                {summary.masteredCount} / {summary.totalLessons} huruf dikuasai
                oleh {character.name}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/35 bg-gold-500/10 px-3.5 py-1 text-xs font-semibold text-gold-400">
            <Sparkles className="h-3.5 w-3.5" />
            Interaktif Penuh di Fase 3
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
            <p className="text-xs text-slate-400">Hiragana Dasar</p>
            <p className="mt-1 text-xl font-bold text-emerald-400">
              {countMap.get("hiragana") ?? 0} Huruf
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
            <p className="text-xs text-slate-400">Katakana Dasar</p>
            <p className="mt-1 text-xl font-bold text-sky-400">
              {countMap.get("katakana") ?? 0} Huruf
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
            <p className="text-xs text-slate-400">Kanji N5</p>
            <p className="mt-1 text-xl font-bold text-gold-400">
              {countMap.get("kanji") ?? 0} Huruf
            </p>
          </div>
        </div>

        <div className="mt-6">
          <h2 className="text-sm font-semibold tracking-wider text-slate-300 uppercase">
            Cuplikan Materi Ter-seed di Database
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sampleLessons.map((lesson) => (
              <div
                key={lesson.id}
                className="rounded-2xl border border-slate-800 bg-night-950/75 p-4"
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-jp text-3xl font-bold text-slate-50">
                    {lesson.symbol}
                  </span>
                  <span className="rounded-md bg-night-850 px-2 py-0.5 text-xs font-semibold text-gold-400">
                    {lesson.reading}
                  </span>
                </div>
                <p className="mt-2 text-xs font-medium text-slate-200">
                  {lesson.meaning}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {lesson.mnemonicTrick}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
