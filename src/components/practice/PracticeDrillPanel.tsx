"use client";

import { CheckCircle2, Volume2, XCircle } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { audioEngine, type SpeechFeedback } from "@/lib/audio";
import type { PracticeQuestionDTO } from "@/lib/question-engine";
import {
  isContinueShortcut,
  OPTION_SHORTCUT_KEYS,
  resolveFsrsRatingShortcut,
  resolveOptionShortcutIndex,
} from "@/lib/quiz-shortcuts";
import {
  FSRS_RATING_META,
  type FsrsRatingValue,
  STUDY_MODE_SHORT_LABELS,
} from "@/lib/study-modes";

interface PracticeDrillPanelProps {
  item: PracticeQuestionDTO;
  index: number;
  total: number;
  saving: boolean;
  syncToSrs: boolean;
  onRate: (payload: {
    item: PracticeQuestionDTO;
    isCorrect: boolean;
    rating: FsrsRatingValue;
  }) => Promise<void>;
  onExit: () => void;
}

export function PracticeDrillPanel({
  item,
  index,
  total,
  saving,
  syncToSrs,
  onRate,
  onExit,
}: PracticeDrillPanelProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [speechFeedback, setSpeechFeedback] = useState<SpeechFeedback>({
    state: "idle",
  });
  const answered = selectedKey !== null;
  const isCorrect = selectedKey === item.answerKey;
  const suggestedRating: FsrsRatingValue = isCorrect ? 3 : 1;

  useEffect(() => {
    return audioEngine.subscribeSpeechFeedback(setSpeechFeedback);
  }, []);

  useEffect(() => {
    setSelectedKey(null);
    if (item.hideSymbolUntilAnswered) {
      audioEngine.speakJapanese(item.speechText, item.audioUrl, { rate: 1 });
    }
  }, [item]);

  const handleChoose = useCallback(
    (key: string) => {
      if (answered) return;
      setSelectedKey(key);
      if (key === item.answerKey) {
        audioEngine.playSfx("correct");
      } else {
        audioEngine.playSfx("wrong");
      }
    },
    [answered, item.answerKey],
  );

  const handleRate = useCallback(
    (rating: FsrsRatingValue) => {
      if (!answered || saving) return;
      audioEngine.playSfx("click");
      void onRate({ item, isCorrect, rating });
    },
    [answered, saving, onRate, item, isCorrect],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!answered) {
        const idx = resolveOptionShortcutIndex(event, item.options.length);
        if (idx !== -1) {
          const option = item.options[idx];
          if (option) {
            event.preventDefault();
            handleChoose(option.key);
          }
        }
        return;
      }

      const rating = resolveFsrsRatingShortcut(event);
      if (rating !== null) {
        event.preventDefault();
        handleRate(rating);
        return;
      }

      if (isContinueShortcut(event)) {
        event.preventDefault();
        handleRate(suggestedRating);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [answered, item.options, handleChoose, handleRate, suggestedRating]);

  return (
    <motion.div
      key={`${item.cardKey}-${index}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="rounded-3xl border border-slate-800 bg-night-900/95 p-6 shadow-xl shadow-black/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-sky-500/40 bg-sky-500/15 px-3 py-0.5 text-[11px] font-bold text-sky-200">
            Drill Flashcard · {index + 1} / {total}
          </span>
          <span className="rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 uppercase">
            {item.jlptLevel} · {item.category}
          </span>
          <span className="rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5 text-[11px] font-semibold text-gold-400">
            {STUDY_MODE_SHORT_LABELS[item.direction]}
          </span>
          {syncToSrs ? (
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              Sinkron SRS Aktif
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onExit}
          className="rounded-lg border border-slate-700 bg-night-950 px-3 py-1 text-xs font-semibold text-slate-300 hover:border-slate-500"
        >
          Keluar Sesi
        </button>
      </div>

      {/* Prompt */}
      <div className="mt-6 text-center">
        <p className="text-sm font-medium text-slate-300">{item.prompt}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-night-950/90 px-5 py-6">
          {item.hideSymbolUntilAnswered && !answered ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    audioEngine.speakJapanese(item.speechText, item.audioUrl, {
                      rate: 1,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-gold-400/50 bg-gold-500/15 px-5 py-2.5 text-sm font-bold text-gold-300 transition hover:bg-gold-500/25"
                >
                  <Volume2 className="h-5 w-5" />
                  <span>Putar Audio (1×)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    audioEngine.speakJapanese(item.speechText, item.audioUrl, {
                      rate: 0.7,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-700 bg-night-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-gold-400/60"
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
            <p className="font-jp text-4xl font-bold text-slate-50 sm:text-5xl">
              {answered ? item.symbol : (item.subPrompt ?? item.symbol)}
            </p>
          )}
        </div>
      </div>

      {/* 4 Pilihan Ganda */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {item.options.map((opt, idx) => {
          const isPicked = selectedKey === opt.key;
          const isAnswer = opt.key === item.answerKey;
          let cls =
            "border-slate-700/80 bg-night-950/85 text-slate-100 hover:border-gold-400/70";
          if (answered) {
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
              disabled={answered}
              onClick={() => handleChoose(opt.key)}
              className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition disabled:cursor-default ${cls}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/30 bg-black/25 font-mono text-xs font-bold">
                {OPTION_SHORTCUT_KEYS[idx] ?? String(idx + 1)}
              </span>
              <span className="font-jp flex-1 text-base">{opt.label}</span>
              {answered && isAnswer ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              ) : null}
              {answered && isPicked && !isAnswer ? (
                <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Penjelasan + 4 Tombol Penilaian AnkiDroid (FSRS) */}
      {answered ? (
        <div className="mt-5 space-y-4 rounded-2xl border border-slate-800 bg-night-950/85 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p
                className={`text-sm font-extrabold ${
                  isCorrect ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {isCorrect ? "Benar!" : "Kurang tepat"} — {item.symbol} (
                {item.reading})
              </p>
              <p className="text-xs text-slate-200">{item.meaning}</p>
              <p className="text-xs text-slate-400">
                Trik hafal: {item.mnemonicTrick}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakJapanese(item.speechText, item.audioUrl, {
                    rate: 1,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-gold-400/45 bg-night-900 px-2.5 py-1.5 text-[11px] font-semibold text-gold-300 hover:border-gold-400"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>1×</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakJapanese(item.speechText, item.audioUrl, {
                    rate: 0.7,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-night-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-gold-400/60"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>0.7×</span>
              </button>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold text-slate-400">
              Seberapa cepat kamu mengingat kartu ini? (Shortcut tombol 1–4,
              atau Enter untuk rekomendasi):
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {([1, 2, 3, 4] as const).map((rating) => {
                const meta = FSRS_RATING_META[rating];
                const isSuggested = rating === suggestedRating;
                return (
                  <button
                    key={rating}
                    type="button"
                    disabled={saving}
                    onClick={() => handleRate(rating)}
                    className={`flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 text-center transition disabled:opacity-50 ${
                      meta.buttonClass
                    } ${isSuggested ? "ring-2 ring-gold-400/70" : ""}`}
                  >
                    <span className="font-mono text-[10px] opacity-80">
                      [{rating}] {item.intervalPreviews[rating]}
                    </span>
                    <span className="mt-0.5 text-xs font-extrabold">
                      {meta.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-4 text-center text-[11px] text-slate-500">
          Shortcut: Q / W / E / R (atau 1–4) untuk memilih jawaban, lalu 1–4
          (atau Enter) untuk menilai ingatan (AnkiDroid FSRS).
        </p>
      )}
    </motion.div>
  );
}
