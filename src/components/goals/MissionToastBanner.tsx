"use client";

import { Coins, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import type { NewlyCompletedMissionDTO } from "@/lib/goal-service";

interface MissionToastBannerProps {
  missions: NewlyCompletedMissionDTO[];
  onDismiss: () => void;
}

export function MissionToastBanner({
  missions,
  onDismiss,
}: MissionToastBannerProps) {
  useEffect(() => {
    if (missions.length === 0) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [missions, onDismiss]);

  if (missions.length === 0) return null;

  const totalCoins = missions.reduce((acc, m) => acc + m.rewardCoins, 0);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-4 z-40 max-w-sm rounded-2xl border border-gold-400/50 bg-night-900/95 p-4 text-slate-100 shadow-2xl shadow-black/70 backdrop-blur-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-gold-400/40 bg-gold-500/15">
            <Sparkles className="h-4 w-4 text-gold-400" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-gold-300">
              Misi Harian Selesai!
            </p>
            <p className="mt-0.5 text-xs text-slate-200">
              {missions.map((m) => m.title).join(", ")}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-gold-300">
                <Coins className="h-3 w-3" />+{totalCoins} Koin
              </span>
              <Link
                href="/hub"
                className="text-[11px] font-bold text-emerald-300 underline decoration-emerald-400/60 underline-offset-2 hover:text-emerald-200"
              >
                Klaim hadiahmu di Hub
              </Link>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi misi"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
