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

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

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
  const cardRef = useRef<HTMLDivElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [placeCardTop, setPlaceCardTop] = useState(false);

  const activeStep = HUB_TOUR_STEPS[stepIndex] ?? HUB_TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    if (!open || !activeStep) return;
    const el = document.querySelector(`[data-tour-id="${activeStep.tourId}"]`);
    if (!el) {
      setTargetRect(null);
      setPlaceCardTop(false);
      return;
    }
    const rect = el.getBoundingClientRect();
    const clampedTop = Math.max(8, rect.top - 6);
    const clampedLeft = Math.max(8, rect.left - 6);
    const clampedWidth = Math.min(window.innerWidth - 16, rect.width + 12);
    const clampedHeight = Math.min(window.innerHeight - 16, rect.height + 12);

    setTargetRect({
      top: clampedTop,
      left: clampedLeft,
      width: clampedWidth,
      height: clampedHeight,
    });

    const targetCenterY = rect.top + rect.height / 2;
    setPlaceCardTop(targetCenterY > window.innerHeight * 0.52);
  }, [activeStep, open]);

  // Kunci scroll halaman dan fokus selama tutorial aktif
  useEffect(() => {
    if (!open) return;

    const prevFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    prevFocused?.blur();

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    cardRef.current?.focus();

    function isInsideScrollableCard(target: EventTarget | null): boolean {
      const box = scrollBodyRef.current;
      if (!box || !(target instanceof Node)) return false;
      return box.contains(target) && box.scrollHeight > box.clientHeight;
    }

    function blockScrollEvent(event: Event) {
      if (isInsideScrollableCard(event.target)) return;
      event.preventDefault();
    }

    window.addEventListener("wheel", blockScrollEvent, {
      passive: false,
      capture: true,
    });
    window.addEventListener("touchmove", blockScrollEvent, {
      passive: false,
      capture: true,
    });

    return () => {
      window.removeEventListener("wheel", blockScrollEvent, true);
      window.removeEventListener("touchmove", blockScrollEvent, true);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      prevFocused?.focus();
    };
  }, [open]);

  // Scroll terprogram ke elemen target saat berpindah langkah
  useEffect(() => {
    if (!open) {
      setStepIndex(0);
      return;
    }
    const el = document.querySelector<HTMLElement>(
      `[data-tour-id="${activeStep?.tourId}"]`,
    );
    if (el) {
      const rect = el.getBoundingClientRect();
      const targetTop = Math.max(
        0,
        window.scrollY + rect.top - (window.innerHeight - rect.height) / 2,
      );
      window.scrollTo({ top: targetTop, behavior: "instant" });
    }
    const rafId = window.requestAnimationFrame(measureTarget);
    const timer = window.setTimeout(measureTarget, 120);
    window.addEventListener("resize", measureTarget);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
      window.removeEventListener("resize", measureTarget);
    };
  }, [activeStep?.tourId, measureTarget, open]);

  // Tutup optimistis agar tombol Selesai/Lewati tidak pernah macet karena jaringan
  const finishTour = useCallback(async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    onFinish();

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4000);
    try {
      await fetch("/api/character", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingHubTourDone: true }),
        signal: controller.signal,
      });
    } catch {
      // Tur sudah ditutup optimistis agar pengguna tidak terjebak pada overlay
    } finally {
      window.clearTimeout(timeoutId);
      isSubmittingRef.current = false;
    }
  }, [onFinish]);

  // Kunci keyboard penuh & focus trap di dalam kartu tutorial
  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        void finishTour();
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        if (stepIndex < HUB_TOUR_STEPS.length - 1) {
          setStepIndex((i) => i + 1);
        } else {
          void finishTour();
        }
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        if (stepIndex > 0) {
          setStepIndex((i) => i - 1);
        }
        return;
      }

      if (event.key === "Tab") {
        const container = cardRef.current;
        if (!container) return;
        const focusable = Array.from(
          container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null);
        if (focusable.length === 0) {
          event.preventDefault();
          event.stopPropagation();
          container.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;
        if (!container.contains(active)) {
          event.preventDefault();
          event.stopPropagation();
          first?.focus();
          return;
        }
        if (event.shiftKey) {
          if (active === first || active === container) {
            event.preventDefault();
            event.stopPropagation();
            last?.focus();
          }
        } else if (active === last) {
          event.preventDefault();
          event.stopPropagation();
          first?.focus();
        }
        return;
      }

      const activeInsideCard = Boolean(
        cardRef.current?.contains(document.activeElement),
      );
      if (activeInsideCard && (event.key === "Enter" || event.key === " ")) {
        if (document.activeElement instanceof HTMLButtonElement) {
          return;
        }
      }

      // Blokir seluruh tombol scroll/ketik agar halaman latar belakang tidak bisa digeser atau diketik
      event.preventDefault();
      event.stopPropagation();
    }

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [finishTour, open, stepIndex]);

  if (!open || !activeStep) return null;

  const isLast = stepIndex === HUB_TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`fixed inset-0 z-[70] flex h-dvh w-screen touch-none select-none flex-col overflow-hidden p-3 sm:items-center sm:p-6 ${
        placeCardTop ? "justify-start" : "justify-end"
      } ${targetRect ? "" : "bg-black/75"}`}
    >
      {targetRect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-3xl border-2 border-gold-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.72),0_0_28px_rgba(250,204,21,0.5)] transition-all duration-200"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      ) : null}

      {/* Kartu Penjelasan Langkah — header & tombol aksi terkunci shrink-0 di dalam 100dvh */}
      <div
        ref={cardRef}
        tabIndex={-1}
        className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-gold-400/60 bg-night-900 text-slate-100 shadow-2xl shadow-black/80 outline-none"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5 pb-2">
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
            onClick={() => void finishTour()}
            aria-label="Lewati tutorial"
            className="shrink-0 rounded-lg border border-slate-700 bg-night-950 p-1.5 text-slate-400 transition hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          ref={scrollBodyRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-2 touch-pan-y"
        >
          <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
            {activeStep.description}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 px-5 pt-3 pb-5">
          <button
            type="button"
            onClick={() => void finishTour()}
            className="text-xs font-semibold text-slate-400 transition hover:text-slate-200"
          >
            Lewati Tutorial
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-night-950 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  void finishTour();
                } else {
                  setStepIndex((i) => i + 1);
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-amber-500 to-gold-400 px-4 py-1.5 text-xs font-bold text-night-950 transition hover:from-amber-400 hover:to-gold-300"
            >
              <span>{isLast ? "Selesai" : "Lanjut"}</span>
              {!isLast ? <ArrowRight className="h-3.5 w-3.5" /> : null}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
