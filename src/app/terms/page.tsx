import {
  ArrowLeft,
  BookOpen,
  FileText,
  RefreshCw,
  Scale,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ketentuan Layanan — Aruji Quest",
  description:
    "Syarat dan ketentuan penggunaan platform belajar bahasa Jepang RPG Aruji Quest, aturan akun, anti-cheat, etika multiplayer, dan hak kekayaan intelektual.",
};

const LAST_UPDATED = "30 Desember 2026";

export default async function TermsPage() {
  const session = await getCurrentSession();
  const backHref = session ? "/hub" : "/";
  const backLabel = session ? "Kembali ke Hub Utama" : "Kembali ke Beranda";

  return (
    <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-night-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{backLabel}</span>
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-200">
          <Scale className="h-3.5 w-3.5" />
          Dokumen Publik · Ketentuan
        </span>
      </div>

      <header className="rounded-3xl border border-slate-800 bg-night-900/90 p-6 shadow-xl shadow-black/40 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/35 bg-gold-400/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-gold-400 uppercase">
          <FileText className="h-4 w-4" />
          Aturan Penggunaan
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-50 sm:text-4xl">
          Ketentuan Layanan
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
          Selamat datang di Aruji Quest (
          <span className="font-jp text-gold-400">主クエスト</span>). Dengan
          membuat akun atau menggunakan layanan kami, Anda menyetujui ketentuan
          penggunaan berikut agar komunitas belajar tetap aman, adil, dan
          nyaman.
        </p>
        <p className="mt-4 text-xs text-slate-400">
          Terakhir diperbarui: {LAST_UPDATED}
        </p>
      </header>

      <div className="mt-8 space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <Scale className="h-5 w-5 text-gold-400" />
            <span>1. Penerimaan Ketentuan</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Penggunaan aplikasi web Aruji Quest tunduk pada Ketentuan Layanan
            ini serta{" "}
            <Link
              href="/privacy"
              className="font-medium text-gold-400 underline decoration-gold-400/50 underline-offset-4 transition hover:text-amber-300"
            >
              Kebijakan Privasi
            </Link>{" "}
            kami. Apabila Anda tidak menyetujui salah satu bagian ketentuan ini,
            mohon hentikan penggunaan layanan.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <UserCheck className="h-5 w-5 text-emerald-400" />
            <span>2. Akun &amp; Keamanan</span>
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              Anda bertanggung jawab menjaga kerahasiaan kata sandi maupun akses
              akun Google yang ditautkan ke Aruji Quest.
            </li>
            <li>
              Setiap akun menerapkan kebijakan{" "}
              <strong className="text-slate-100">satu sesi aktif</strong> pada
              satu waktu. Masuk dari perangkat lain akan otomatis mengakhiri
              sesi sebelumnya.
            </li>
            <li>
              Dilarang membuat akun secara otomatis (bot), mendaftar massal,
              atau menyalahgunakan fitur pemulihan kata sandi dan pengiriman
              email.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <ShieldAlert className="h-5 w-5 text-rose-400" />
            <span>3. Aturan Permainan, Anti-Cheat &amp; Etika Multiplayer</span>
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              Seluruh hasil pertarungan, perhitungan EXP, koin, inventory,
              transaksi Shop, dan skor leaderboard diverifikasi langsung oleh
              server.
            </li>
            <li>
              Dilarang memanipulasi permintaan API, mengeksploitasi celah sistem
              atau bug, menggunakan skrip otomatisasi, maupun mencoba membobol
              keamanan layanan.
            </li>
            <li>
              Dalam fitur obrolan global serta mode Co-op/Versus, pengguna wajib
              menjaga etika komunikasi dan dilarang mengirim spam, pelecehan,
              ujaran kebencian, konten tidak pantas, atau tautan berbahaya.
            </li>
            <li>
              Pengelola berhak membatasi fitur, mereset progres yang diperoleh
              secara tidak sah, atau menangguhkan akun yang melanggar ketentuan
              ini.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <BookOpen className="h-5 w-5 text-sky-400" />
            <span>4. Konten Pendidikan &amp; Kekayaan Intelektual</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Aruji Quest adalah aplikasi edukasi independen untuk belajar bahasa
            Jepang dan tidak berafiliasi dengan, disponsori oleh, atau mewakili
            penyelenggara resmi JLPT (The Japan Foundation &amp; Japan
            Educational Exchanges and Services / JEES). Atribusi serta lisensi
            resmi untuk seluruh aset visual, audio, dan data urutan guratan
            Kanji tercantum pada halaman{" "}
            <Link
              href="/credits"
              className="font-medium text-gold-400 underline decoration-gold-400/50 underline-offset-4 transition hover:text-amber-300"
            >
              Kreator &amp; Lisensi
            </Link>
            .
          </p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/80 p-6">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <RefreshCw className="h-5 w-5 text-amber-300" />
            <span>5. Ketersediaan Layanan &amp; Perubahan Ketentuan</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Layanan Aruji Quest disediakan sebagaimana adanya (<em>as-is</em>)
            untuk tujuan pembelajaran. Kami dapat melakukan pemeliharaan,
            penyesuaian fitur, atau perubahan kurikulum secara berkala. Setiap
            pembaruan pada Ketentuan Layanan ini akan ditampilkan di halaman ini
            beserta tanggal pembaruan terbaru.
          </p>
        </section>
      </div>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5 text-xs text-slate-400">
        <p>Aruji Quest · Terakhir diperbarui {LAST_UPDATED}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/privacy"
            className="font-medium text-slate-200 underline decoration-slate-600 underline-offset-4 transition hover:text-gold-400"
          >
            Kebijakan Privasi
          </Link>
          <Link
            href="/credits"
            className="font-medium text-slate-200 underline decoration-slate-600 underline-offset-4 transition hover:text-gold-400"
          >
            Kreator &amp; Lisensi
          </Link>
        </div>
      </footer>
    </main>
  );
}
