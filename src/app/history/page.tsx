import { desc, eq } from "drizzle-orm";
import { ArrowLeft, History, Sparkles } from "lucide-react";
import Link from "next/link";
import { SaveSlotsPanel } from "@/components/history/SaveSlotsPanel";
import { adventureLogs, db, saveSlots } from "@/db";
import { requireCharacterPage } from "@/lib/character-service";

export const dynamic = "force-dynamic";

const OUTCOME_LABEL: Record<string, { label: string; className: string }> = {
  checkpoint: {
    label: "Checkpoint",
    className: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
  },
  saved: {
    label: "Simpan Manual",
    className: "border-gold-400/35 bg-gold-500/15 text-gold-400",
  },
  game_over: {
    label: "Tumbang",
    className: "border-rose-500/35 bg-rose-500/15 text-rose-300",
  },
  stage_clear: {
    label: "Stage Selesai",
    className: "border-sky-500/35 bg-sky-500/15 text-sky-300",
  },
};

export default async function HistoryPage() {
  const { character } = await requireCharacterPage();

  const [slots, logs] = await Promise.all([
    db
      .select()
      .from(saveSlots)
      .where(eq(saveSlots.characterId, character.id))
      .orderBy(desc(saveSlots.savedAt))
      .limit(10),
    db
      .select()
      .from(adventureLogs)
      .where(eq(adventureLogs.characterId, character.id))
      .orderBy(desc(adventureLogs.createdAt))
      .limit(20),
  ]);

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
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gold-500/35 bg-gold-500/15">
              <History className="h-6 w-6 text-gold-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-50">
                Riwayat &amp; Save/Load
              </h1>
              <p className="text-sm text-slate-400">
                Rekam jejak petualangan dan slot simpan milik {character.name}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/35 bg-gold-500/10 px-3.5 py-1 text-xs font-semibold text-gold-400">
            <Sparkles className="h-3.5 w-3.5" />
            Grimoire Soal &amp; SRS Aktif di Fase 3
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-5">
            <SaveSlotsPanel initialSlots={slots} />
          </div>

          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <History className="h-4 w-4 text-emerald-400" />
              <span>Catatan Petualangan Terbaru ({logs.length})</span>
            </div>

            {logs.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-800 px-4 py-6 text-center text-xs text-slate-400">
                Belum ada sesi petualangan tercatat. Selesaikan pertempuran atau
                capai Checkpoint untuk mengisi riwayat otomatis.
              </p>
            ) : (
              <ul className="mt-3 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {logs.map((log) => {
                  const badge = OUTCOME_LABEL[log.outcome] ?? {
                    label: log.outcome,
                    className: "border-slate-700 bg-slate-800 text-slate-300",
                  };
                  return (
                    <li
                      key={log.id}
                      className="rounded-xl border border-slate-800 bg-night-900/90 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-100">
                          {log.jlptLevel} · CP {log.startedFromCheckpoint} → CP{" "}
                          {log.endedAtCheckpoint}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-400">
                        Monster: {log.monstersDefeated} · Benar:{" "}
                        <span className="text-emerald-300">
                          {log.questionsCorrect}
                        </span>{" "}
                        · Salah:{" "}
                        <span className="text-rose-300">
                          {log.questionsWrong}
                        </span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
