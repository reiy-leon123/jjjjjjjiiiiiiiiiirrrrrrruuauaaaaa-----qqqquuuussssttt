"use client";

import {
  BookOpen,
  Crown,
  Flame,
  Play,
  ShieldAlert,
  Sparkles,
  Swords,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { audioEngine } from "@/lib/audio";
import { getStageEnderTier } from "@/lib/combat";
import type { StageBriefingData } from "@/lib/stage-curriculum";

interface StageBriefingModalProps {
  open: boolean;
  briefing: StageBriefingData | null;
  loadingStage: boolean;
  stageError: string | null;
  onSelectStage: (stageNumber: number) => void;
  onStartAdventure: () => void;
}

const STATUS_STYLE = {
  mastered: {
    label: "Dikuasai",
    className: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300",
  },
  learning: {
    label: "Belajar",
    className: "border-amber-400/50 bg-amber-500/15 text-amber-300",
  },
  new: {
    label: "Baru",
    className: "border-slate-600/70 bg-slate-800/70 text-slate-300",
  },
} as const;

export function StageBriefingModal({
  open,
  briefing,
  loadingStage,
  stageError,
  onSelectStage,
  onStartAdventure,
}: StageBriefingModalProps) {
  if (!briefing) return null;

  const { difficulty, stageEnder, items } = briefing;
  const totalItems = items.length;
  const masteryPct =
    totalItems > 0
      ? Math.round((briefing.masteredCount / totalItems) * 100)
      : 0;

  const timerLabel =
    difficulty.timerDeltaSec > 0
      ? `Timer Ramah (+${difficulty.timerDeltaSec}d)`
      : difficulty.timerDeltaSec < 0
        ? `Timer Ketat (${difficulty.timerDeltaSec}d)`
        : "Timer Standar";

  const stageNumbers = Array.from(
    { length: Math.max(1, briefing.highestUnlockedStage) },
    (_, i) => i + 1,
  );

  const enderBadge =
    stageEnder.tier === "mega_boss"
      ? {
          label: "MEGA BOSS · UJIAN BAB",
          style: "border-gold-400/70 bg-crimson-600/25 text-gold-300",
          Icon: Crown,
        }
      : stageEnder.tier === "captain"
        ? {
            label: "CAPTAIN · PEMANASAN",
            style: "border-sky-400/60 bg-sky-500/15 text-sky-300",
            Icon: ShieldAlert,
          }
        : {
            label: "MINI-BOSS PENJAGA",
            style: "border-amber-400/60 bg-amber-500/15 text-amber-300",
            Icon: Swords,
          };

  const EnderIcon = enderBadge.Icon;

  return (
    <Modal
      open={open}
      onClose={onStartAdventure}
      title={`Persiapan Stage ${briefing.stage} · JLPT ${briefing.jlptLevel}`}
      description={briefing.chapterSubtitle}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Baris Difficulty + Pemilih Stage */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-night-950/90 p-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-slate-50">
                {briefing.chapterTitle}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${difficulty.badgeClass}`}
              >
                <Sparkles className="h-3 w-3" />
                {difficulty.label}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {timerLabel} · Skala HP {difficulty.hpScaleMultiplier}× · Damage
              musuh tetap aman
            </p>
          </div>

          {stageNumbers.length > 1 ? (
            <label
              htmlFor="adventure-stage-selector"
              className="flex items-center gap-2 text-xs font-semibold text-slate-300"
            >
              <span>Pilih Stage:</span>
              <select
                id="adventure-stage-selector"
                disabled={loadingStage}
                value={briefing.stage}
                onChange={(e) => onSelectStage(Number(e.target.value))}
                className="min-h-[38px] rounded-xl border border-slate-700 bg-night-900 px-3 py-1.5 text-xs font-bold text-slate-100 focus:border-gold-400 focus:outline-none disabled:opacity-50"
              >
                {stageNumbers.map((s) => {
                  const tier = getStageEnderTier(s);
                  const suffix =
                    tier === "mega_boss"
                      ? "Mega Boss"
                      : tier === "captain"
                        ? "Captain"
                        : "Mini-Boss";
                  return (
                    <option key={s} value={s}>
                      Stage {s} ({suffix})
                    </option>
                  );
                })}
              </select>
            </label>
          ) : null}
        </div>

        {stageError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200"
          >
            {stageError}
          </div>
        ) : null}

        {/* Info Penutup Stage (Mini-Boss / Captain / Mega Boss) */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-gradient-to-r from-night-950 via-night-900 to-night-950 p-3.5">
          <div className="space-y-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${enderBadge.style}`}
            >
              <EnderIcon className="h-3 w-3" />
              {enderBadge.label}
            </span>
            <p className="text-sm font-bold text-slate-100">
              {stageEnder.name}{" "}
              <span className="font-jp text-xs font-normal text-slate-400">
                ({stageEnder.titleJp})
              </span>
            </p>
            <p className="text-[11px] text-slate-400">
              HP {stageEnder.maxHp} · ATK {stageEnder.atk}
              {stageEnder.canRage
                ? ` · Boss Rage aktif (maks ${difficulty.maxBossRageCount}×)`
                : " · Tanpa Boss Rage"}
            </p>
          </div>
          {stageEnder.canRage ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-200">
              <Flame className="h-4 w-4 text-amber-300" />
              <span>Ujian Kelipatan 5!</span>
            </div>
          ) : null}
        </div>

        {/* Daftar Huruf / Materi Wajib Dihafal */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                Huruf &amp; Materi Wajib Dihafal ({totalItems})
              </h3>
              <p className="text-[11px] text-slate-400">
                75% soal Stage ini diambil dari daftar ini + 25% review SRS
                stage sebelumnya.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                {briefing.masteredCount} Dikuasai
              </span>
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                {briefing.learningCount} Belajar
              </span>
              <span className="rounded-full border border-slate-700 bg-night-950 px-2 py-0.5 text-slate-300">
                {briefing.newCount} Baru
              </span>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-night-950">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
              style={{ width: `${masteryPct}%` }}
            />
          </div>

          <div className="grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
            {items.map((item) => {
              const st = STATUS_STYLE[item.status];
              return (
                <div
                  key={item.id}
                  title={item.mnemonicTrick ?? item.meaning}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-night-950/90 p-2.5 transition hover:border-gold-400/45"
                >
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={`font-jp font-bold text-slate-50 ${
                        item.symbol.length > 4
                          ? "text-sm leading-snug"
                          : "text-2xl leading-none"
                      }`}
                    >
                      {item.symbol}
                    </span>
                    <button
                      type="button"
                      aria-label={`Putar pelafalan ${item.symbol}`}
                      onClick={() =>
                        audioEngine.speakJapanese(item.symbol, item.audioUrl)
                      }
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-night-900 text-gold-400 transition hover:border-gold-400/60"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 space-y-0.5">
                    <p className="truncate text-xs font-bold text-gold-300">
                      {item.reading}
                    </p>
                    <p className="line-clamp-2 text-[11px] leading-snug text-slate-400">
                      {item.meaning}
                    </p>
                  </div>
                  <span
                    className={`mt-2 inline-block w-fit rounded-full border px-2 py-0.5 text-[9px] font-bold ${st.className}`}
                  >
                    {st.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tombol Aksi */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-800 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dojo"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
            >
              <BookOpen className="h-4 w-4" />
              <span>Hafalkan di Dojo</span>
            </Link>
            <Link
              href="/practice"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20"
            >
              <Swords className="h-4 w-4" />
              <span>Practice Arena</span>
            </Link>
          </div>

          <button
            type="button"
            disabled={loadingStage}
            onClick={onStartAdventure}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-crimson-600/30 transition hover:from-crimson-500 hover:to-rose-500 disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>
              {loadingStage
                ? "Memuat Stage..."
                : `Mulai Stage ${briefing.stage}!`}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
