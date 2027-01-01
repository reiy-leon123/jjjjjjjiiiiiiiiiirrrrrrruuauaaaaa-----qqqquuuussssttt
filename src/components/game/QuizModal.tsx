"use client";

import {
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Eye,
  Flame,
  Heart,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { getShopItemIcon } from "@/lib/assets";
import { audioEngine, type SpeechFeedback } from "@/lib/audio";
import { isReadingQuestionPrompt } from "@/lib/dojo-audio";
import {
  isContinueShortcut,
  isEditableShortcutTarget,
  OPTION_SHORTCUT_KEYS,
  resolveOptionShortcutIndex,
} from "@/lib/quiz-shortcuts";
import type { OwnedConsumableDTO } from "@/lib/shop-service";
import { FSRS_RATING_META, type FsrsRatingValue } from "@/lib/study-modes";
import type { ActiveQuestion } from "@/stores/useGameStore";

export interface SrsFeedbackPayload {
  cardKey: string;
  rating: FsrsRatingValue;
  ratingLabel: string;
  nextReviewAt: number;
  intervalLabel: string;
}

export interface QuizAnswerFeedback {
  isCorrect: boolean;
  isTimeout: boolean;
  correctIndex: number;
  correctAnswerText?: string;
  expectedTokens?: string[];
  explanation: string;
  damageDealt: number;
  damageTaken: number;
  isCritical: boolean;
  expGained: number;
  coinsGained: number;
  leveledUp: boolean;
  levelsGained: number;
  monsterDefeated: boolean;
  isBossDefeated: boolean;
  isBossRage?: boolean;
  rageBroken?: boolean;
  shortcutAmbush?: boolean;
  ambushMonsterName?: string;
  playerHealedAmount?: number;
  bossHealedAmount?: number;
  isGameOver: boolean;
  srsFeedback?: SrsFeedbackPayload;
}

interface QuizModalProps {
  question: ActiveQuestion;
  submitting: boolean;
  feedback: QuizAnswerFeedback | null;
  errorMessage: string | null;
  bonusTimeSec?: number;
  furiganaHint?: string | null;
  consumables?: OwnedConsumableDTO[];
  usingItem?: boolean;
  canHeal?: boolean;
  usedTimeScroll?: boolean;
  usedFurigana?: boolean;
  overridingSrs?: boolean;
  onUseConsumable?: (itemId: string) => void;
  onSrsOverride?: (cardKey: string, rating: 1 | 2) => Promise<void>;
  spiritGauge?: number;
  heroSkillName?: string;
  timerPaused?: boolean;
  onOpenSkillCast?: () => void;
  onSubmitAnswer: (payload: {
    selectedIndex: number | null;
    selectedTokens?: string[];
    isTimeout: boolean;
    elapsedMs: number;
  }) => Promise<void>;
  onContinue: () => void;
}

interface QuizTimerHeaderProps {
  question: ActiveQuestion;
  isBossRage: boolean;
  totalMs: number;
  startedAtRef: React.RefObject<number>;
  active: boolean;
  onTimeout: () => void;
}

function QuizTimerHeader({
  question,
  isBossRage,
  totalMs,
  startedAtRef,
  active,
  onTimeout,
}: QuizTimerHeaderProps) {
  const warningPlayedRef = useRef(false);
  const firedTimeoutRef = useRef(false);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const [remainingMs, setRemainingMs] = useState(totalMs);

  useEffect(() => {
    warningPlayedRef.current = false;
    firedTimeoutRef.current = false;
    setRemainingMs(
      Math.max(0, totalMs - Math.max(0, Date.now() - startedAtRef.current)),
    );
  }, [totalMs, startedAtRef]);

  useEffect(() => {
    if (!active) return;

    const syncTick = () => {
      const elapsed = Math.max(0, Date.now() - startedAtRef.current);
      const nextRemaining = Math.max(0, totalMs - elapsed);
      setRemainingMs(nextRemaining);

      if (nextRemaining > 5200 && warningPlayedRef.current) {
        warningPlayedRef.current = false;
      }

      if (
        nextRemaining > 0 &&
        nextRemaining <= 5000 &&
        !warningPlayedRef.current &&
        !document.hidden
      ) {
        warningPlayedRef.current = true;
        audioEngine.playSfx("time_warning");
      }

      if (nextRemaining <= 0 && !firedTimeoutRef.current) {
        firedTimeoutRef.current = true;
        audioEngine.stopSfx("time_warning");
        onTimeoutRef.current();
      }
    };

    const interval = window.setInterval(() => {
      // Hemat CPU saat tab tersembunyi; jam server tetap otoritatif saat kembali ke tab (anti-cheat)
      if (document.hidden) return;
      syncTick();
    }, 100);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        syncTick();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [active, totalMs, startedAtRef]);

  const timeRatio = Math.max(0, Math.min(1, remainingMs / totalMs));
  const isCritZone = timeRatio >= 0.7;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-[11px] font-bold uppercase ${
              isBossRage
                ? "border-rose-400/80 bg-rose-600/35 text-amber-200"
                : question.difficulty === "boss"
                  ? "border-gold-400/70 bg-crimson-600/30 text-gold-300"
                  : question.difficulty === "shortcut"
                    ? "border-gold-400/50 bg-gold-500/15 text-gold-400"
                    : "border-crimson-500/40 bg-crimson-500/15 text-rose-300"
            }`}
          >
            {isBossRage ? (
              <>
                <Flame className="h-3 w-3" />
                <span>Boss Rage</span>
              </>
            ) : question.difficulty === "boss" ? (
              <>
                <Crown className="h-3 w-3" />
                <span>Pertarungan Boss</span>
              </>
            ) : question.difficulty === "shortcut" ? (
              "Jalan Pintas"
            ) : (
              "Pertarungan"
            )}
          </span>
          <span className="rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 uppercase">
            {question.jlptLevel} · {question.category}
          </span>
          {active && isCritZone ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-400">
              <Zap className="h-3 w-3" />
              {isBossRage ? "Zona Critical 2.5×" : "Zona Critical 1.5×"}
            </span>
          ) : null}
        </div>

        <span
          className={`inline-flex items-center gap-1 font-mono text-sm font-bold ${
            timeRatio > 0.35 ? "text-slate-100" : "text-rose-400"
          }`}
        >
          <Clock className="h-4 w-4" />
          {(remainingMs / 1000).toFixed(1)}d
        </span>
      </div>

      {/* Bar Timer */}
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-night-950">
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

export function QuizModal({
  question,
  submitting,
  feedback,
  errorMessage,
  bonusTimeSec = 0,
  furiganaHint = null,
  consumables = [],
  usingItem = false,
  canHeal = false,
  usedTimeScroll = false,
  usedFurigana = false,
  overridingSrs = false,
  onUseConsumable,
  onSrsOverride,
  spiritGauge = 0,
  heroSkillName,
  timerPaused = false,
  onOpenSkillCast,
  onSubmitAnswer,
  onContinue,
}: QuizModalProps) {
  const isSubmittingRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const timedOutRef = useRef(false);
  const onSubmitRef = useRef(onSubmitAnswer);
  const onContinueRef = useRef(onContinue);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [selectedTokenIndices, setSelectedTokenIndices] = useState<number[]>(
    [],
  );
  const [speechFeedback, setSpeechFeedback] = useState<SpeechFeedback>({
    state: "idle",
  });

  onSubmitRef.current = onSubmitAnswer;
  onContinueRef.current = onContinue;

  useEffect(() => {
    return audioEngine.subscribeSpeechFeedback(setSpeechFeedback);
  }, []);

  const isSentenceBuilder = question.questionFormat === "sentence_builder";
  const isBossRage = question.isBossRage || question.difficulty === "boss_rage";
  const totalMs = (question.timeLimitSec + bonusTimeSec) * 1000;
  const isReadingSpoiler =
    isReadingQuestionPrompt(question.prompt) ||
    question.direction === "listening";
  const isLongSubPrompt = (question.subPrompt?.length ?? 0) > 14;

  useEffect(() => {
    if (!question.id) return;
    startedAtRef.current = Date.now();
    timedOutRef.current = false;
    isSubmittingRef.current = false;
    setSelectedIndex(null);
    setSelectedTokenIndices([]);
  }, [question.id]);

  // Auto-play audio saat mode listening aktif
  useEffect(() => {
    if (question.direction === "listening" && question.audioUrl) {
      audioEngine.speakJapanese("", question.audioUrl, { rate: 1 });
    }
  }, [question.direction, question.audioUrl]);

  useEffect(() => {
    if (feedback) {
      audioEngine.stopSfx("time_warning");
    }
    return () => {
      audioEngine.stopSfx("time_warning");
    };
  }, [feedback]);

  const handleTimerTimeout = useCallback(() => {
    if (timedOutRef.current || isSubmittingRef.current) return;
    timedOutRef.current = true;
    isSubmittingRef.current = true;
    audioEngine.stopSfx("time_warning");
    void onSubmitRef
      .current({
        selectedIndex: null,
        selectedTokens: isSentenceBuilder ? [] : undefined,
        isTimeout: true,
        elapsedMs: totalMs,
      })
      .finally(() => {
        isSubmittingRef.current = false;
      });
  }, [isSentenceBuilder, totalMs]);

  const handleChoose = useCallback(
    async (idx: number) => {
      if (
        isSubmittingRef.current ||
        feedback ||
        submitting ||
        timedOutRef.current ||
        isSentenceBuilder
      ) {
        return;
      }
      isSubmittingRef.current = true;
      setSelectedIndex(idx);
      const elapsedMs = Math.min(
        totalMs,
        Math.max(0, Date.now() - startedAtRef.current),
      );
      try {
        await onSubmitRef.current({
          selectedIndex: idx,
          isTimeout: false,
          elapsedMs,
        });
      } finally {
        isSubmittingRef.current = false;
      }
    },
    [feedback, submitting, totalMs, isSentenceBuilder],
  );

  const handleToggleToken = useCallback(
    (tokenIdx: number) => {
      if (feedback || submitting || timedOutRef.current) return;
      setSelectedTokenIndices((prev) =>
        prev.includes(tokenIdx) ? prev : [...prev, tokenIdx],
      );
    },
    [feedback, submitting],
  );

  const handleSubmitSentence = useCallback(async () => {
    if (
      isSubmittingRef.current ||
      feedback ||
      submitting ||
      timedOutRef.current ||
      selectedTokenIndices.length === 0
    ) {
      return;
    }
    isSubmittingRef.current = true;
    const tokens = selectedTokenIndices.map(
      (idx) => question.options[idx] ?? "",
    );
    const elapsedMs = Math.min(
      totalMs,
      Math.max(0, Date.now() - startedAtRef.current),
    );
    try {
      await onSubmitRef.current({
        selectedIndex: null,
        selectedTokens: tokens,
        isTimeout: false,
        elapsedMs,
      });
    } finally {
      isSubmittingRef.current = false;
    }
  }, [feedback, submitting, selectedTokenIndices, question.options, totalMs]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isEditableShortcutTarget(event.target)) {
        return;
      }

      if (feedback) {
        if (isContinueShortcut(event)) {
          event.preventDefault();
          onContinueRef.current();
        }
        return;
      }

      if (submitting) return;

      if (isSentenceBuilder) {
        const idx = resolveOptionShortcutIndex(event, question.options.length);
        if (idx !== -1) {
          event.preventDefault();
          handleToggleToken(idx);
          return;
        }
        if (
          event.key === "Backspace" &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey
        ) {
          event.preventDefault();
          setSelectedTokenIndices((prev) => prev.slice(0, -1));
          return;
        }
        if (
          event.key === "Enter" &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          selectedTokenIndices.length === question.options.length
        ) {
          event.preventDefault();
          void handleSubmitSentence();
        }
        return;
      }

      const index = resolveOptionShortcutIndex(event, question.options.length);
      if (index !== -1) {
        event.preventDefault();
        void handleChoose(index);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    feedback,
    submitting,
    isSentenceBuilder,
    question.options.length,
    selectedTokenIndices.length,
    handleChoose,
    handleToggleToken,
    handleSubmitSentence,
  ]);

  const srsMeta = feedback?.srsFeedback
    ? FSRS_RATING_META[feedback.srsFeedback.rating]
    : null;

  return (
    <motion.section
      key={question.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      aria-label="Kuis pertarungan"
      className={`rounded-2xl border bg-night-900/95 p-3.5 shadow-2xl sm:p-4 ${
        isBossRage
          ? "border-rose-400/90 shadow-rose-900/60 ring-1 ring-rose-500/50"
          : "border-slate-700/90 shadow-black/50"
      }`}
    >
      {/* Banner Boss Rage Mode */}
      {isBossRage ? (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/60 bg-gradient-to-r from-crimson-600/35 via-rose-600/20 to-amber-500/20 px-3 py-1.5 text-xs">
          <div className="flex items-center gap-2 font-black text-rose-100">
            <Flame className="h-4 w-4 animate-pulse text-amber-300" />
            <span>暴走モード — BOSS RAGE!</span>
          </div>
          <span className="font-medium text-amber-200">
            Berhasil: 2× DMG &amp; +25% HP · Gagal: Boss +15% HP
          </span>
        </div>
      ) : null}

      {/* Header soal & countdown timer terisolasi agar opsi jawaban tidak ikut re-render tiap tick */}
      <QuizTimerHeader
        key={question.id}
        question={question}
        isBossRage={isBossRage}
        totalMs={totalMs}
        startedAtRef={startedAtRef}
        active={!feedback && !submitting && !timerPaused}
        onTimeout={handleTimerTimeout}
      />

      {/* Prompt & Teks Jepang / Audio Listening */}
      <div className="mt-2.5 text-center">
        <p className="text-sm font-medium text-slate-300">{question.prompt}</p>
        {question.direction === "listening" && !question.subPrompt ? (
          <div className="mt-1.5 flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-night-950/90 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakJapanese("", question.audioUrl, { rate: 1 })
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-gold-400/50 bg-gold-500/15 px-4 py-1.5 text-sm font-bold text-gold-300 transition hover:bg-gold-500/25"
              >
                {speechFeedback.state === "loading" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memuat audio...</span>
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
                  audioEngine.speakJapanese("", question.audioUrl, {
                    rate: 0.7,
                  })
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-700 bg-night-900 px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-300"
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
        ) : question.subPrompt ? (
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-night-950/90 px-3.5 py-2">
            <p
              className={`font-jp font-bold tracking-wide text-slate-50 ${
                isLongSubPrompt
                  ? "text-left text-base leading-relaxed sm:text-lg"
                  : "text-2xl sm:text-3xl"
              }`}
            >
              {question.subPrompt}
            </p>
            {!isSentenceBuilder ? (
              !feedback && isReadingSpoiler ? (
                <span
                  title="Audio dinonaktifkan sementara agar tidak membocorkan jawaban bacaan"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-night-900/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-400"
                >
                  <VolumeX className="h-3.5 w-3.5 text-slate-500" />
                  <span>Audio aktif setelah dijawab</span>
                </span>
              ) : (
                <button
                  type="button"
                  aria-label="Dengarkan pelafalan bahasa Jepang"
                  onClick={() => {
                    if (question.subPrompt) {
                      audioEngine.speakJapanese(
                        question.subPrompt,
                        question.audioUrl,
                      );
                    }
                  }}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-night-900 text-gold-400 transition hover:border-gold-400/70 hover:bg-night-850"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
              )
            ) : null}
          </div>
        ) : null}
      </div>

      {furiganaHint ? (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100"
        >
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
          <span>{furiganaHint}</span>
        </div>
      ) : null}

      {!feedback &&
      spiritGauge >= 100 &&
      !isBossRage &&
      question.difficulty !== "shortcut" &&
      onOpenSkillCast ? (
        <div className="mt-2.5 flex justify-center">
          <button
            type="button"
            disabled={submitting}
            onClick={onOpenSkillCast}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-500 via-gold-400 to-amber-500 px-4 py-1.5 text-xs font-black text-night-950 shadow-[0_0_16px_rgba(251,191,36,0.45)] transition hover:brightness-110 disabled:opacity-50"
          >
            <Zap className="h-4 w-4" />
            <span>
              Aktifkan Jurus{heroSkillName ? `: ${heroSkillName}` : "!"}
            </span>
          </button>
        </div>
      ) : null}

      {!feedback && consumables.length > 0 && onUseConsumable ? (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {consumables.map((item) => {
            const eff = item.effect.consumableEffect;
            const disabled =
              usingItem ||
              submitting ||
              item.quantity <= 0 ||
              (eff === "heal_hp" && !canHeal) ||
              (eff === "add_time" && usedTimeScroll) ||
              (eff === "reveal_furigana" && usedFurigana);
            const Icon =
              eff === "heal_hp" ? Heart : eff === "add_time" ? Clock : Eye;
            const iconSrc = getShopItemIcon(item.id);
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onUseConsumable(item.id)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-night-950/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {iconSrc ? (
                  <Image
                    src={iconSrc}
                    alt=""
                    aria-hidden="true"
                    width={20}
                    height={20}
                    className="h-5 w-5 shrink-0 object-contain"
                  />
                ) : (
                  <Icon className="h-3.5 w-3.5 text-gold-400" />
                )}
                <span>{item.name}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                  ×{item.quantity}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-center text-xs text-rose-200"
        >
          {errorMessage}
        </div>
      ) : null}

      {/* Konten Jawaban: Sentence Builder vs 4 Pilihan Ganda */}
      {isSentenceBuilder ? (
        <div className="mt-3 space-y-2.5">
          <div className="min-h-[54px] rounded-xl border border-dashed border-gold-400/45 bg-night-950/90 p-2.5">
            <p className="mb-1.5 text-[11px] font-semibold text-slate-400">
              Susunan Kalimatmu ({selectedTokenIndices.length}/
              {question.options.length}):
            </p>
            {selectedTokenIndices.length === 0 ? (
              <p className="text-xs text-slate-500">
                Ketuk potongan frasa di bawah secara berurutan (atau tekan Q–
                {OPTION_SHORTCUT_KEYS[question.options.length - 1] ??
                  question.options.length}{" "}
                / 1–{question.options.length}).
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedTokenIndices.map((tokenIdx, slotPos) => (
                  <button
                    key={`slot-${question.id}-${question.options[tokenIdx]}`}
                    type="button"
                    disabled={Boolean(feedback) || submitting}
                    onClick={() =>
                      setSelectedTokenIndices((prev) =>
                        prev.filter((_, pos) => pos !== slotPos),
                      )
                    }
                    className="font-jp rounded-lg border border-gold-400/70 bg-gold-500/20 px-3 py-1.5 text-sm font-bold text-amber-100 transition hover:bg-rose-500/25 disabled:cursor-default"
                  >
                    {question.options[tokenIdx]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {question.options.map((token, idx) => {
              const used = selectedTokenIndices.includes(idx);
              return (
                <button
                  key={`chip-${question.id}-${token}`}
                  type="button"
                  disabled={used || Boolean(feedback) || submitting}
                  onClick={() => handleToggleToken(idx)}
                  className={`font-jp inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition ${
                    used
                      ? "border-slate-800 bg-night-950/40 text-slate-600 line-through"
                      : "border-slate-700 bg-night-950 text-slate-100 hover:border-gold-400/70 hover:text-gold-300"
                  }`}
                >
                  <span className="font-mono text-[11px] text-slate-400">
                    {OPTION_SHORTCUT_KEYS[idx] ?? String(idx + 1)}
                  </span>
                  <span>{token}</span>
                </button>
              );
            })}
          </div>

          {!feedback ? (
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                disabled={selectedTokenIndices.length === 0 || submitting}
                onClick={() => setSelectedTokenIndices([])}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                disabled={
                  selectedTokenIndices.length !== question.options.length ||
                  submitting
                }
                onClick={() => void handleSubmitSentence()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2 text-sm font-bold text-white transition hover:from-crimson-500 hover:to-rose-500 disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
                <span>Kirim Susunan</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {question.options.map((option, idx) => {
            const isPicked = selectedIndex === idx;
            const isServerCorrect = feedback?.correctIndex === idx;

            let stateStyle =
              "border-slate-700/80 bg-night-950/85 text-slate-100 hover:border-gold-400/70 hover:bg-night-850";
            if (feedback) {
              if (isServerCorrect) {
                stateStyle =
                  "border-emerald-400 bg-emerald-500/20 text-emerald-100";
              } else if (isPicked && !feedback.isCorrect) {
                stateStyle = "border-rose-500 bg-rose-500/20 text-rose-100";
              } else {
                stateStyle = "border-slate-800 bg-night-950/50 text-slate-500";
              }
            } else if (isPicked && submitting) {
              stateStyle = "border-gold-400 bg-gold-500/15 text-gold-200";
            }

            return (
              <button
                key={`${question.id}-${option}`}
                type="button"
                disabled={Boolean(feedback) || submitting}
                onClick={() => void handleChoose(idx)}
                className={`flex min-h-[46px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-gold-400 disabled:cursor-default ${stateStyle}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/30 bg-black/25 font-mono text-xs font-bold">
                  {OPTION_SHORTCUT_KEYS[idx] ?? String(idx + 1)}
                </span>
                <span className="flex-1 leading-snug">{option}</span>
                {feedback && isServerCorrect ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                ) : null}
                {feedback && isPicked && !feedback.isCorrect ? (
                  <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {/* Ringkasan Feedback Setelah Verifikasi Server */}
      {feedback ? (
        <div
          className={`mt-3 flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
            feedback.isCorrect
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-rose-500/40 bg-rose-500/10"
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-sm font-extrabold ${
                  feedback.isCorrect ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {feedback.shortcutAmbush
                  ? `Jebakan Terbuka! ${feedback.ambushMonsterName ?? "Mini-Boss"} Menyergap! (Tanpa Damage Awal)`
                  : feedback.rageBroken
                    ? `RAGE BREAK! (-${feedback.damageDealt} HP Boss)`
                    : feedback.isBossRage && !feedback.isCorrect
                      ? `BOSS SIPHON! (-${feedback.damageTaken} HP)`
                      : feedback.isCorrect
                        ? feedback.isCritical
                          ? `CRITICAL HIT! (-${feedback.damageDealt} HP Monster)`
                          : `Benar! (-${feedback.damageDealt} HP Monster)`
                        : feedback.isTimeout
                          ? `Waktu Habis! (-${feedback.damageTaken} HP)`
                          : `Salah! (-${feedback.damageTaken} HP)`}
              </span>
              {(feedback.playerHealedAmount ?? 0) > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                  <Heart className="h-3.5 w-3.5" />+
                  {feedback.playerHealedAmount} HP
                </span>
              ) : null}
              {(feedback.bossHealedAmount ?? 0) > 0 ? (
                <span className="rounded-full bg-rose-500/25 px-2.5 py-0.5 text-xs font-bold text-rose-200">
                  Boss +{feedback.bossHealedAmount} HP
                </span>
              ) : null}
              {feedback.expGained > 0 ? (
                <span className="rounded-full bg-gold-500/20 px-2.5 py-0.5 text-xs font-bold text-gold-400">
                  +{feedback.expGained} EXP
                </span>
              ) : null}
              {feedback.coinsGained > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                  <Coins className="h-3.5 w-3.5" />+{feedback.coinsGained} Koin
                </span>
              ) : null}
              {feedback.leveledUp ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-2.5 py-0.5 text-xs font-extrabold text-amber-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Level Up! HP Pulih Penuh
                </span>
              ) : null}
            </div>

            {isSentenceBuilder && feedback.expectedTokens ? (
              <p className="font-jp rounded-lg border border-emerald-500/30 bg-night-950/70 px-3 py-1.5 text-sm font-bold text-emerald-200">
                Urutan benar: {feedback.expectedTokens.join(" ")}
              </p>
            ) : null}

            <p className="text-xs leading-relaxed text-slate-200">
              {feedback.explanation}
            </p>

            {/* Badge Rating FSRS Otomatis + Override */}
            {feedback.srsFeedback && srsMeta ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${srsMeta.badgeClass}`}
                >
                  SRS: {srsMeta.shortLabel} · Berikutnya{" "}
                  {feedback.srsFeedback.intervalLabel}
                </span>
                {onSrsOverride && feedback.srsFeedback.rating > 1 ? (
                  <button
                    type="button"
                    disabled={overridingSrs}
                    onClick={() =>
                      feedback.srsFeedback
                        ? void onSrsOverride(
                            feedback.srsFeedback.cardKey,
                            feedback.srsFeedback.rating >= 3 ? 2 : 1,
                          )
                        : undefined
                    }
                    className="rounded-lg border border-slate-700 bg-night-950/80 px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-amber-400/60 hover:text-amber-200 disabled:opacity-50"
                  >
                    {overridingSrs
                      ? "Menyimpan..."
                      : "Masih ragu? Ulang lebih cepat"}
                  </button>
                ) : null}
              </div>
            ) : null}

            {question.subPrompt || question.audioUrl ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    audioEngine.speakJapanese(
                      question.subPrompt ?? "",
                      question.audioUrl,
                      { rate: 1 },
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gold-400/45 bg-night-950/80 px-2.5 py-1 text-[11px] font-semibold text-gold-300 transition hover:border-gold-400 hover:bg-night-900"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Dengarkan (1×)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    audioEngine.speakJapanese(
                      question.subPrompt ?? "",
                      question.audioUrl,
                      { rate: 0.7 },
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-night-950/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-300"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Lambat (0.7×)</span>
                </button>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.playSfx("click");
              onContinue();
            }}
            className="min-h-[44px] shrink-0 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2.5 text-sm font-bold text-white transition hover:from-crimson-500 hover:to-rose-500"
          >
            {feedback.isGameOver
              ? "Lihat Ringkasan"
              : feedback.monsterDefeated
                ? "Lanjut Jalan"
                : "Lanjut"}{" "}
            <span className="ml-1 font-mono text-xs opacity-80">[Enter]</span>
          </button>
        </div>
      ) : (
        <p className="mt-2 text-center text-[11px] text-slate-500">
          {isSentenceBuilder
            ? `Shortcut: Q–${OPTION_SHORTCUT_KEYS[question.options.length - 1] ?? question.options.length} (atau 1–${question.options.length}) pilih frasa · Backspace hapus · Enter kirim.`
            : "Shortcut: Q / W / E / R (atau 1–4) untuk jawab · Enter / Spasi untuk lanjut."}
        </p>
      )}
    </motion.section>
  );
}
