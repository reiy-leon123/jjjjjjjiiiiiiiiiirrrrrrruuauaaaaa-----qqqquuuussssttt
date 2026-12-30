"use client";

import {
  Clock,
  Flame,
  Headphones,
  Loader2,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  Wifi,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { audioEngine, type SpeechFeedback } from "@/lib/audio";
import { getMultiplayerEmoteIconUrl } from "@/lib/chat-emotes";
import { getMultiplayerEmoteMeta } from "@/lib/mp-cosmetics";
import { getRankByMmr } from "@/lib/mp-ranking";
import type {
  MpEmoteEvent,
  MpVersusActiveRoundView,
  MpVersusMode,
  MpVersusModifier,
  MpVersusPlayerView,
  MpVersusRoundRevealView,
  MpVersusSpeedTier,
} from "@/stores/useMultiplayerStore";

interface VersusHUDProps {
  myCharacterId: string;
  mode: MpVersusMode;
  modifier: MpVersusModifier | null;
  players: MpVersusPlayerView[];
  activeRound: MpVersusActiveRoundView | null;
  roundReveal: MpVersusRoundRevealView | null;
  selectedIndex: number | null;
  pingMs: number | null;
  countdownSec: number;
  activeEmotes: MpEmoteEvent[];
  speakingCharacterIds?: readonly string[];
  onSubmitAnswer: (roundId: string, selectedIndex: number) => void;
}

const MODIFIER_BADGE: Record<MpVersusModifier, string> = {
  normal: "Normal",
  sudden_death: "Sudden Death (20 HP)",
  blitz_5s: "Blitz 5 Detik",
  kanji_only: "Kanji Only",
  listening: "Listening (Audio)",
};

const VERSUS_SPEED_TIER_UI: Record<
  MpVersusSpeedTier,
  {
    label: string;
    dmg: number;
    badgeClass: string;
    barClass: string;
    textClass: string;
  }
> = {
  kilat: {
    label: "Kilat",
    dmg: 30,
    badgeClass: "border-gold-400/50 bg-gold-500/15 text-gold-300",
    barClass: "bg-gradient-to-r from-amber-400 to-gold-400",
    textClass: "text-gold-300",
  },
  cepat: {
    label: "Cepat",
    dmg: 24,
    badgeClass: "border-sky-400/50 bg-sky-500/15 text-sky-300",
    barClass: "bg-gradient-to-r from-cyan-400 to-sky-400",
    textClass: "text-sky-300",
  },
  normal: {
    label: "Normal",
    dmg: 18,
    badgeClass: "border-emerald-400/50 bg-emerald-500/15 text-emerald-300",
    barClass: "bg-emerald-500",
    textClass: "text-emerald-300",
  },
  lambat: {
    label: "Lambat",
    dmg: 12,
    badgeClass: "border-rose-400/50 bg-rose-500/15 text-rose-300",
    barClass: "bg-rose-500",
    textClass: "text-rose-300",
  },
};

const VERSUS_SPEED_TIER_LEGEND: ReadonlyArray<MpVersusSpeedTier> = [
  "lambat",
  "normal",
  "cepat",
  "kilat",
];

function getLiveSpeedTier(timerPct: number): MpVersusSpeedTier {
  if (timerPct >= 75) return "kilat";
  if (timerPct >= 50) return "cepat";
  if (timerPct >= 25) return "normal";
  return "lambat";
}

const CLASH_BADGE: Record<
  MpVersusRoundRevealView["clashType"],
  { label: string; className: string }
> = {
  clean_hit: {
    label: "Clean Hit!",
    className: "bg-emerald-500/20 text-emerald-300",
  },
  speed_clash: {
    label: "Speed Clash · Parry!",
    className: "bg-gold-500/20 text-gold-300",
  },
  simultaneous_clash: {
    label: "Benturan Bersamaan!",
    className: "bg-sky-500/20 text-sky-300",
  },
  double_miss: {
    label: "Double Miss",
    className: "bg-slate-700/60 text-slate-300",
  },
  sudden_death: {
    label: "SUDDEN DEATH!",
    className: "bg-rose-500/25 text-rose-200",
  },
};

function VersusRoundTimerHeader({
  activeRound,
  pingMs,
  nextHitHasOverdrive,
}: {
  activeRound: MpVersusActiveRoundView;
  pingMs: number | null;
  nextHitHasOverdrive: boolean;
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
  const liveSpeedTier = getLiveSpeedTier(timerPct);
  const liveTierUi = VERSUS_SPEED_TIER_UI[liveSpeedTier];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {activeRound.isSuddenDeath ? (
            <span className="animate-pulse rounded-full border border-rose-400/70 bg-rose-600/25 px-2.5 py-0.5 font-black text-rose-200 uppercase">
              SUDDEN DEATH!
            </span>
          ) : (
            <span className="rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5 font-bold text-slate-200">
              Ronde {activeRound.roundNumber}/{activeRound.totalRounds}
            </span>
          )}
          <span className="rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 font-semibold text-sky-300 uppercase">
            {activeRound.category}
          </span>
          {!activeRound.isSuddenDeath ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-bold ${liveTierUi.badgeClass}`}
            >
              {liveSpeedTier === "kilat" ? (
                <Sparkles className="h-3 w-3" />
              ) : (
                <Zap className="h-3 w-3" />
              )}
              {liveTierUi.label} · {liveTierUi.dmg} DMG
              {nextHitHasOverdrive ? " +5 OD" : ""}
            </span>
          ) : null}
          {!activeRound.isSuddenDeath && activeRound.roundNumber >= 8 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2 py-0.5 font-semibold text-rose-300">
              <Shield className="h-3 w-3" />
              Sudden Pressure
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

      <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full bg-night-950">
        <div
          className={`h-full transition-all duration-100 ${liveTierUi.barClass}`}
          style={{ width: `${timerPct}%` }}
        />
        {!activeRound.isSuddenDeath ? (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-night-950/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-night-950/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-night-950/85"
            />
          </>
        ) : null}
      </div>
      {!activeRound.isSuddenDeath ? (
        <div className="mt-1 grid grid-cols-4 text-center text-[10px]">
          {VERSUS_SPEED_TIER_LEGEND.map((tierKey) => {
            const ui = VERSUS_SPEED_TIER_UI[tierKey];
            const isActive = liveSpeedTier === tierKey;
            return (
              <span
                key={tierKey}
                className={
                  isActive
                    ? `font-bold ${ui.textClass}`
                    : "font-medium text-slate-500"
                }
              >
                {ui.label} {ui.dmg}
              </span>
            );
          })}
        </div>
      ) : null}
    </>
  );
}

export function VersusHUD({
  myCharacterId,
  mode,
  modifier,
  players,
  activeRound,
  roundReveal,
  selectedIndex,
  pingMs,
  countdownSec,
  activeEmotes,
  speakingCharacterIds = [],
  onSubmitAnswer,
}: VersusHUDProps) {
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

  const me = players.find((p) => p.characterId === myCharacterId) ?? players[0];
  const opp = players.find((p) => p.characterId !== me?.characterId) ?? null;
  const nextHitHasOverdrive = (me?.correctStreak ?? 0) >= 2;

  const renderFighterCard = (
    fighter: MpVersusPlayerView | null | undefined,
    isSelf: boolean,
  ) => {
    if (!fighter) {
      return (
        <div className="rounded-xl border border-slate-800 bg-night-900/70 p-3 text-xs text-slate-400">
          Menunggu lawan...
        </div>
      );
    }
    const hpPct =
      fighter.maxHp > 0
        ? Math.max(0, Math.round((fighter.hp / fighter.maxHp) * 100))
        : 0;
    const rank = getRankByMmr(fighter.mmr);
    const isSpeaking = speakingCharacterIds.includes(fighter.characterId);
    const latestEmote = [...activeEmotes]
      .reverse()
      .find((e) => e.characterId === fighter.characterId);

    return (
      <div
        className={`rounded-xl border p-3 transition ${
          isSpeaking
            ? "ring-2 ring-emerald-400/75 shadow-md shadow-emerald-500/20"
            : ""
        } ${
          fighter.overdrive
            ? "border-gold-400/80 bg-gradient-to-br from-amber-950/35 to-night-900 shadow-lg shadow-amber-900/25"
            : fighter.cosmetics.frameMeta
              ? `${fighter.cosmetics.frameMeta.borderClass} bg-night-900`
              : isSelf
                ? "border-sky-500/45 bg-night-900"
                : "border-rose-500/45 bg-night-900"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {isSpeaking ? (
              <span
                role="img"
                aria-label="Sedang berbicara"
                title="Sedang berbicara"
                className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400"
              />
            ) : null}
            <span className="truncate text-sm font-bold text-slate-50">
              {fighter.name}
              {isSelf ? " (Kamu)" : ""}
            </span>
            {fighter.cosmetics.titleLabel ? (
              <span
                className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${
                  fighter.cosmetics.titleBadgeClass ??
                  "border-slate-600/70 bg-slate-800/80 text-slate-100"
                }`}
              >
                {fighter.cosmetics.titleLabel}
              </span>
            ) : null}
            {fighter.isShadow ? (
              <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                Shadow
              </span>
            ) : null}
          </div>
          <span className="font-mono text-xs font-bold text-slate-200">
            {fighter.hp}/{fighter.maxHp} HP
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px]">
          <span
            className={`rounded border px-1.5 py-0.5 font-bold ${rank.badgeClass}`}
          >
            {rank.name} · {fighter.mmr} MMR
          </span>
          <div className="flex items-center gap-1.5">
            {fighter.overdrive ? (
              <span className="inline-flex items-center gap-0.5 rounded bg-gold-500/20 px-1.5 py-0.5 font-bold text-gold-300">
                <Flame className="h-3 w-3" />
                Overdrive +5!
              </span>
            ) : fighter.correctStreak > 0 ? (
              <span className="text-amber-300">
                Streak {fighter.correctStreak}
              </span>
            ) : null}
            {fighter.hasAnswered ? (
              <span className="font-bold text-emerald-400">✓ Siap</span>
            ) : null}
          </div>
        </div>

        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-night-950">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              hpPct <= 30
                ? "bg-rose-500"
                : isSelf
                  ? "bg-gradient-to-r from-emerald-500 to-sky-400"
                  : "bg-gradient-to-r from-rose-500 to-amber-400"
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>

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
                <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-gold-400/50 bg-amber-950/90 px-2 py-0.5 text-[10px] font-bold text-gold-400">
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
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Header Duel 1v1 */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-11 sm:items-center">
        <div className="sm:col-span-5">{renderFighterCard(me, true)}</div>
        <div className="flex flex-row items-center justify-center gap-2 sm:col-span-1 sm:flex-col sm:gap-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-gold-400/50 bg-night-950">
            <Swords className="h-4 w-4 text-gold-400" />
          </div>
          <span className="text-center text-[10px] font-bold text-slate-400">
            {mode === "versus_ranked"
              ? "RANKED"
              : modifier
                ? MODIFIER_BADGE[modifier]
                : "FRIENDLY"}
          </span>
        </div>
        <div className="sm:col-span-5">{renderFighterCard(opp, false)}</div>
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

      {/* Panel Soal */}
      {activeRound ? (
        <div
          className={`rounded-2xl border bg-night-900/95 p-4 shadow-xl ${
            activeRound.isSuddenDeath
              ? "border-rose-500/75 shadow-rose-950/50"
              : "border-slate-700/80"
          }`}
        >
          <VersusRoundTimerHeader
            key={`${activeRound.roundId}-${activeRound.endsAt}`}
            activeRound={activeRound}
            pingMs={pingMs}
            nextHitHasOverdrive={nextHitHasOverdrive}
          />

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
        </div>
      ) : null}

      {/* Panel Reveal Pasca-Ronde */}
      {roundReveal ? (
        <div className="rounded-2xl border border-gold-400/45 bg-night-900/95 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-gold-400">
              Jawaban Benar: {roundReveal.revealedAnswerText}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${CLASH_BADGE[roundReveal.clashType].className}`}
            >
              {CLASH_BADGE[roundReveal.clashType].label}
            </span>
            {roundReveal.suddenPressureApplied ? (
              <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                Sudden Pressure -10 HP!
              </span>
            ) : null}
          </div>

          <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            {roundReveal.outcomes.map((out) => {
              const fighter = players.find(
                (p) => p.characterId === out.characterId,
              );
              const speedText =
                out.answerMs !== null
                  ? `${(out.answerMs / 1000).toFixed(2)}d`
                  : "Timeout";
              return (
                <div
                  key={out.characterId}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-night-950 px-3 py-1.5"
                >
                  <span className="font-semibold text-slate-200">
                    {fighter?.name ?? "Pemain"}
                  </span>
                  <span className="flex flex-wrap items-center justify-end gap-1.5 font-mono text-[11px]">
                    <span
                      className={
                        out.isCorrect ? "text-emerald-400" : "text-rose-400"
                      }
                    >
                      {out.isCorrect ? "✓" : "✗"} {speedText}
                    </span>
                    {out.isCorrect && out.speedTier ? (
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${VERSUS_SPEED_TIER_UI[out.speedTier].badgeClass}`}
                      >
                        {VERSUS_SPEED_TIER_UI[out.speedTier].label}
                      </span>
                    ) : null}
                    {out.role === "parry" ? (
                      <span className="rounded border border-sky-400/50 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                        Parry
                      </span>
                    ) : null}
                    {out.overdriveApplied ? (
                      <span className="rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        OD
                      </span>
                    ) : null}
                    {out.damageDealt > 0 ? (
                      <span className="text-gold-300">
                        +{out.damageDealt} DMG
                      </span>
                    ) : null}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            {roundReveal.explanation}
          </p>
        </div>
      ) : null}
    </div>
  );
}
