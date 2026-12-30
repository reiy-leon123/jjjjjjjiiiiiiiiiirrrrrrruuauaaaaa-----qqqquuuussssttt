import {
  ArrowLeft,
  Database,
  FileText,
  Globe,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — Aruji Quest",
  description:
    "Penjelasan mengenai data yang dikumpulkan, penggunaan Google OAuth, keamanan akun, layanan pihak ketiga, serta hak pengguna di Aruji Quest.",
};

const LAST_UPDATED = "30 Desember 2026";

export default async function PrivacyPage() {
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
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          Dokumen Publik · Privasi
        </span>
      </div>

      <header className="rounded-3xl border border-slate-800 bg-night-900/90 p-6 shadow-xl shadow-black/40 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/35 bg-gold-400/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-gold-400 uppercase">
          <Lock className="h-4 w-4" />
          Perlindungan Data Pemain
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-50 sm:text-4xl">
          Kebijakan Privasi
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
          Aruji Quest (<span className="font-jp text-gold-400">主クエスト</span>
          ) menghormati privasi setiap pemain. Dokumen ini menjelaskan secara
          ringkas data apa saja yang kami kumpulkan, bagaimana data tersebut
          digunakan, serta kendali yang Anda miliki atas akun Anda.
        </p>
        <p className="mt-4 text-xs text-slate-400">
          Terakhir diperbarui: {LAST_UPDATED}
        </p>
      </header>

      <div className="mt-8 space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <Database className="h-5 w-5 text-gold-400" />
            <span>1. Data yang Kami Kumpulkan</span>
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              <strong className="text-slate-100">Data Akun:</strong> nama akun,
              alamat email, status verifikasi email, dan hash kata sandi (
              <code className="rounded bg-night-950 px-1.5 py-0.5 text-xs text-amber-200">
                scrypt
              </code>
              ; kami tidak pernah menyimpan kata sandi dalam bentuk teks asli).
            </li>
            <li>
              <strong className="text-slate-100">
                Google OAuth (Opsional):
              </strong>{" "}
              bila Anda memilih masuk atau menautkan akun Google, kami hanya
              meminta cakupan dasar{" "}
              <code className="rounded bg-night-950 px-1.5 py-0.5 text-xs text-amber-200">
                openid
              </code>
              ,{" "}
              <code className="rounded bg-night-950 px-1.5 py-0.5 text-xs text-amber-200">
                email
              </code>
              , dan{" "}
              <code className="rounded bg-night-950 px-1.5 py-0.5 text-xs text-amber-200">
                profile
              </code>
              . Kami tidak mengakses Gmail, Google Drive, Kalender, atau Kontak
              Anda.
            </li>
            <li>
              <strong className="text-slate-100">
                Progres Belajar &amp; Permainan:
              </strong>{" "}
              profil karakter, level, EXP, koin, inventory, progres zona JLPT
              N5–N1, riwayat latihan SRS/FSRS, log petualangan, peringkat
              leaderboard, serta pesan obrolan multiplayer yang Anda kirimkan.
            </li>
            <li>
              <strong className="text-slate-100">Data Teknis Keamanan:</strong>{" "}
              cookie sesi{" "}
              <code className="rounded bg-night-950 px-1.5 py-0.5 text-xs text-amber-200">
                HttpOnly
              </code>
              , ringkasan hash alamat IP untuk pembatasan laju permintaan (
              <em>rate limiting</em>), serta token verifikasi anti-bot
              Cloudflare Turnstile.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <span>2. Tujuan Penggunaan Data</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Seluruh data digunakan semata-mata untuk mengoperasikan dan
            melindungi layanan Aruji Quest, meliputi:
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
            <li>Autentikasi akun dan pemulihan kata sandi melalui email.</li>
            <li>
              Menegakkan kebijakan satu sesi aktif per akun demi keamanan.
            </li>
            <li>
              Menyimpan dan menyinkronkan progres belajar lintas perangkat.
            </li>
            <li>
              Validasi permainan di sisi server (<em>server-authoritative</em>{" "}
              anti-cheat), peringkat leaderboard, serta pencegahan spam dan
              penyalahgunaan.
            </li>
          </ul>
          <p className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            Kami tidak menjual, menyewakan, atau memperdagangkan data pribadi
            Anda kepada pihak ketiga maupun pengiklan.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <Globe className="h-5 w-5 text-sky-400" />
            <span>3. Layanan Infrastruktur Pihak Ketiga</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Untuk menjalankan aplikasi secara andal dan aman, Aruji Quest
            menggunakan penyedia infrastruktur berikut:
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              <strong className="text-slate-100">Vercel:</strong> hosting
              aplikasi web dan eksekusi API.
            </li>
            <li>
              <strong className="text-slate-100">Turso (libSQL):</strong>{" "}
              penyimpanan basis data akun dan progres permainan.
            </li>
            <li>
              <strong className="text-slate-100">Cloudflare:</strong> DNS,
              pengiriman aset statis (R2), server multiplayer real-time
              (Workers), dan proteksi bot (Turnstile).
            </li>
            <li>
              <strong className="text-slate-100">Resend:</strong> pengiriman
              email transaksional khusus tautan reset kata sandi saat Anda
              memintanya.
            </li>
            <li>
              <strong className="text-slate-100">Google OAuth:</strong> hanya
              digunakan apabila Anda memilih masuk atau menautkan akun Google.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <FileText className="h-5 w-5 text-amber-300" />
            <span>4. Kepatuhan Kebijakan Data Pengguna Google API</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Penggunaan dan transfer informasi yang diterima dari Google API oleh
            Aruji Quest mematuhi{" "}
            <strong className="text-slate-100">
              Google API Services User Data Policy
            </strong>
            , termasuk persyaratan{" "}
            <strong className="text-slate-100">Limited Use</strong>. Data
            identitas dari Google (nama, email, dan ID akun Google) hanya
            digunakan untuk keperluan autentikasi dan pengelolaan akun Anda di
            dalam Aruji Quest.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/85 p-6 shadow-lg shadow-black/25">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <Lock className="h-5 w-5 text-rose-400" />
            <span>5. Keamanan, Retensi &amp; Hak Pengguna</span>
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              Seluruh komunikasi dikirim melalui koneksi terenkripsi HTTPS/TLS,
              kata sandi disimpan dalam bentuk hash{" "}
              <code className="rounded bg-night-950 px-1.5 py-0.5 text-xs text-amber-200">
                scrypt
              </code>
              , dan cookie sesi dilindungi atribut keamanan standar browser.
            </li>
            <li>
              Tautan reset kata sandi hanya berlaku selama{" "}
              <strong className="text-slate-100">30 menit</strong>, bersifat
              sekali pakai, dan otomatis mencabut seluruh sesi lama setelah kata
              sandi baru berhasil disimpan.
            </li>
            <li>
              Anda dapat mengubah atau mengatur kata sandi serta menautkan atau
              melepas tautan akun Google secara mandiri melalui menu{" "}
              <strong className="text-slate-100">Akun</strong> di Base Camp (
              <code className="rounded bg-night-950 px-1.5 py-0.5 text-xs text-amber-200">
                /hub
              </code>
              ).
            </li>
            <li>
              Data akun dan progres disimpan selama akun aktif. Anda berhak
              meminta penghapusan akun beserta data pribadi terkait melalui
              pengelola Aruji Quest.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/80 p-6">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <Mail className="h-5 w-5 text-gold-400" />
            <span>6. Kontak Pengelola</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Untuk pertanyaan mengenai privasi, koreksi data, atau permintaan
            penghapusan akun, silakan hubungi pengelola melalui email dukungan
            resmi domain{" "}
            <strong className="text-slate-100">aruji-quest.web.id</strong> (
            <a
              href="mailto:noreply@aruji-quest.web.id"
              className="font-medium text-gold-400 underline decoration-gold-400/50 underline-offset-4 transition hover:text-amber-300"
            >
              aruji-quest.web.id
            </a>
            ).
          </p>
        </section>
      </div>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5 text-xs text-slate-400">
        <p>Aruji Quest · Terakhir diperbarui {LAST_UPDATED}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/terms"
            className="font-medium text-slate-200 underline decoration-slate-600 underline-offset-4 transition hover:text-gold-400"
          >
            Ketentuan Layanan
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
