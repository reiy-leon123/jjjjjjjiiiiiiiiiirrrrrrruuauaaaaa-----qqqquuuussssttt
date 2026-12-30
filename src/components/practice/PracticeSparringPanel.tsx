"use client";

import { Clock, Flame, Shield, Volume2, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CharacterAvatar } from "@/components/ui/CharacterAvatar";
import type { CharacterGender } from "@/db/schema";
import { audioEngine, type SpeechFeedback } from "@/lib/audio";
import { gradeFromAdventureAnswer } from "@/lib/fsrs";
import type { PracticeQuestionDTO } from "@/lib/question-engine";
import {
  isContinueShortcut,
  OPTION_SHORTCUT_KEYS,
  resolveOptionShortcutIndex,
} from "@/lib/quiz-shortcuts";
import {
  FSRS_RATING_META,
  type FsrsRatingValue,
  STUDY_MODE_SHORT_LABELS,
} from "@/lib/study-modes";

interface PracticeSparringPanelProps {
  item: PracticeQuestionDTO;
  index: number;
  total: number;
  combo: number;
  totalDamage: number;
  characterGender: CharacterGender;
  characterName: string;
  saving: boolean;
  onRate: (payload: {
    item: PracticeQuestionDTO;
    isCorrect: boolean;
    rating: FsrsRatingValue;
    damage: number;
  }) => Promise<void>;
  onExit: () => void;
}

interface SparringTimerHeaderProps {
  index: number;
  total: number;
  directionLabel: string;
  totalMs: number;
  startedAtRef: React.RefObject<number>;
  active: boolean;
  onTimeout: () => void;
  onExit: () => void;
}

function SparringTimerHeader({
  index,
  total,
  directionLabel,
  totalMs,
  startedAtRef,
  active,
  onTimeout,
  onExit,
}: SparringTimerHeaderProps) {
  const warningPlayedRef = useRef(false);
  const hiddenAtRef = useRef<number | null>(null);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const [remainingMs, setRemainingMs] = useState(totalMs);

  useEffect(() => {
    if (!active) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (hiddenAtRef.current === null) {
          hiddenAtRef.current = Date.now();
          audioEngine.stopSfx("time_warning");
        }
      } else if (hiddenAtRef.current !== null) {
        // Jeda waktu latihan solo selama keluar tab agar pemain tidak kehilangan waktu
        startedAtRef.current += Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const elapsed = Math.max(0, Date.now() - startedAtRef.current);
      const left = Math.max(0, totalMs - elapsed);
      setRemainingMs(left);
      if (left > 0 && left <= 4000 && !warningPlayedRef.current) {
        warningPlayedRef.current = true;
        audioEngine.playSfx("time_warning");
      }
      if (left <= 0) {
        window.clearInterval(timer);
        onTimeoutRef.current();
      }
    }, 100);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [active, totalMs, startedAtRef]);

  const timeRatio = Math.max(0, Math.min(1, remainingMs / totalMs));
  const isCritZone = timeRatio >= 0.7;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-slate-700 bg-night-950 px-3 py-0.5 text-[11px] font-bold text-slate-200">
            {index + 1} / {total}
          </span>
          <span className="rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5 text-[11px] font-semibold text-gold-400">
            {directionLabel}
          </span>
          {active && isCritZone ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-400">
              <Zap className="h-3 w-3" />
              Zona Critical
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1 font-mono text-sm font-bold ${
              timeRatio > 0.35 ? "text-slate-100" : "text-rose-400"
            }`}
          >
            <Clock className="h-4 w-4" />
            {(remainingMs / 1000).toFixed(1)}d
          </span>
          <button
            type="button"
            onClick={onExit}
            className="rounded-lg border border-slate-700 bg-night-950 px-3 py-1 text-xs font-semibold text-slate-300 hover:border-slate-500"
          >
            Keluar
          </button>
        </div>
      </div>

      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-night-950">
        <div
          className={`h-full rounded-full transition-all duration-100 ${
            isCritZone
              ? "bg-gradient-to-r from-amber-500 to-gold-400"
              : timeRatio > 0.3
                ? "bg-gradient-to-r from-sky-500 to-emerald-400"
                : "bg-gradient-to-r from-crimson-600 to-rose-400"
          }`}
          style={{ width: `${timeRatio * 100}%` }}
        />
      </div>
    </>
  );
}

export function PracticeSparringPanel({
  item,
  index,
  total,
  combo,
  totalDamage,
  characterGender,
  characterName,
  saving,
  onRate,
  onExit,
}: PracticeSparringPanelProps) {
  const timeLimitSec =
    item.category === "kanji" &&
    (item.jlptLevel === "N2" || item.jlptLevel === "N1")
      ? 12
      : 10;
  const totalMs = timeLimitSec * 1000;

  const startedAtRef = useRef(Date.now());
  const resolvedRef = useRef(false);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [result, setResult] = useState<{
    isCorrect: boolean;
    isTimeout: boolean;
    isCrit: boolean;
    damage: number;
    rating: FsrsRatingValue;
  } | null>(null);
  const [hitSeq, setHitSeq] = useState(0);
  const [speechFeedback, setSpeechFeedback] = useState<SpeechFeedback>({
    state: "idle",
  });

  useEffect(() => {
    return audioEngine.subscribeSpeechFeedback(setSpeechFeedback);
  }, []);

  useEffect(() => {
    startedAtRef.current = Date.now();
    resolvedRef.current = false;
    setSelectedKey(null);
    setResult(null);
    if (item.hideSymbolUntilAnswered) {
      audioEngine.speakJapanese(item.speechText, item.audioUrl, { rate: 1 });
    }
    return () => {
      audioEngine.stopSfx("time_warning");
    };
  }, [item]);

  const finishTurn = useCallback(
    (key: string | null, isTimeout: boolean) => {
      if (resolvedRef.current) return;
      resolvedRef.current = true;
      audioEngine.stopSfx("time_warning");

      const elapsed = isTimeout
        ? totalMs
        : Math.min(totalMs, Math.max(0, Date.now() - startedAtRef.current));
      const ratio = Math.max(0, Math.min(1, 1 - elapsed / totalMs));
      const isCorrect = !isTimeout && key === item.answerKey;
      const isCrit = isCorrect && ratio >= 0.7;
      const damage = isCorrect ? (isCrit ? 38 : 24) : 0;
      const rating = gradeFromAdventureAnswer({
        isCorrect,
        isTimeout,
        remainingTimeRatio: ratio,
        usedAssistItem: false,
      });

      setSelectedKey(key);
      setResult({ isCorrect, isTimeout, isCrit, damage, rating });
      setHitSeq((prev) => prev + 1);

      if (isCorrect) {
        audioEngine.playSfx(isCrit ? "crit" : "attack");
        audioEngine.playCharacterVoice(
          characterGender,
          isCrit ? "crit" : "attack",
        );
      } else {
        audioEngine.playSfx("wrong");
      }
    },
    [item.answerKey, totalMs, characterGender],
  );

  const handleSparringTimeout = useCallback(() => {
    finishTurn(null, true);
  }, [finishTurn]);

  const handleNext = useCallback(() => {
    if (!result || saving) return;
    audioEngine.playSfx("click");
    void onRate({
      item,
      isCorrect: result.isCorrect,
      rating: result.rating,
      damage: result.damage,
    });
  }, [result, saving, onRate, item]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (result) {
        if (isContinueShortcut(event)) {
          event.preventDefault();
          handleNext();
        }
        return;
      }
      const idx = resolveOptionShortcutIndex(event, item.options.length);
      if (idx !== -1 && item.options[idx]) {
        event.preventDefault();
        finishTurn(item.options[idx].key, false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [result, item.options, finishTurn, handleNext]);

  const ratingMeta = result ? FSRS_RATING_META[result.rating] : null;

  return (
    <div className="space-y-4">
      {/* Panggung Sparring Ringan (Framer Motion, bebas konteks WebGL kedua) */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-b from-night-900 via-night-950 to-slate-950 p-5 shadow-xl shadow-black/50">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-0.5 font-bold text-gold-400">
              <Shield className="h-3.5 w-3.5" />
              Sparring Dojo · Tanpa Game Over · Tanpa Koin/EXP
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-0.5 font-bold text-rose-200">
              <Flame className="h-3.5 w-3.5" />
              Kombo {combo}×
            </span>
          </div>
          <span className="font-mono font-bold text-slate-300">
            Total DMG: {totalDamage}
          </span>
        </div>

        <div className="relative flex h-40 items-end justify-between rounded-2xl border border-slate-800/80 bg-[radial-gradient(circle_at_50%_100%,rgba(245,158,11,0.12),transparent_65%)] px-6 pb-4 sm:px-14">
          {/* Karakter Pemain */}
          <motion.div
            key={`player-${hitSeq}`}
            animate={
              result?.isCorrect
                ? { x: [0, 46, 0], scale: [1, 1.06, 1] }
                : result
                  ? { x: [0, -10, 6, 0] }
                  : { x: 0 }
            }
            transition={{ duration: 0.36 }}
            className="flex flex-col items-center gap-1"
          >
            <CharacterAvatar gender={characterGender} size="sm" />
            <span className="text-[11px] font-bold text-slate-200">
              {characterName}
            </span>
          </motion.div>

          {/* Popup Damage */}
          {result ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
              <motion.div
                key={`dmg-${hitSeq}`}
                initial={{ opacity: 0, scale: 0.72, y: 10 }}
                animate={{ opacity: 1, scale: 1.06, y: 0 }}
                transition={{ duration: 0.35 }}
                className={`text-center font-black tracking-wide drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)] ${
                  result.isCorrect
                    ? result.isCrit
                      ? "text-2xl text-gold-400 sm:text-3xl"
                      : "text-xl text-emerald-300 sm:text-2xl"
                    : "text-xl text-rose-400 sm:text-2xl"
                }`}
              >
                {result.isCorrect
                  ? result.isCrit
                    ? `CRITICAL -${result.damage}!`
                    : `TEBAS -${result.damage}!`
                  : result.isTimeout
                    ? "WAKTU HABIS!"
                    : "MELESET!"}
              </motion.div>
            </div>
          ) : null}

          {/* Boneka Kayu Dojo (木人) */}
          <motion.div
            key={`dummy-${hitSeq}`}
            animate={
              result?.isCorrect
                ? {
                    rotate: result.isCrit ? [0, 18, -14, 8, 0] : [0, 12, -8, 0],
                    x: [0, 14, -8, 0],
                  }
                : { rotate: 0, x: 0 }
            }
            transition={{ duration: 0.42 }}
            className="flex flex-col items-center gap-1"
          >
            <svg
              aria-label="Boneka Kayu Dojo"
              viewBox="0 0 96 112"
              className="h-24 w-20 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]"
            >
              <title>Boneka Kayu Dojo</title>
              <rect
                x="26"
                y="98"
                width="44"
                height="10"
                rx="4"
                fill="#5c3a21"
              />
              <rect
                x="41"
                y="26"
                width="14"
                height="74"
                rx="4"
                fill="#925e34"
              />
              <rect
                x="14"
                y="46"
                width="68"
                height="10"
                rx="4"
                fill="#a86d3d"
              />
              <rect x="22" y="64" width="52" height="8" rx="4" fill="#7d4f2b" />
              <circle
                cx="48"
                cy="20"
                r="14"
                fill="#b87b47"
                stroke="#4a2c16"
                strokeWidth="3"
              />
              <circle cx="43" cy="18" r="2" fill="#2b190d" />
              <circle cx="53" cy="18" r="2" fill="#2b190d" />
              <path
                d="M42 25 Q48 28 54 25"
                stroke="#2b190d"
                strokeWidth="2"
                fill="none"
              />
            </svg>
            <span className="font-jp text-[11px] font-bold text-amber-300">
              木人 (Boneka Kayu)
            </span>
          </motion.div>
        </div>
      </div>

      {/* Panel Soal & Timer terisolasi agar Boneka Kayu & pilihan tidak ikut re-render tiap tick */}
      <section className="rounded-3xl border border-slate-800 bg-night-900/95 p-6 shadow-xl">
        <SparringTimerHeader
          key={`${index}-${item.cardKey}`}
          index={index}
          total={total}
          directionLabel={STUDY_MODE_SHORT_LABELS[item.direction]}
          totalMs={totalMs}
          startedAtRef={startedAtRef}
          active={!result}
          onTimeout={handleSparringTimeout}
          onExit={onExit}
        />

        <div className="mt-4 text-center">
          <p className="text-sm text-slate-300">{item.prompt}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-night-950/90 px-4 py-4">
            {item.hideSymbolUntilAnswered && !result ? (
              <div className="flex flex-col items-center gap-2">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.speakJapanese(
                        item.speechText,
                        item.audioUrl,
                        {
                          rate: 1,
                        },
                      )
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-gold-400/50 bg-gold-500/15 px-4 py-2 text-sm font-bold text-gold-300"
                  >
                    <Volume2 className="h-5 w-5" />
                    <span>Putar Audio (1×)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.speakJapanese(
                        item.speechText,
                        item.audioUrl,
                        {
                          rate: 0.7,
                        },
                      )
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-night-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-gold-400/60"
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
            ) : (
              <p className="font-jp text-3xl font-bold text-slate-50 sm:text-4xl">
                {result ? item.symbol : (item.subPrompt ?? item.symbol)}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {item.options.map((opt, idx) => {
            const isPicked = selectedKey === opt.key;
            const isAnswer = opt.key === item.answerKey;
            let cls =
              "border-slate-700/80 bg-night-950/85 text-slate-100 hover:border-gold-400/70";
            if (result) {
              if (isAnswer) {
                cls = "border-emerald-400 bg-emerald-500/20 text-emerald-100";
              } else if (isPicked) {
                cls = "border-rose-500 bg-rose-500/20 text-rose-100";
              } else {
                cls = "border-slate-800 bg-night-950/50 text-slate-500";
              }
            }
            return (
              <button
                key={opt.key}
                type="button"
                disabled={Boolean(result)}
                onClick={() => finishTurn(opt.key, false)}
                className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${cls}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/30 bg-black/25 font-mono text-xs font-bold">
                  {OPTION_SHORTCUT_KEYS[idx] ?? String(idx + 1)}
                </span>
                <span className="font-jp flex-1 text-base">{opt.label}</span>
              </button>
            );
          })}
        </div>

        {result && ratingMeta ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-night-950/85 p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ratingMeta.badgeClass}`}
                >
                  FSRS: {ratingMeta.shortLabel}
                </span>
                <span className="text-xs font-bold text-slate-100">
                  {item.symbol} ({item.reading}) — {item.meaning}
                </span>
              </div>
              <p className="text-xs text-slate-400">{item.mnemonicTrick}</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleNext}
              className="min-h-[42px] rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2 text-sm font-bold text-white hover:from-crimson-500 hover:to-rose-500 disabled:opacity-50"
            >
              {saving
                ? "Menyimpan..."
                : index + 1 >= total
                  ? "Selesai"
                  : "Lanjut"}{" "}
              {!saving ? (
                <span className="ml-1 font-mono text-xs opacity-80">
                  [Enter]
                </span>
              ) : null}
            </button>
          </div>
        ) : (
          <p className="mt-3 text-center text-[11px] text-slate-500">
            Shortcut: Q / W / E / R (atau 1–4) untuk jawab · Enter / Spasi untuk
            lanjut.
          </p>
        )}
      </section>
    </div>
  );
}
