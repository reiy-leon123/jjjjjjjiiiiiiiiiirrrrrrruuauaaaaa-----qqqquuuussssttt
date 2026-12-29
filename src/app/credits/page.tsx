import {
  ArrowLeft,
  BookOpen,
  Code2,
  ExternalLink,
  HeartHandshake,
  Scale,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentSession } from "@/lib/auth-guard";
import {
  CREATOR_CREDITS,
  CREDIT_CATEGORY_META,
  type CreatorCreditCategory,
  LEGAL_DISCLAIMERS,
  OPEN_SOURCE_LIBRARIES,
} from "@/lib/credits-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Apresiasi Kreator & Lisensi — Aruji Quest",
  description:
    "Daftar lengkap kreator gambar, musik, efek suara, model suara pelafalan, data guratan Kanji, serta pemberitahuan lisensi dan merek dagang Aruji Quest.",
};

const CATEGORY_ORDER: readonly CreatorCreditCategory[] = [
  "visual",
  "audio",
  "data",
];

export default async function CreditsPage() {
  const session = await getCurrentSession();
  const backHref = session ? "/hub" : "/";
  const backLabel = session ? "Kembali ke Hub Utama" : "Kembali ke Beranda";

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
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
          Halaman Publik · Atribusi Resmi
        </span>
      </div>

      <header className="rounded-3xl border border-slate-800 bg-night-900/90 p-6 shadow-xl shadow-black/40 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/35 bg-gold-400/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-gold-400 uppercase">
          <HeartHandshake className="h-4 w-4" />
          Terima Kasih Para Kreator
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-50 sm:text-4xl">
          Apresiasi Kreator &amp; Lisensi Aset
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-base">
          Aruji Quest (<span className="font-jp text-gold-400">主クエスト</span>
          ) terwujud berkat karya luar biasa dari para ilustrator, komposer,
          pembuat efek suara, pengembang sintesis suara, dan kontributor data
          terbuka. Halaman ini menyajikan tautan resmi menuju kreator serta
          ketentuan lisensi setiap aset yang aktif digunakan di aplikasi.
        </p>
      </header>

      <div className="mt-8 space-y-8">
        {CATEGORY_ORDER.map((category) => {
          const meta = CREDIT_CATEGORY_META[category];
          const items = CREATOR_CREDITS.filter(
            (credit) => credit.category === category,
          );

          return (
            <section key={category} className="space-y-4">
              <div className="border-b border-slate-800 pb-2">
                <h2 className="text-xl font-bold text-slate-100">
                  {meta.title}
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {meta.description}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {items.map((credit) => (
                  <article
                    key={credit.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-night-900/85 p-5 shadow-lg shadow-black/25"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-50">
                            {credit.name}
                          </h3>
                          {credit.nativeName ? (
                            <p className="font-jp text-xs text-slate-400">
                              {credit.nativeName}
                            </p>
                          ) : null}
                        </div>
                        <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                          {credit.licenseLabel}
                        </span>
                      </div>

                      <p className="text-xs font-semibold tracking-wide text-gold-400 uppercase">
                        {credit.role}
                      </p>

                      <p className="text-sm leading-relaxed text-slate-300">
                        {credit.assetsUsed}
                      </p>

                      {credit.officialAttribution ? (
                        <p className="rounded-xl border border-slate-800 bg-night-950/80 px-3 py-2 text-xs text-slate-300">
                          Kredit resmi:{" "}
                          <span className="font-jp font-semibold text-slate-100">
                            {credit.officialAttribution}
                          </span>
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800/80 pt-4">
                      <a
                        href={credit.creatorUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:from-crimson-500 hover:to-rose-500"
                      >
                        <span>Kunjungi Kreator</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>

                      {credit.extraLinks?.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-night-950/90 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
                        >
                          <span>{link.label}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}

                      <a
                        href={credit.licenseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-emerald-400/50 hover:text-emerald-300"
                      >
                        <Scale className="h-3.5 w-3.5" />
                        <span>Lihat Lisensi</span>
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}

        <section className="rounded-2xl border border-slate-800 bg-night-900/90 p-6">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <BookOpen className="h-5 w-5 text-gold-400" />
            <span>Pemberitahuan Merek Dagang &amp; Kepatuhan Lisensi</span>
          </h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300">
            {LEGAL_DISCLAIMERS.map((disclaimer) => (
              <p key={disclaimer}>{disclaimer}</p>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-night-900/80 p-6">
          <h2 className="inline-flex items-center gap-2 text-lg font-bold text-slate-100">
            <Code2 className="h-5 w-5 text-emerald-400" />
            <span>Pustaka Open-Source</span>
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {OPEN_SOURCE_LIBRARIES.map((lib) => (
              <a
                key={lib.name}
                href={lib.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl border border-slate-800 bg-night-950/80 p-3.5 transition hover:border-gold-400/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-100 transition group-hover:text-gold-400">
                    {lib.name}
                  </span>
                  <span className="rounded border border-slate-700 px-1.5 py-0.5 text-[11px] font-medium text-slate-300">
                    {lib.license}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{lib.role}</p>
              </a>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
