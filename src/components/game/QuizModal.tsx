"use client";

import { CheckCircle2, Clock, Sparkles, XCircle, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ActiveQuestion } from "@/stores/useGameStore";

export interface QuizAnswerFeedback {
  isCorrect: boolean;
  isTimeout: boolean;
  correctIndex: number;
  explanation: string;
  damageDealt: number;
  damageTaken: number;
  isCritical: boolean;
  expGained: number;
  leveledUp: boolean;
  levelsGained: number;
  monsterDefeated: boolean;
  isGameOver: boolean;
}

interface QuizModalProps {
  question: ActiveQuestion;
  submitting: boolean;
  feedback: QuizAnswerFeedback | null;
  errorMessage: string | null;
  onSubmitAnswer: (payload: {
    selectedIndex: number | null;
    isTimeout: boolean;
    elapsedMs: number;
  }) => Promise<void>;
  onContinue: () => void;
}

export function QuizModal({
  question,
  submitting,
  feedback,
  errorMessage,
  onSubmitAnswer,
  onContinue,
}: QuizModalProps) {
  const isSubmittingRef = useRef(false);
  const startedAtRef = useRef(Date.now());
  const timedOutRef = useRef(false);
  const onSubmitRef = useRef(onSubmitAnswer);
  const onContinueRef = useRef(onContinue);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState(question.timeLimitSec * 1000);

  onSubmitRef.current = onSubmitAnswer;
  onContinueRef.current = onContinue;

  const totalMs = question.timeLimitSec * 1000;
  const timeRatio = Math.max(0, Math.min(1, remainingMs / totalMs));
  const isCritZone = timeRatio >= 0.7;

  useEffect(() => {
    startedAtRef.current = Date.now();
    timedOutRef.current = false;
    isSubmittingRef.current = false;
    setSelectedIndex(null);
    setRemainingMs(question.timeLimitSec * 1000);
  }, [question.timeLimitSec]);

  useEffect(() => {
    if (feedback || submitting) return;

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedAtRef.current;
      const nextRemaining = Math.max(0, totalMs - elapsed);
      setRemainingMs(nextRemaining);

      if (
        nextRemaining <= 0 &&
        !timedOutRef.current &&
        !isSubmittingRef.current
      ) {
        timedOutRef.current = true;
        isSubmittingRef.current = true;
        window.clearInterval(interval);
        void onSubmitRef
          .current({
            selectedIndex: null,
            isTimeout: true,
            elapsedMs: totalMs,
          })
          .finally(() => {
            isSubmittingRef.current = false;
          });
      }
    }, 60);

    return () => window.clearInterval(interval);
  }, [feedback, submitting, totalMs]);

  const handleChoose = useCallback(
    async (idx: number) => {
      if (
        isSubmittingRef.current ||
        feedback ||
        submitting ||
        timedOutRef.current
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
    [feedback, submitting, totalMs],
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (feedback) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onContinueRef.current();
        }
        return;
      }

      if (submitting) return;
      const index = ["1", "2", "3", "4"].indexOf(event.key);
      if (index !== -1) {
        event.preventDefault();
        void handleChoose(index);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [feedback, submitting, handleChoose]);

  return (
    <motion.section
      key={question.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      aria-label="Kuis pertarungan"
      className="rounded-2xl border border-slate-700/90 bg-night-900/95 p-5 shadow-2xl shadow-black/50 sm:p-6"
    >
      {/* Header soal & countdown timer */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border px-3 py-0.5 text-[11px] font-bold uppercase ${
              question.difficulty === "shortcut"
                ? "border-gold-400/50 bg-gold-500/15 text-gold-400"
                : "border-crimson-500/40 bg-crimson-500/15 text-rose-300"
            }`}
          >
            {question.difficulty === "shortcut"
              ? "Jalan Pintas"
              : "Pertarungan"}
          </span>
          <span className="rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 uppercase">
            {question.jlptLevel} · {question.category}
          </span>
          {!feedback && isCritZone ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-400">
              <Zap className="h-3 w-3" />
              Zona Critical 1.5×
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
      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-night-950">
        <div
          className={`h-full rounded-full transition-all duration-75 ${
            isCritZone
              ? "bg-gradient-to-r from-amber-500 to-gold-400"
              : timeRatio > 0.3
                ? "bg-gradient-to-r from-sky-500 to-emerald-400"
                : "bg-gradient-to-r from-crimson-600 to-rose-400"
          }`}
          style={{ width: `${timeRatio * 100}%` }}
        />
      </div>

      {/* Prompt & Teks Jepang */}
      <div className="mt-4 text-center">
        <p className="text-sm font-medium text-slate-300">{question.prompt}</p>
        {question.subPrompt ? (
          <p className="font-jp mt-2 rounded-2xl border border-slate-800 bg-night-950/90 px-4 py-3 text-2xl font-bold tracking-wide text-slate-50 sm:text-4xl">
            {question.subPrompt}
          </p>
        ) : null}
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-center text-xs text-rose-200"
        >
          {errorMessage}
        </div>
      ) : null}

      {/* 4 Pilihan Ganda */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-gold-400 disabled:cursor-default ${stateStyle}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/30 bg-black/25 font-mono text-xs font-bold">
                {idx + 1}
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

      {/* Ringkasan Feedback Setelah Verifikasi Server */}
      {feedback ? (
        <div
          className={`mt-4 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
            feedback.isCorrect
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-rose-500/40 bg-rose-500/10"
          }`}
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-sm font-extrabold ${
                  feedback.isCorrect ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {feedback.isCorrect
                  ? feedback.isCritical
                    ? `CRITICAL HIT! (-${feedback.damageDealt} HP Monster)`
                    : `Benar! (-${feedback.damageDealt} HP Monster)`
                  : feedback.isTimeout
                    ? `Waktu Habis! (-${feedback.damageTaken} HP)`
                    : `Salah! (-${feedback.damageTaken} HP)`}
              </span>
              {feedback.expGained > 0 ? (
                <span className="rounded-full bg-gold-500/20 px-2.5 py-0.5 text-xs font-bold text-gold-400">
                  +{feedback.expGained} EXP
                </span>
              ) : null}
              {feedback.leveledUp ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/25 px-2.5 py-0.5 text-xs font-extrabold text-amber-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Level Up! HP Pulih Penuh
                </span>
              ) : null}
            </div>
            <p className="text-xs leading-relaxed text-slate-200">
              {feedback.explanation}
            </p>
          </div>

          <button
            type="button"
            onClick={onContinue}
            className="min-h-[44px] shrink-0 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2.5 text-sm font-bold text-white transition hover:from-crimson-500 hover:to-rose-500"
          >
            {feedback.isGameOver
              ? "Lihat Ringkasan"
              : feedback.monsterDefeated
                ? "Lanjut Jalan"
                : "Lanjut"}
          </button>
        </div>
      ) : (
        <p className="mt-3 text-center text-[11px] text-slate-500">
          Tips: tekan tombol angka 1–4 pada keyboard untuk menjawab lebih cepat.
        </p>
      )}
    </motion.section>
  );
}
