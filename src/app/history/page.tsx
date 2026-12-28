import { desc, eq } from "drizzle-orm";
import { ArrowLeft, History, Save, Sparkles } from "lucide-react";
import Link from "next/link";
import { adventureLogs, db, saveSlots } from "@/db";
import { requireCharacterPage } from "@/lib/character-service";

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
            Save/Load &amp; Grimoire di Fase 2–3
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Save className="h-4 w-4 text-gold-400" />
              <span>Slot Simpan ({slots.length})</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {slots.length === 0
                ? "Belum ada slot simpan. Auto-save dan hingga 3 slot manual akan tercipta saat mencapai checkpoint di Mode Petualangan (Fase 2)."
                : `Tersedia ${slots.length} snapshot simpan untuk dimuat ulang.`}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <History className="h-4 w-4 text-emerald-400" />
              <span>Catatan Petualangan ({logs.length})</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {logs.length === 0
                ? "Belum ada sesi petualangan tercatat. Riwayat monster dikalahkan, akurasi kuis, dan Grimoire soal sulit akan muncul otomatis."
                : `Tersedia ${logs.length} log sesi petualangan terbaru.`}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
