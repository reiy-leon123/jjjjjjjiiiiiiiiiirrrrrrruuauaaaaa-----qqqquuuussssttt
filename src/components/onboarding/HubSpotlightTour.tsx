"use client";

import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

interface TourStep {
  tourId: string;
  title: string;
  description: string;
}

const HUB_TOUR_STEPS: readonly TourStep[] = [
  {
    tourId: "tour-hero",
    title: "Kartu Hero & Ubah Karakter",
    description:
      "Pantau Level, HP, ATK, DEF, dan saldo Koin. Klik Ubah Karakter kapan saja untuk berganti bebas antara Kenji, Yuki, Ryuji, dan Hana.",
  },
  {
    tourId: "tour-goals",
    title: "Target Belajar & Misi Harian",
    description:
      "Lihat Antrean Huruf Hari Ini, grafik progres 7/30 hari, Daily Streak WIB, dan klaim bonus koin dari 5 misi harian.",
  },
  {
    tourId: "tour-dojo",
    title: "Pembelajaran (Dojo)",
    description:
      "Pelajari Hiragana, Katakana, dan Kanji lengkap dengan trik hafal, 3 paket suara pelafalan, Jukugo, dan kanvas latihan tulis ber-skor.",
  },
  {
    tourId: "tour-practice",
    title: "Practice Arena",
    description:
      "Buat custom deck pilihanmu sendiri, latih dengan Drill FSRS 4 tombol Anki, atau sparring Jurus melawan Boneka Kayu tanpa risiko Game Over.",
  },
  {
    tourId: "tour-adventure",
    title: "Petualangan (Adventure N5–N1)",
    description:
      "Jelajahi 5 zona JLPT dengan checkpoint terpisah, pilih mode arah soal, dan lepaskan Jurus Khas saat Spirit Gauge penuh 100%.",
  },
  {
    tourId: "tour-shop-history",
    title: "Toko & Riwayat / Grimoire",
    description:
      "Belanjakan koin untuk senjata, zirah, dan item bantu Boss Battle. Kelola slot simpan manual dan tinjau soal lemah di Grimoire.",
  },
  {
    tourId: "tour-multiplayer",
    title: "Arena Multiplayer & Chat",
    description:
      "Bergabung dalam Co-op Boss Raid 2–4 pemain, Duel 1v1, Live Voice, dan Speech Bubble Chat langsung di atas karakter.",
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface HubSpotlightTourProps {
  open: boolean;
  onFinish: () => void;
}

export function HubSpotlightTour({ open, onFinish }: HubSpotlightTourProps) {
  const titleId = useId();
  const isSubmittingRef = useRef(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [saving, setSaving] = useState(false);

  const activeStep = HUB_TOUR_STEPS[stepIndex] ?? HUB_TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    if (!open || !activeStep) return;
    const el = document.querySelector(`[data-tour-id="${activeStep.tourId}"]`);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    setTargetRect({
      top: Math.max(8, rect.top - 6),
      left: Math.max(8, rect.left - 6),
      width: Math.min(window.innerWidth - 16, rect.width + 12),
      height: Math.min(window.innerHeight - 16, rect.height + 12),
    });
  }, [activeStep, open]);

  useEffect(() => {
    if (!open) {
      setStepIndex(0);
      return;
    }
    const el = document.querySelector(`[data-tour-id="${activeStep?.tourId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const timer = window.setTimeout(measureTarget, 220);
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [activeStep?.tourId, measureTarget, open]);

  const finishTour = useCallback(async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSaving(true);
    try {
      await fetch("/api/character", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingHubTourDone: true }),
      });
    } catch {
      // Tetap selesaikan tur di klien agar pengguna tidak terjebak pada overlay
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
      onFinish();
    }
  }, [onFinish]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        void finishTour();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        if (stepIndex < HUB_TOUR_STEPS.length - 1) {
          setStepIndex((i) => i + 1);
        } else {
          void finishTour();
        }
      } else if (event.key === "ArrowLeft" && stepIndex > 0) {
        event.preventDefault();
        setStepIndex((i) => i - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finishTour, open, stepIndex]);

  if (!open || !activeStep) return null;

  const isLast = stepIndex === HUB_TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex flex-col justify-end p-4 sm:items-center sm:p-6"
    >
      {targetRect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-3xl border-2 border-gold-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.68),0_0_28px_rgba(250,204,21,0.5)] transition-all duration-200"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      ) : null}

      {/* Kartu Penjelasan Langkah */}
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-gold-400/60 bg-night-900 p-5 text-slate-100 shadow-2xl shadow-black/80">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gold-400/40 bg-gold-500/15">
              <Compass className="h-4 w-4 text-gold-400" />
            </span>
            <div>
              <p className="text-[11px] font-bold text-gold-300">
                Panduan Hub · Langkah {stepIndex + 1} / {HUB_TOUR_STEPS.length}
              </p>
              <h2 id={titleId} className="text-base font-extrabold text-white">
                {activeStep.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void finishTour()}
            aria-label="Lewati tutorial"
            className="rounded-lg border border-slate-700 bg-night-950 p-1.5 text-slate-400 transition hover:border-slate-500 hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-300 sm:text-sm">
          {activeStep.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void finishTour()}
            className="text-xs font-semibold text-slate-400 transition hover:text-slate-200 disabled:opacity-50"
          >
            Lewati Tutorial
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={stepIndex === 0 || saving}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-night-950 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (isLast) {
                  void finishTour();
                } else {
                  setStepIndex((i) => i + 1);
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 to-gold-400 px-4 py-1.5 text-xs font-bold text-night-950 transition hover:from-amber-400 hover:to-gold-300 disabled:opacity-50"
            >
              <span>
                {isLast ? (saving ? "Menyimpan..." : "Selesai") : "Lanjut"}
              </span>
              {!isLast ? <ArrowRight className="h-3.5 w-3.5" /> : null}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
