import {
  ArrowRight,
  BookOpen,
  Compass,
  History,
  ScrollText,
  Swords,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CharacterAvatar } from "@/components/ui/CharacterAvatar";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { getCurrentSession } from "@/lib/auth-guard";
import { getCharacterByUserId } from "@/lib/character-service";

export default async function HomePage() {
  const session = await getCurrentSession();
  if (session) {
    const character = await getCharacterByUserId(session.user.id);
    redirect(character ? "/hub" : "/create-character");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-between gap-10 px-4 py-12 sm:px-6 lg:px-8">
      <div className="my-auto grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <section className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-crimson-500/40 bg-crimson-500/10 px-4 py-1.5 text-xs font-semibold tracking-wider text-rose-200 uppercase">
            <ScrollText className="h-4 w-4 text-gold-400" />
            2D Side-Scrolling Runner RPG · JLPT N5–N1
          </div>

          <div className="space-y-3">
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-50 sm:text-5xl">
              Aruji Quest{" "}
              <span className="font-jp block text-gold-400 sm:inline">
                主クエスト
              </span>
            </h1>
            <p className="text-lg font-medium text-amber-200/90">
              &ldquo;Langkah demi Langkah Menuju Master Nihongo.&rdquo;
            </p>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Pelajari Hiragana, Katakana, dan Kanji lengkap dengan trik hafal
              cepat di Dojo, lalu uji ketangkasanmu mengalahkan monster dan
              membuka jalan pintas di seluruh zona JLPT N5 hingga N1.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-crimson-600/30 transition hover:from-crimson-500 hover:to-rose-500"
            >
              <span>Mulai Petualangan</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-night-900/90 px-6 py-3.5 text-sm font-semibold text-slate-100 transition hover:border-gold-400/60 hover:text-gold-400"
            >
              Masuk ke Base Camp
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-night-900/80 p-4">
              <BookOpen className="h-5 w-5 text-emerald-400" />
              <p className="mt-2 text-sm font-bold text-slate-100">
                Dojo Mnemonik
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Trik hafal bahasa Indonesia untuk Hiragana, Katakana, dan Kanji.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-night-900/80 p-4">
              <Swords className="h-5 w-5 text-rose-400" />
              <p className="mt-2 text-sm font-bold text-slate-100">
                Bebas Pindah JLPT
              </p>
              <p className="mt-1 text-xs text-slate-400">
                1 karakter global dengan checkpoint terpisah untuk N5–N1.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-night-900/80 p-4">
              <History className="h-5 w-5 text-gold-400" />
              <p className="mt-2 text-sm font-bold text-slate-100">
                Progres Tersimpan
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Auto-save checkpoint, slot simpan manual, dan riwayat soal SRS.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5">
          <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-night-900/90 p-6 shadow-2xl shadow-black/60">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wider text-gold-400 uppercase">
                  Pahlawan Utama
                </p>
                <p className="text-lg font-bold text-slate-50">4 Hero Unik</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                <Compass className="h-3.5 w-3.5" />5 Zona Siap
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 text-center">
                <CharacterAvatar heroId="kenji" size="lg" className="h-36" />
                <p className="text-xs font-semibold text-slate-200">
                  Kenji{" "}
                  <span className="block font-normal text-slate-400">
                    Pendekar Pedang
                  </span>
                </p>
              </div>
              <div className="space-y-1.5 text-center">
                <CharacterAvatar heroId="yuki" size="lg" className="h-36" />
                <p className="text-xs font-semibold text-slate-200">
                  Yuki{" "}
                  <span className="block font-normal text-slate-400">
                    Kunoichi
                  </span>
                </p>
              </div>
              <div className="space-y-1.5 text-center">
                <CharacterAvatar heroId="fist" size="lg" className="h-36" />
                <p className="text-xs font-semibold text-slate-200">
                  Ryuji{" "}
                  <span className="block font-normal text-slate-400">
                    Petarung Tinju
                  </span>
                </p>
              </div>
              <div className="space-y-1.5 text-center">
                <CharacterAvatar heroId="onmyouji" size="lg" className="h-36" />
                <p className="text-xs font-semibold text-slate-200">
                  Hana{" "}
                  <span className="block font-normal text-slate-400">
                    Onmyouji Chibi
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-slate-800 bg-night-950/90 py-2.5">
                <p className="text-xs text-slate-400">Level Awal</p>
                <p className="text-base font-bold text-gold-400">Lv. 1</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-night-950/90 py-2.5">
                <p className="text-xs text-slate-400">Materi Dojo</p>
                <p className="text-base font-bold text-emerald-400">
                  1.117 Materi
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-night-950/90 py-2.5">
                <p className="text-xs text-slate-400">Bank Soal</p>
                <p className="text-base font-bold text-rose-400">N5 – N1</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <SiteFooter />
    </main>
  );
}
