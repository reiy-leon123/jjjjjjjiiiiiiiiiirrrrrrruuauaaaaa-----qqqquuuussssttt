"use client";

import {
  BookOpen,
  Coins,
  Crown,
  Flag,
  Heart,
  Pause,
  Play,
  Save,
  Shield,
  Sparkles,
  Sword,
  Zap,
} from "lucide-react";
import { AudioToggle } from "@/components/ui/AudioToggle";
import { CharacterAvatar } from "@/components/ui/CharacterAvatar";
import type { StudyMode } from "@/db/schema";
import { JLPT_ZONE_META } from "@/lib/assets";
import {
  getStageDifficultyProfile,
  isBossCheckpointSegment,
} from "@/lib/combat";
import { STUDY_MODE_OPTIONS } from "@/lib/study-modes";
import { useGameStore } from "@/stores/useGameStore";

interface AdventureHUDProps {
  studyMode: StudyMode;
  updatingStudyMode?: boolean;
  onChangeStudyMode: (mode: StudyMode) => void;
  onOpenBriefing: () => void;
  onOpenSave: () => void;
  onTogglePause: () => void;
}

function AdventureDistanceBar({
  currentCheckpoint,
  enderLabel,
  stageEnderTier,
}: {
  currentCheckpoint: number;
  enderLabel: string;
  stageEnderTier: "mega_boss" | "mini_boss" | "captain";
}) {
  const distanceProgress = useGameStore((s) => s.distanceProgress);

  return (
    <div className="mt-2">
      <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1 font-medium text-slate-300">
          <Flag className="h-3 w-3 text-gold-400" />
          Jarak ke Checkpoint {currentCheckpoint + 1}
        </span>
        <span className="font-mono text-gold-400">{distanceProgress}%</span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-night-950">
        <div
          className="h-full rounded-full bg-gradient-to-r from-crimson-600 via-rose-500 to-gold-400 transition-all duration-200"
          style={{ width: `${distanceProgress}%` }}
        />
        {[25, 50, 65, 82].map((mark) => (
          <span
            key={mark}
            title={mark === 50 ? "Gerbang Jalan Pintas" : "Encounter Monster"}
            className={`absolute top-0 h-full w-0.5 ${
              mark === 50 ? "bg-gold-400/80" : "bg-slate-400/50"
            }`}
            style={{ left: `${mark}%` }}
          />
        ))}
        {isBossCheckpointSegment(currentCheckpoint) ? (
          <span
            title={enderLabel}
            className={`absolute -top-1.5 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border ${
              stageEnderTier === "mega_boss"
                ? "border-gold-400 bg-crimson-600 text-gold-300"
                : stageEnderTier === "captain"
                  ? "border-sky-400 bg-sky-700 text-sky-100"
                  : "border-amber-400 bg-amber-600 text-amber-100"
            }`}
            style={{ left: "96%" }}
          >
            <Crown className="h-3 w-3" />
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function AdventureHUD({
  studyMode,
  updatingStudyMode = false,
  onChangeStudyMode,
  onOpenBriefing,
  onOpenSave,
  onTogglePause,
}: AdventureHUDProps) {
  const jlptLevel = useGameStore((s) => s.jlptLevel);
  const heroId = useGameStore((s) => s.heroId);
  const gender = useGameStore((s) => s.gender);
  const characterName = useGameStore((s) => s.characterName);
  const currentStage = useGameStore((s) => s.currentStage);
  const currentCheckpoint = useGameStore((s) => s.currentCheckpoint);
  const phase = useGameStore((s) => s.phase);
  const isPaused = useGameStore((s) => s.isPaused);
  const playerStats = useGameStore((s) => s.playerStats);
  const spiritGauge = useGameStore((s) => s.spiritGauge);
  const activeSkillBuff = useGameStore((s) => s.activeSkillBuff);

  const zoneMeta = JLPT_ZONE_META[jlptLevel];
  const stageDiff = getStageDifficultyProfile(currentStage);
  const enderLabel =
    stageDiff.stageEnderTier === "mega_boss"
      ? "Mega Boss Akhir Stage"
      : stageDiff.stageEnderTier === "captain"
        ? "Captain Pemanasan"
        : "Mini-Boss Akhir Stage";
  const hpPct = Math.max(
    0,
    Math.min(100, Math.round((playerStats.hp / playerStats.maxHp) * 100)),
  );
  const expPct = Math.max(
    0,
    Math.min(
      100,
      Math.round((playerStats.exp / playerStats.expToNextLevel) * 100),
    ),
  );
  const canSave = phase === "EXPLORING" || phase === "CHECKPOINT_REACHED";
  const canTogglePause = phase === "EXPLORING";

  const hpBarColor =
    hpPct > 50
      ? "from-emerald-600 to-emerald-400"
      : hpPct > 25
        ? "from-amber-600 to-amber-400"
        : "from-rose-700 to-rose-400";

  return (
    <section
      aria-label="Status petualangan"
      className="rounded-2xl border border-slate-800 bg-night-900/95 px-3.5 py-2.5 shadow-lg shadow-black/40"
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Identitas & Bar HP/EXP */}
        <div className="flex items-center gap-3">
          <CharacterAvatar
            heroId={heroId}
            gender={gender}
            size="xs"
            className="shrink-0"
          />
          <div className="min-w-0 flex-1 space-y-1 sm:w-72">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-bold text-slate-50">
                {characterName}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-gold-400/40 bg-gold-500/15 px-2 py-0.5 text-[10px] font-bold text-gold-400">
                <Sparkles className="h-3 w-3" />
                Lv. {playerStats.level}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-night-950 px-1.5 py-0.5 text-[10px] text-rose-300">
                <Sword className="h-3 w-3" />
                {playerStats.atk}
                {playerStats.weaponBonus > 0 ? (
                  <span className="text-gold-400">
                    +{playerStats.weaponBonus}
                  </span>
                ) : null}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-night-950 px-1.5 py-0.5 text-[10px] text-sky-300">
                <Shield className="h-3 w-3" />
                {playerStats.def}
                {playerStats.armorBonus > 0 ? (
                  <span className="text-gold-400">
                    +{playerStats.armorBonus}
                  </span>
                ) : null}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                <Coins className="h-3 w-3" />
                {playerStats.coins}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div>
                <div className="mb-0.5 flex items-center justify-between text-[10px]">
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <Heart className="h-2.5 w-2.5" />
                    HP
                  </span>
                  <span className="font-mono text-slate-200">
                    {playerStats.hp}/{playerStats.maxHp}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-night-950">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ${hpBarColor}`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-0.5 flex items-center justify-between text-[10px]">
                  <span className="text-gold-400">EXP</span>
                  <span className="font-mono text-slate-300">
                    {playerStats.exp}/{playerStats.expToNextLevel}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-night-950">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-gold-400 transition-all duration-300"
                    style={{ width: `${expPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <div className="min-w-[140px] flex-1">
                <div className="mb-0.5 flex items-center justify-between text-[10px]">
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      spiritGauge >= 100
                        ? "animate-pulse text-amber-300"
                        : "text-sky-300"
                    }`}
                  >
                    <Zap className="h-2.5 w-2.5" />
                    Ki (Jurus)
                  </span>
                  <span className="font-mono text-slate-200">
                    {spiritGauge}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-night-950">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      spiritGauge >= 100
                        ? "bg-gradient-to-r from-amber-400 via-gold-300 to-amber-500 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
                        : "bg-gradient-to-r from-sky-600 to-cyan-400"
                    }`}
                    style={{ width: `${Math.min(100, spiritGauge)}%` }}
                  />
                </div>
              </div>
              {activeSkillBuff?.type === "yuki_extra_time" ? (
                <span className="rounded-full border border-sky-400/50 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                  +{activeSkillBuff.extraTimeSec ?? 4}d Waktu
                </span>
              ) : null}
              {activeSkillBuff?.type === "fist_guard_break" ? (
                <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  Guard Break -50%
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Info Zona & Tombol Aksi */}
        <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
          <div className="rounded-xl border border-slate-800 bg-night-950/80 px-2.5 py-1 text-right">
            <div className="flex items-center justify-end gap-1.5">
              <p className="text-[10px] font-semibold tracking-wider text-gold-400 uppercase">
                JLPT {jlptLevel} · {zoneMeta.label}
              </p>
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${stageDiff.badgeClass}`}
              >
                {stageDiff.label}
              </span>
            </div>
            <p className="text-[11px] font-bold text-slate-100">
              Stage {currentStage} · Checkpoint {currentCheckpoint}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!canSave}
              onClick={onOpenBriefing}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Target Huruf</span>
            </button>

            <select
              aria-label="Mode pengerjaan soal petualangan"
              disabled={updatingStudyMode}
              value={studyMode}
              onChange={(event) => {
                onChangeStudyMode(event.target.value as StudyMode);
                event.currentTarget.blur();
              }}
              className="min-h-[36px] rounded-xl border border-slate-700/80 bg-night-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition focus:border-gold-400/70 focus:outline-none disabled:opacity-50"
            >
              {STUDY_MODE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.shortLabel}
                </option>
              ))}
            </select>

            <AudioToggle compact />

            <button
              type="button"
              disabled={!canTogglePause}
              onClick={onTogglePause}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-night-950 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isPaused ? (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Lanjut</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Jeda</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!canSave}
              onClick={onOpenSave}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-gold-400/40 bg-gold-500/10 px-3 py-1.5 text-xs font-semibold text-gold-400 transition hover:bg-gold-500/20 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan Game</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bar Jarak menuju Checkpoint Berikutnya (terisolasi agar HUD tidak re-render tiap tick) */}
      <AdventureDistanceBar
        currentCheckpoint={currentCheckpoint}
        enderLabel={enderLabel}
        stageEnderTier={stageDiff.stageEnderTier}
      />
    </section>
  );
}
