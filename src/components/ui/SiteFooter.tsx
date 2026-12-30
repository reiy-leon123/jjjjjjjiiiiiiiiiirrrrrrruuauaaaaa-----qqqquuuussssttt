import { ArrowRight, ExternalLink, HeartHandshake } from "lucide-react";
import Link from "next/link";
import {
  CREATOR_CREDITS,
  CREDIT_CATEGORY_META,
  type CreatorCreditCategory,
  LEGAL_DISCLAIMERS,
} from "@/lib/credits-data";

const FOOTER_CATEGORIES: readonly CreatorCreditCategory[] = [
  "visual",
  "audio",
  "data",
];

export function SiteFooter() {
  return (
    <footer className="mt-12 rounded-2xl border border-slate-800/90 bg-night-900/80 px-5 py-6 text-slate-300 shadow-lg shadow-black/25 sm:px-7">
      <div className="flex flex-col gap-3 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-2 text-sm font-bold text-slate-100 sm:text-base">
            <HeartHandshake className="h-4 w-4 text-gold-400" />
            <span>Apresiasi Kreator &amp; Lisensi Aset</span>
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            Terima kasih kepada para kreator gambar, musik, efek suara, suara
            pelafalan, dan data Kanji yang mendukung Aruji Quest.
          </p>
        </div>

        <Link
          href="/credits"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-gold-400/40 bg-gold-400/10 px-4 py-2 text-xs font-semibold text-gold-400 transition hover:border-gold-400/80 hover:bg-gold-400/15"
        >
          <span>Lihat Semua Kreator &amp; Lisensi</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5 border-y border-slate-800/80 py-5 md:grid-cols-3">
        {FOOTER_CATEGORIES.map((category) => {
          const items = CREATOR_CREDITS.filter(
            (credit) => credit.category === category,
          );
          const meta = CREDIT_CATEGORY_META[category];

          return (
            <div key={category} className="space-y-2.5">
              <h2 className="text-xs font-bold tracking-wider text-gold-400 uppercase">
                {meta.shortTitle}
              </h2>
              <ul className="space-y-2.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
                {items.map((credit) => (
                  <li key={credit.id} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <a
                        href={credit.creatorUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-slate-100 underline decoration-slate-600 underline-offset-4 transition hover:text-gold-400 hover:decoration-gold-400"
                      >
                        <span>{credit.name}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />
                      </a>
                      {credit.officialAttribution &&
                      credit.id === "maoudamashii" ? (
                        <span className="font-jp text-xs text-slate-400">
                          ({credit.officialAttribution})
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <a
                        href={credit.licenseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-slate-700/80 bg-night-950/70 px-2 py-0.5 text-slate-300 transition hover:border-gold-400/50 hover:text-gold-400"
                      >
                        {credit.licenseLabel}
                      </a>
                      {credit.extraLinks?.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-md border border-slate-800 bg-slate-900/80 px-2 py-0.5 text-slate-300 transition hover:border-amber-400/50 hover:text-amber-300"
                        >
                          {link.label}
                        </a>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 pt-4 text-xs leading-relaxed text-slate-400 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p>{LEGAL_DISCLAIMERS[0]}</p>
          <p>
            Hak cipta tiap aset tetap milik masing-masing kreator. Detail
            lengkap sumber, format kredit resmi, dan tautan lisensi tersedia di{" "}
            <Link
              href="/credits"
              className="font-medium text-slate-200 underline decoration-slate-600 underline-offset-4 transition hover:text-gold-400"
            >
              halaman Kreator &amp; Lisensi
            </Link>
            .
          </p>
        </div>
        <nav
          aria-label="Tautan Legal"
          className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1.5"
        >
          <Link
            href="/privacy"
            className="font-medium text-slate-200 underline decoration-slate-600 underline-offset-4 transition hover:text-gold-400"
          >
            Kebijakan Privasi
          </Link>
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
        </nav>
      </div>
    </footer>
  );
}
