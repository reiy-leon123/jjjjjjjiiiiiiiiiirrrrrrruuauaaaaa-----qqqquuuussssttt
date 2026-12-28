import { and, count, eq } from "drizzle-orm";
import { ArrowLeft, Compass, Flag, Heart, Sparkles } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, JLPT_LEVELS, questions, stageProgress } from "@/db";
import { JLPT_ZONE_META } from "@/lib/assets";
import { requireCharacterPage } from "@/lib/character-service";
import { parseJlptLevelParam } from "@/lib/validators";

interface AdventurePageProps {
  params: Promise<{ jlptLevel: string }>;
}

export default async function AdventureZonePage({
  params,
}: AdventurePageProps) {
  const { character } = await requireCharacterPage();
  const { jlptLevel: rawParam } = await params;
  const jlptLevel = parseJlptLevelParam(rawParam);

  if (!jlptLevel) {
    notFound();
  }

  const [stageRows, questionCountRow] = await Promise.all([
    db
      .select()
      .from(stageProgress)
      .where(
        and(
          eq(stageProgress.characterId, character.id),
          eq(stageProgress.jlptLevel, jlptLevel),
        ),
      )
      .limit(1),
    db
      .select({ value: count() })
      .from(questions)
      .where(eq(questions.jlptLevel, jlptLevel)),
  ]);

  const stage = stageRows[0];
  const zoneMeta = JLPT_ZONE_META[jlptLevel];
  const questionTotal = questionCountRow[0]?.value ?? 0;

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/hub"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-night-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Hub Utama</span>
        </Link>

        <div className="flex flex-wrap gap-1.5">
          {JLPT_LEVELS.map((lvl) => (
            <Link
              key={lvl}
              href={`/adventure/${lvl}`}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                lvl === jlptLevel
                  ? "bg-crimson-600 text-white"
                  : "border border-slate-800 bg-night-900 text-slate-300 hover:border-gold-400/50"
              }`}
            >
              {lvl}
            </Link>
          ))}
        </div>
      </div>

      <section className="mt-6 rounded-3xl border border-slate-800 bg-night-900/95 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-crimson-500/35 bg-crimson-500/15">
              <Compass className="h-6 w-6 text-rose-400" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wider text-gold-400 uppercase">
                Zona Petualangan · {zoneMeta.rankTag}
              </p>
              <h1 className="text-2xl font-bold text-slate-50">
                JLPT {jlptLevel} — {zoneMeta.label}
              </h1>
              <p className="text-sm text-slate-400">{zoneMeta.subtitle}</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/35 bg-gold-500/10 px-3.5 py-1 text-xs font-semibold text-gold-400">
            <Sparkles className="h-3.5 w-3.5" />
            Engine PixiJS v8 Aktif di Fase 2
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Flag className="h-3.5 w-3.5 text-gold-400" />
              Posisi Zona
            </div>
            <p className="mt-1 text-lg font-bold text-slate-50">
              Stage {stage?.currentStage ?? 1} · CP {stage?.lastCheckpoint ?? 0}
            </p>
            <p className="text-xs text-slate-400">
              Checkpoint tertinggi: CP {stage?.highestCheckpoint ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Heart className="h-3.5 w-3.5 text-emerald-400" />
              HP Tersisa ({character.name})
            </div>
            <p className="mt-1 text-lg font-bold text-emerald-400">
              {stage?.currentHp ?? character.maxHp} / {character.maxHp}
            </p>
            <p className="text-xs text-slate-400">
              ATK {character.atk} · DEF {character.def}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
            <p className="text-xs text-slate-400">Bank Soal Siap Pakai</p>
            <p className="mt-1 text-lg font-bold text-rose-400">
              {questionTotal} Soal {jlptLevel}
            </p>
            <p className="text-xs text-slate-400">
              Ter-seed di SQLite, diverifikasi di server
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-dashed border-slate-700 bg-night-950/70 p-6 text-center">
          <p className="text-sm font-semibold text-slate-200">
            Kanvas 2D Runner &amp; Sistem Combat Pertarungan Kuis
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Pada Fase 2, karakter {character.name} akan berlari di jalur
            parallax PixiJS v8, melawan monster dengan kuis 4 opsi berbatas
            waktu, serta membuka Jalan Pintas dan Auto-Save Checkpoint di zona{" "}
            {jlptLevel} ini.
          </p>
        </div>
      </section>
    </main>
  );
}
