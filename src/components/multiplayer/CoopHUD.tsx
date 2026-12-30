"use client";

import {
  Clock,
  Flame,
  Headphones,
  Heart,
  Loader2,
  Sparkles,
  Volume2,
  Wifi,
} from "lucide-react";
import { useEffect, useState } from "react";
import { audioEngine, type SpeechFeedback } from "@/lib/audio";
import { getMultiplayerEmoteIconUrl } from "@/lib/chat-emotes";
import { getMultiplayerEmoteMeta } from "@/lib/mp-cosmetics";
import type {
  MpActiveRoundView,
  MpEmoteEvent,
  MpPlayerView,
  MpRoundRevealView,
} from "@/stores/useMultiplayerStore";

interface CoopHUDProps {
  myCharacterId: string;
  players: MpPlayerView[];
  activeRound: MpActiveRoundView | null;
  roundReveal: MpRoundRevealView | null;
  selectedIndex: number | null;
  pingMs: number | null;
  countdownSec: number;
  activeEmotes: MpEmoteEvent[];
  speakingCharacterIds?: readonly string[];
  onSubmitAnswer: (roundId: string, selectedIndex: number) => void;
  onUseItem: (item: "onigiri" | "time_scroll") => void;
}

function CoopRoundTimerHeader({
  activeRound,
  pingMs,
}: {
  activeRound: MpActiveRoundView;
  pingMs: number | null;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setNowMs(Date.now());
    }, 100);
    const onVis = () => {
      if (!document.hidden) setNowMs(Date.now());
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const remainingMs = Math.max(0, activeRound.endsAt - nowMs);
  const remainingSec = (remainingMs / 1000).toFixed(1);
  const timerPct = Math.max(
    0,
    Math.min(100, (remainingMs / activeRound.timeLimitMs) * 100),
  );
  const isCriticalZone = timerPct >= 70;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5 font-bold text-slate-200">
            Ronde {activeRound.roundNumber}/{activeRound.totalRounds}
          </span>
          <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 font-semibold text-sky-300 uppercase">
            {activeRound.category}
          </span>
          {isCriticalZone ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-gold-400/50 bg-gold-500/15 px-2 py-0.5 font-bold text-gold-400">
              <Sparkles className="h-3 w-3" />
              Crit Window!
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-mono text-slate-300">
            <Clock className="h-3.5 w-3.5 text-gold-400" />
            {remainingSec}d
          </span>
          {pingMs !== null ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-300">
              <Wifi className="h-3.5 w-3.5" />
              {pingMs}ms
            </span>
          ) : null}
        </div>
      </div>

      {/* Bar Timer */}
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-night-950">
        <div
          className={`h-full transition-all duration-100 ${
            timerPct >= 70
              ? "bg-gradient-to-r from-amber-400 to-gold-400"
              : timerPct >= 30
                ? "bg-emerald-500"
                : "bg-rose-500"
          }`}
          style={{ width: `${timerPct}%` }}
        />
      </div>
    </>
  );
}

export function CoopHUD({
  myCharacterId,
  players,
  activeRound,
  roundReveal,
  selectedIndex,
  pingMs,
  countdownSec,
  activeEmotes,
  speakingCharacterIds = [],
  onSubmitAnswer,
  onUseItem,
}: CoopHUDProps) {
  const [speechFeedback, setSpeechFeedback] = useState<SpeechFeedback>({
    state: "idle",
  });

  useEffect(() => {
    return audioEngine.subscribeSpeechFeedback(setSpeechFeedback);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: putar ulang audio setiap roundId baru aktif
  useEffect(() => {
    if (
      activeRound?.direction === "listening" &&
      activeRound.audioUrl &&
      !roundReveal
    ) {
      audioEngine.speakJapanese("", activeRound.audioUrl, { rate: 1 });
    }
  }, [
    activeRound?.roundId,
    activeRound?.direction,
    activeRound?.audioUrl,
    roundReveal,
  ]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!activeRound || selectedIndex !== null || roundReveal) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (event.key >= "1" && event.key <= "4") {
        event.preventDefault();
        onSubmitAnswer(activeRound.roundId, Number(event.key) - 1);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeRound, selectedIndex, roundReveal, onSubmitAnswer]);

  const me = players.find((p) => p.characterId === myCharacterId) ?? null;

  return (
    <div className="space-y-3">
      {/* Bar Status Tim + Indikator Ping */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {players.map((p) => {
          const hpPct =
            p.maxHp > 0 ? Math.max(0, Math.round((p.hp / p.maxHp) * 100)) : 0;
          const isMe = p.characterId === myCharacterId;
          const isSpeaking =
            !p.dropped && speakingCharacterIds.includes(p.characterId);
          const latestEmote = [...activeEmotes]
            .reverse()
            .find((e) => e.characterId === p.characterId);

          return (
            <div
              key={p.characterId}
              className={`relative rounded-xl border p-2.5 transition ${
                isSpeaking
                  ? "ring-2 ring-emerald-400/75 shadow-md shadow-emerald-500/20"
                  : ""
              } ${
                p.dropped
                  ? "border-slate-800 bg-night-950/50 opacity-50"
                  : p.cosmetics.frameMeta
                    ? `${p.cosmetics.frameMeta.borderClass} bg-night-900`
                    : isMe
                      ? "border-gold-400/55 bg-night-900"
                      : "border-slate-800 bg-night-900/90"
              }`}
            >
              {latestEmote
                ? (() => {
                    const emoteIcon =
                      latestEmote.iconUrl ??
                      getMultiplayerEmoteIconUrl(latestEmote.emoteId);
                    const emoteLabel =
                      latestEmote.label ??
                      getMultiplayerEmoteMeta(latestEmote.emoteId)?.text ??
                      (latestEmote.source === "chat"
                        ? null
                        : `${latestEmote.emoteId}!`);
                    return (
                      <div className="mb-1 inline-flex items-center gap-1 rounded-full border border-gold-400/50 bg-amber-950/90 px-2 py-0.5 text-[10px] font-bold text-gold-400">
                        {emoteIcon ? (
                          <img
                            src={emoteIcon}
                            alt={emoteLabel ?? "Emote"}
                            width={16}
                            height={16}
                            className="h-4 w-4 object-contain"
                          />
                        ) : latestEmote.unicode ? (
                          <span className="text-xs leading-none">
                            {latestEmote.unicode}
                          </span>
                        ) : null}
                        {emoteLabel ? <span>{emoteLabel}</span> : null}
                      </div>
                    );
                  })()
                : null}
              <div className="flex items-center justify-between gap-1 text-xs">
                <div className="flex min-w-0 items-center gap-1">
                  {isSpeaking ? (
                    <span
                      role="img"
                      aria-label="Sedang berbicara"
                      title="Sedang berbicara"
                      className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400"
                    />
                  ) : null}
                  <span className="truncate font-bold text-slate-100">
                    {p.name}
                    {isMe ? " (Kamu)" : ""}
                  </span>
                  {p.cosmetics.titleLabel ? (
                    <span
                      className={`hidden shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold sm:inline-block ${
                        p.cosmetics.titleBadgeClass ??
                        "border-slate-600/70 bg-slate-800/80 text-slate-100"
                      }`}
                    >
                      {p.cosmetics.titleLabel}
                    </span>
                  ) : null}
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  {p.hasAnswered ? "✓" : ""}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  {p.dropped
                    ? "Keluar"
                    : p.hp <= 0
                      ? `Mode Semangat (${p.cheerStreak}/2)`
                      : `HP ${p.hp}/${p.maxHp}`}
                </span>
                <span className="text-rose-300">DMG {p.totalDamage}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-night-950">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    p.hp <= 0
                      ? "bg-amber-500"
                      : hpPct < 35
                        ? "bg-rose-500"
                        : "bg-emerald-500"
                  }`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Countdown 3-2-1-HAJIME! */}
      {countdownSec > 0 ? (
        <div className="rounded-2xl border border-gold-400/50 bg-amber-950/40 px-4 py-6 text-center">
          <p className="text-xs font-bold tracking-widest text-gold-400 uppercase">
            Bersiaplah!
          </p>
          <p className="mt-1 text-5xl font-black text-white">{countdownSec}</p>
        </div>
      ) : null}

      {/* Panel Soal & Consumable Tim */}
      {activeRound ? (
        <div className="rounded-2xl border border-slate-700/80 bg-night-900/95 p-4 shadow-xl">
          <CoopRoundTimerHeader
            key={`${activeRound.roundId}-${activeRound.endsAt}`}
            activeRound={activeRound}
            pingMs={pingMs}
          />

          {/* Mode Semangat banner */}
          {me && me.hp <= 0 ? (
            <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-200">
              <Flame className="mr-1.5 inline h-3.5 w-3.5 text-gold-400" />
              <strong>Mode Semangat (Cheer &amp; Revive):</strong> Jawab benar
              untuk buff +15% ATK tim. {me.cheerStreak}/2 benar untuk bangkit
              dengan 40 HP!
            </div>
          ) : null}

          {/* Pertanyaan */}
          <div className="mt-3 text-center">
            <p className="text-sm font-semibold text-slate-200">
              {activeRound.prompt}
            </p>
            {activeRound.direction === "listening" && activeRound.audioUrl ? (
              <div className="mt-2 flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-night-950/90 px-4 py-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-400/40 bg-gold-500/10">
                  <Headphones className="h-7 w-7 text-gold-400" />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.speakJapanese("", activeRound.audioUrl, {
                        rate: 1,
                      })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-gold-400/50 bg-gold-500/15 px-3.5 py-1.5 text-xs font-bold text-gold-300 transition hover:bg-gold-500/25"
                  >
                    {speechFeedback.state === "loading" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Memuat...</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-4 w-4" />
                        <span>Putar Audio (1×)</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.speakJapanese("", activeRound.audioUrl, {
                        rate: 0.7,
                      })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-night-900 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-300"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Lambat (0.7×)</span>
                  </button>
                </div>
                {(speechFeedback.state === "error" ||
                  speechFeedback.state === "no_ja_voice") &&
                speechFeedback.message ? (
                  <p role="status" className="text-xs text-amber-200">
                    {speechFeedback.message}
                  </p>
                ) : null}
              </div>
            ) : activeRound.subPrompt ? (
              <p className="font-jp mt-2 text-2xl font-bold text-slate-50 sm:text-3xl">
                {activeRound.subPrompt}
              </p>
            ) : null}
          </div>

          {/* Grid Jawaban 2x2 Ramah Sentuh */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activeRound.options.map((opt, idx) => {
              const isSelected = selectedIndex === idx;
              const isDisabled = selectedIndex !== null;
              return (
                <button
                  key={`${activeRound.roundId}-${opt}`}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onSubmitAnswer(activeRound.roundId, idx)}
                  className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${
                    isSelected
                      ? "border-gold-400 bg-amber-500/20 text-gold-200"
                      : "border-slate-700/80 bg-night-950 text-slate-100 hover:border-rose-400/70 hover:bg-slate-800/80"
                  } disabled:cursor-not-allowed disabled:opacity-75`}
                >
                  <kbd className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-night-900 text-xs font-bold text-slate-300">
                    {idx + 1}
                  </kbd>
                  <span className="font-jp break-words">{opt}</span>
                </button>
              );
            })}
          </div>

          {/* Tombol Consumable Tim */}
          {me ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
              <span className="text-[11px] font-semibold text-slate-400">
                Item Tim Terpakai: {me.itemsUsed}/2
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={me.itemsUsed >= 2 || me.onigiriStock <= 0}
                  onClick={() => onUseItem("onigiri")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-40"
                >
                  <Heart className="h-3.5 w-3.5" />
                  <span>Onigiri +25 HP ({me.onigiriStock})</span>
                </button>
                <button
                  type="button"
                  disabled={me.itemsUsed >= 2 || me.timeScrollStock <= 0}
                  onClick={() => onUseItem("time_scroll")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-40"
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>Gulungan +3d ({me.timeScrollStock})</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Panel Reveal Pasca-Ronde */}
      {roundReveal ? (
        <div className="rounded-2xl border border-gold-400/45 bg-night-900/95 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-gold-400">
              Jawaban Benar: {roundReveal.revealedAnswerText}
            </span>
            {roundReveal.allOutSlash ? (
              <span className="rounded-full bg-gold-500/20 px-2 py-0.5 text-[11px] font-bold text-gold-300">
                All-Out Slash +35%!
              </span>
            ) : null}
            {roundReveal.shieldBroken ? (
              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                Shield Pecah!
              </span>
            ) : null}
            {roundReveal.enrageTriggered ? (
              <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                Boss Enrage!
              </span>
            ) : null}
            {roundReveal.waveCleared ? (
              <span className="rounded-full bg-amber-500/25 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                Wave 1 Selesai! {roundReveal.nextWaveBossName ?? "Mega Boss"}{" "}
                turun ke arena! (+20 HP Tim)
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {roundReveal.explanation}
          </p>
        </div>
      ) : null}
    </div>
  );
}
