"use client";

import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KANJI_THEMES, type KanjiThemeId } from "@/db/lessons/kanji-themes";
import {
  JLPT_LEVELS,
  type JlptLevel,
  type LessonCategory,
  type LessonStatus,
} from "@/db/schema";
import { audioEngine, type SpeechFeedback } from "@/lib/audio";
import {
  buildDojoQuizSession,
  type DojoQuizFocus,
  type DojoQuizItem,
  type DojoQuizOption,
  type DojoQuizType,
} from "@/lib/dojo-quiz";
import type { DojoLessonDTO } from "@/lib/dojo-service";
import type { NewlyCompletedMissionDTO } from "@/lib/goal-service";
import {
  isContinueShortcut,
  OPTION_SHORTCUT_KEYS,
  resolveOptionShortcutIndex,
} from "@/lib/quiz-shortcuts";

export interface UpdatedLessonProgressItem {
  lessonId: string;
  status: LessonStatus;
  practiceCount: number;
  updatedAt: number;
}

interface DojoQuizPanelProps {
  lessons: DojoLessonDTO[];
  onProgressUpdated: (updates: UpdatedLessonProgressItem[]) => void;
  onMissionsCompleted?: (missions: NewlyCompletedMissionDTO[]) => void;
  onExitToCards: () => void;
}

interface AnsweredRecord {
  lesson: DojoLessonDTO;
  isCorrect: boolean;
  pickedLessonId: string;
}

const QUIZ_COUNTS = [5, 10, 15, 20] as const;

export function DojoQuizPanel({
  lessons,
  onProgressUpdated,
  onMissionsCompleted,
  onExitToCards,
}: DojoQuizPanelProps) {
  const isSubmittingRef = useRef(false);
  const autoSavedSessionRef = useRef(false);
  const lastAnnouncedKeyRef = useRef<string | null>(null);

  const [category, setCategory] = useState<LessonCategory>("hiragana");
  const [kanjiLevel, setKanjiLevel] = useState<"ALL" | JlptLevel>("N5");
  const [kanjiTheme, setKanjiTheme] = useState<"ALL" | KanjiThemeId>("ALL");
  const [quizType, setQuizType] = useState<DojoQuizType>("listening");
  const [focus, setFocus] = useState<DojoQuizFocus>("unmastered");
  const [count, setCount] = useState<number>(10);

  const [sessionItems, setSessionItems] = useState<DojoQuizItem[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pickedOptionId, setPickedOptionId] = useState<string | null>(null);
  const [records, setRecords] = useState<AnsweredRecord[]>([]);
  const [finished, setFinished] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [speechFeedback, setSpeechFeedback] = useState<SpeechFeedback>({
    state: "idle",
  });

  useEffect(() => {
    return audioEngine.subscribeSpeechFeedback(setSpeechFeedback);
  }, []);
  const [savedOnce, setSavedOnce] = useState(false);
  const [promotedMastered, setPromotedMastered] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const kanjiLevelCounts = useMemo(() => {
    const counts: Record<"ALL" | JlptLevel, number> = {
      ALL: 0,
      N5: 0,
      N4: 0,
      N3: 0,
      N2: 0,
      N1: 0,
    };
    for (const item of lessons) {
      if (item.category !== "kanji") continue;
      counts.ALL += 1;
      if (item.jlptLevel !== "BASIC") {
        counts[item.jlptLevel] += 1;
      }
    }
    return counts;
  }, [lessons]);

  const kanjiThemeCounts = useMemo(() => {
    const counts: Record<"ALL" | KanjiThemeId, number> = {
      ALL: 0,
      orang_tubuh: 0,
      alam_waktu: 0,
      tempat_arah: 0,
      belajar_ilmu: 0,
      benda_budaya: 0,
      sifat_angka: 0,
      kerja_aktivitas: 0,
      gerak_perubahan: 0,
    };
    for (const item of lessons) {
      if (item.category !== "kanji") continue;
      if (kanjiLevel !== "ALL" && item.jlptLevel !== kanjiLevel) continue;
      counts.ALL += 1;
      if (item.theme) {
        counts[item.theme] += 1;
      }
    }
    return counts;
  }, [kanjiLevel, lessons]);

  const availablePoolCount = useMemo(() => {
    return lessons.filter((item) => {
      if (item.category !== category) return false;
      if (
        category === "kanji" &&
        kanjiLevel !== "ALL" &&
        item.jlptLevel !== kanjiLevel
      ) {
        return false;
      }
      if (
        category === "kanji" &&
        kanjiTheme !== "ALL" &&
        item.theme !== kanjiTheme
      ) {
        return false;
      }
      return true;
    }).length;
  }, [category, kanjiLevel, kanjiTheme, lessons]);

  const unmasteredPoolCount = useMemo(() => {
    return lessons.filter((item) => {
      if (item.category !== category) return false;
      if (
        category === "kanji" &&
        kanjiLevel !== "ALL" &&
        item.jlptLevel !== kanjiLevel
      ) {
        return false;
      }
      if (
        category === "kanji" &&
        kanjiTheme !== "ALL" &&
        item.theme !== kanjiTheme
      ) {
        return false;
      }
      return item.status !== "mastered";
    }).length;
  }, [category, kanjiLevel, kanjiTheme, lessons]);

  const currentItem = sessionItems?.[currentIndex] ?? null;

  const saveQuizResults = useCallback(
    async (
      resultsToSave: AnsweredRecord[],
      promoteCorrectToMastered: boolean,
    ) => {
      if (isSubmittingRef.current || resultsToSave.length === 0) return;
      isSubmittingRef.current = true;
      setIsSaving(true);
      setSaveMessage(null);

      try {
        const res = await fetch("/api/dojo/quiz-complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            results: resultsToSave.map((r) => ({
              lessonId: r.lesson.id,
              isCorrect: r.isCorrect,
            })),
            promoteCorrectToMastered,
          }),
        });
        const json = (await res.json()) as {
          updatedProgress?: UpdatedLessonProgressItem[];
          newlyCompletedMissions?: NewlyCompletedMissionDTO[];
          error?: { message?: string };
        };

        if (!res.ok || !json.updatedProgress) {
          setSaveMessage({
            type: "error",
            text: json.error?.message ?? "Gagal menyimpan hasil latihan Dojo.",
          });
          return;
        }

        onProgressUpdated(json.updatedProgress);
        if (
          json.newlyCompletedMissions &&
          json.newlyCompletedMissions.length > 0
        ) {
          onMissionsCompleted?.(json.newlyCompletedMissions);
        }
        if (promoteCorrectToMastered) {
          setPromotedMastered(true);
          setSaveMessage({
            type: "success",
            text: "Semua huruf yang dijawab benar telah ditandai Hafal!",
          });
        } else {
          setSavedOnce(true);
          setSaveMessage({
            type: "success",
            text: `Progres ${json.updatedProgress.length} materi berhasil disimpan ke Dojo.`,
          });
        }
      } catch {
        setSaveMessage({
          type: "error",
          text: "Koneksi terputus saat menyimpan progres latihan.",
        });
      } finally {
        isSubmittingRef.current = false;
        setIsSaving(false);
      }
    },
    [onMissionsCompleted, onProgressUpdated],
  );

  // Auto-play audio saat soal Listening muncul
  useEffect(() => {
    if (!currentItem || finished || pickedOptionId !== null) return;
    if (currentItem.quizType === "listening") {
      const timer = window.setTimeout(() => {
        audioEngine.speakJapanese(
          currentItem.lesson.speechText,
          currentItem.lesson.audioUrl,
          { rate: 1 },
        );
      }, 180);
      return () => window.clearTimeout(timer);
    }
  }, [currentItem, finished, pickedOptionId]);

  // Putar announcer untuk soal non-listening (reading/meaning) tanpa mengganggu audio listening
  useEffect(() => {
    if (!currentItem || finished || currentItem.quizType === "listening") {
      return;
    }
    const key = `${currentIndex}-${currentItem.lesson.id}`;
    if (lastAnnouncedKeyRef.current === key) return;
    lastAnnouncedKeyRef.current = key;

    if (currentIndex === 0) {
      audioEngine.playAnnouncer("quiz_start");
    } else if (sessionItems && currentIndex === sessionItems.length - 1) {
      audioEngine.playAnnouncer("quiz_last");
    } else {
      audioEngine.playAnnouncer("quiz_next");
    }
  }, [currentItem, currentIndex, finished, sessionItems]);

  // Auto-save progres & putar audio hasil saat sesi selesai
  useEffect(() => {
    if (!finished || autoSavedSessionRef.current || records.length === 0)
      return;
    autoSavedSessionRef.current = true;
    const correctCount = records.filter((r) => r.isCorrect).length;
    const accuracy = Math.round((correctCount / records.length) * 100);
    if (accuracy === 100) {
      audioEngine.playSfx("victory");
      audioEngine.playAnnouncer("quiz_perfect");
    } else if (accuracy >= 70) {
      audioEngine.playSfx("victory");
    }
    void saveQuizResults(records, false);
  }, [finished, records, saveQuizResults]);

  const handleChooseOption = useCallback(
    (option: DojoQuizOption) => {
      if (!currentItem || pickedOptionId !== null || finished) return;
      const isCorrect = option.lessonId === currentItem.lesson.id;
      setPickedOptionId(option.lessonId);
      setRecords((prev) => [
        ...prev,
        {
          lesson: currentItem.lesson,
          isCorrect,
          pickedLessonId: option.lessonId,
        },
      ]);
      audioEngine.playSfx(isCorrect ? "correct" : "wrong");
    },
    [currentItem, finished, pickedOptionId],
  );

  const handleNext = useCallback(() => {
    if (!sessionItems || pickedOptionId === null) return;
    if (currentIndex + 1 >= sessionItems.length) {
      setFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
      setPickedOptionId(null);
    }
  }, [currentIndex, pickedOptionId, sessionItems]);

  // Shortcut keyboard Q-Y / 1-4 dan Enter/Space
  useEffect(() => {
    if (!currentItem || finished) return;

    function onKeyDown(event: KeyboardEvent) {
      if (pickedOptionId !== null) {
        if (isContinueShortcut(event)) {
          event.preventDefault();
          handleNext();
        }
        return;
      }

      if (!currentItem) return;
      const idx = resolveOptionShortcutIndex(event, currentItem.options.length);
      if (idx !== -1) {
        const target = currentItem.options[idx];
        if (target) {
          event.preventDefault();
          handleChooseOption(target);
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentItem, finished, handleChooseOption, handleNext, pickedOptionId]);

  function startSession(onlyLessonIds?: string[]) {
    const effectiveType: DojoQuizType =
      category !== "kanji" && quizType === "meaning" ? "reading" : quizType;
    const built = buildDojoQuizSession(lessons, {
      category,
      kanjiLevel,
      kanjiTheme,
      quizType: effectiveType,
      focus,
      count: onlyLessonIds ? onlyLessonIds.length : count,
      onlyLessonIds,
    });
    if (built.length === 0) return;

    autoSavedSessionRef.current = false;
    lastAnnouncedKeyRef.current = null;
    setSessionItems(built);
    setCurrentIndex(0);
    setPickedOptionId(null);
    setRecords([]);
    setFinished(false);
    setSavedOnce(false);
    setPromotedMastered(false);
    setSaveMessage(null);
  }

  // --- Layar Konfigurasi Awal ---
  if (!sessionItems) {
    return (
      <div className="mt-6 rounded-2xl border border-slate-800 bg-night-950/80 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold-400/40 bg-gold-500/15">
              <Headphones className="h-5 w-5 text-gold-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-50">
                Latihan Kuis & Listening Dojo
              </h2>
              <p className="text-xs text-slate-400">
                Uji hafalan huruf, arti Kanji, dan pendengaran audio Jepang
                langsung dari Dojo.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-slate-700 bg-night-900 px-3 py-1 text-xs font-semibold text-slate-300">
            {unmasteredPoolCount} belum hafal / {availablePoolCount} total
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300">
              Kategori Materi
            </span>
            <select
              aria-label="Kategori materi kuis Dojo"
              value={category}
              onChange={(event) => {
                const next = event.target.value as LessonCategory;
                setCategory(next);
                if (next !== "kanji" && quizType === "meaning") {
                  setQuizType("reading");
                }
              }}
              className="w-full rounded-xl border border-slate-700 bg-night-900 px-3 py-2.5 text-sm text-slate-100 focus:border-gold-400/70 focus:outline-none"
            >
              <option value="hiragana">Hiragana (Gojūon)</option>
              <option value="katakana">Katakana (Gojūon)</option>
              <option value="kanji">Kanji</option>
            </select>
          </label>

          {category === "kanji" ? (
            <>
              <label className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-300">
                  Level Kanji JLPT
                </span>
                <select
                  aria-label="Level Kanji kuis Dojo"
                  value={kanjiLevel}
                  onChange={(event) => {
                    const nextLevel = event.target.value as "ALL" | JlptLevel;
                    setKanjiLevel(nextLevel);
                    if (kanjiTheme !== "ALL") {
                      const remaining = lessons.filter(
                        (item) =>
                          item.category === "kanji" &&
                          (nextLevel === "ALL" ||
                            item.jlptLevel === nextLevel) &&
                          item.theme === kanjiTheme,
                      ).length;
                      if (remaining === 0) setKanjiTheme("ALL");
                    }
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-night-900 px-3 py-2.5 text-sm text-slate-100 focus:border-gold-400/70 focus:outline-none"
                >
                  {JLPT_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {level} ({kanjiLevelCounts[level]} Kanji)
                    </option>
                  ))}
                  <option value="ALL">
                    Semua Level ({kanjiLevelCounts.ALL} Kanji)
                  </option>
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-300">
                  Tema Kanji
                </span>
                <select
                  aria-label="Tema Kanji kuis Dojo"
                  value={kanjiTheme}
                  onChange={(event) =>
                    setKanjiTheme(event.target.value as "ALL" | KanjiThemeId)
                  }
                  className="w-full rounded-xl border border-slate-700 bg-night-900 px-3 py-2.5 text-sm text-slate-100 focus:border-gold-400/70 focus:outline-none"
                >
                  <option value="ALL">
                    Semua Tema ({kanjiThemeCounts.ALL})
                  </option>
                  {KANJI_THEMES.filter(
                    (theme) => kanjiThemeCounts[theme.id] > 0,
                  ).map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.label} ({kanjiThemeCounts[theme.id]})
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300">
              Tipe Latihan
            </span>
            <select
              aria-label="Tipe latihan kuis Dojo"
              value={quizType}
              onChange={(event) =>
                setQuizType(event.target.value as DojoQuizType)
              }
              className="w-full rounded-xl border border-slate-700 bg-night-900 px-3 py-2.5 text-sm text-slate-100 focus:border-gold-400/70 focus:outline-none"
            >
              <option value="listening">
                Listening (Dengar Audio → Pilih Huruf)
              </option>
              <option value="reading">Tebak Bacaan (Romaji)</option>
              {category === "kanji" ? (
                <option value="meaning">Tebak Arti Kanji</option>
              ) : null}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300">
              Fokus Materi
            </span>
            <select
              aria-label="Fokus materi latihan Dojo"
              value={focus}
              onChange={(event) =>
                setFocus(event.target.value as DojoQuizFocus)
              }
              className="w-full rounded-xl border border-slate-700 bg-night-900 px-3 py-2.5 text-sm text-slate-100 focus:border-gold-400/70 focus:outline-none"
            >
              <option value="unmastered">Prioritaskan yang Belum Hafal</option>
              <option value="all">Acak Semua Materi</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-300">
              Jumlah Soal
            </span>
            <select
              aria-label="Jumlah soal latihan Dojo"
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-night-900 px-3 py-2.5 text-sm text-slate-100 focus:border-gold-400/70 focus:outline-none"
            >
              {QUIZ_COUNTS.map((num) => (
                <option key={num} value={num}>
                  {num} soal
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Tips: tekan <strong>Q / W / E / R</strong> (atau angka{" "}
            <strong>1–4</strong>) untuk menjawab dan <strong>Enter</strong>{" "}
            untuk soal berikutnya.
          </p>
          <button
            type="button"
            disabled={availablePoolCount < 4}
            onClick={() => startSession()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-gold-500 to-amber-500 px-6 py-2.5 text-sm font-extrabold text-night-950 shadow-lg shadow-amber-500/20 transition hover:from-gold-400 hover:to-amber-400 disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Mulai Latihan</span>
          </button>
        </div>
      </div>
    );
  }

  // --- Layar Ringkasan Akhir ---
  if (finished) {
    const correctCount = records.filter((r) => r.isCorrect).length;
    const wrongRecords = records.filter((r) => !r.isCorrect);
    const accuracy = Math.round(
      (correctCount / Math.max(1, records.length)) * 100,
    );

    return (
      <div className="mt-6 space-y-5 rounded-2xl border border-slate-800 bg-night-950/85 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-50">
              Latihan Selesai!
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Skor kamu:{" "}
              <strong className="text-emerald-300">
                {correctCount} / {records.length}
              </strong>{" "}
              ({accuracy}% akurat)
            </p>
          </div>
          <div className="rounded-2xl border border-gold-400/40 bg-gold-500/10 px-4 py-2 text-center">
            <p className="text-[11px] font-semibold text-gold-300 uppercase">
              Akurasi
            </p>
            <p className="font-mono text-2xl font-extrabold text-gold-400">
              {accuracy}%
            </p>
          </div>
        </div>

        {saveMessage ? (
          <div
            role={saveMessage.type === "error" ? "alert" : "status"}
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              saveMessage.type === "error"
                ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
            }`}
          >
            {saveMessage.text}
          </div>
        ) : isSaving ? (
          <p className="text-xs text-slate-400">Menyimpan hasil latihan...</p>
        ) : null}

        {wrongRecords.length > 0 ? (
          <div className="space-y-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-xs font-bold tracking-wider text-rose-300 uppercase">
              Perlu Diulang ({wrongRecords.length})
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {wrongRecords.map((item) => (
                <div
                  key={`${item.lesson.id}-${item.pickedLessonId}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-night-950/90 px-3 py-2"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-jp text-2xl font-bold text-slate-50">
                      {item.lesson.symbol}
                    </span>
                    <div>
                      <p className="text-xs font-bold text-gold-400">
                        {item.lesson.reading}
                      </p>
                      <p className="text-[11px] text-slate-300">
                        {item.lesson.meaning}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Dengarkan ${item.lesson.symbol}`}
                    onClick={() =>
                      audioEngine.speakJapanese(
                        item.lesson.speechText,
                        item.lesson.audioUrl,
                        { rate: 0.9 },
                      )
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-night-900 text-gold-400 hover:border-gold-400/70"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2.5">
          {correctCount > 0 && !promotedMastered ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void saveQuizResults(records, true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-2 text-xs font-bold text-white transition hover:from-emerald-500 hover:to-teal-400 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>Tandai Semua Jawaban Benar sebagai Hafal</span>
            </button>
          ) : null}

          {!savedOnce && saveMessage?.type === "error" ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void saveQuizResults(records, false)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Simpan Ulang Progres</span>
            </button>
          ) : null}

          {wrongRecords.length > 0 ? (
            <button
              type="button"
              onClick={() => startSession(wrongRecords.map((r) => r.lesson.id))}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-100 transition hover:bg-rose-500/25"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Ulangi Huruf yang Salah</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setSessionItems(null)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-700 bg-night-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-gold-400/60 hover:text-gold-300"
          >
            <span>Atur Sesi Baru</span>
          </button>

          <button
            type="button"
            onClick={onExitToCards}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-800 bg-transparent px-4 py-2 text-xs font-medium text-slate-400 hover:border-slate-600 hover:text-slate-200"
          >
            <span>Kembali ke Kartu Dojo</span>
          </button>
        </div>
      </div>
    );
  }

  // --- Layar Soal Aktif ---
  if (!currentItem) return null;
  const answered = pickedOptionId !== null;
  const isPickedCorrect = pickedOptionId === currentItem.lesson.id;
  const progressPct = Math.round(
    ((currentIndex + (answered ? 1 : 0)) / sessionItems.length) * 100,
  );

  return (
    <div className="mt-6 space-y-5 rounded-2xl border border-slate-800 bg-night-950/85 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full border border-gold-400/40 bg-gold-500/15 px-3 py-0.5 font-bold text-gold-300 uppercase">
            {currentItem.quizType === "listening"
              ? "Listening"
              : currentItem.quizType === "meaning"
                ? "Tebak Arti"
                : "Tebak Bacaan"}
          </span>
          <span className="font-mono text-slate-300">
            Soal {currentIndex + 1} / {sessionItems.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSessionItems(null)}
          className="rounded-lg border border-slate-800 px-3 py-1 text-xs font-medium text-slate-400 hover:border-slate-600 hover:text-slate-200"
        >
          Akhiri Sesi
        </button>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-night-900">
        <div
          className="h-full rounded-full bg-gradient-to-r from-gold-500 to-emerald-400 transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="text-center">
        <p className="text-sm font-medium text-slate-300">
          {currentItem.prompt}
        </p>

        <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-night-900/90 px-4 py-6">
          {currentItem.hideSymbolUntilAnswered && !answered ? (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-gold-400/40 bg-gold-500/10">
              <Headphones className="h-10 w-10 text-gold-400" />
            </div>
          ) : (
            <p className="font-jp text-6xl font-bold text-slate-50">
              {currentItem.lesson.symbol}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                audioEngine.speakJapanese(
                  currentItem.lesson.speechText,
                  currentItem.lesson.audioUrl,
                  { rate: 1 },
                )
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-gold-400/50 bg-gold-500/15 px-3.5 py-1.5 text-xs font-bold text-gold-300 transition hover:bg-gold-500/25"
            >
              <Volume2 className="h-4 w-4" />
              <span>Putar Audio (1×)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                audioEngine.speakJapanese(
                  currentItem.lesson.speechText,
                  currentItem.lesson.audioUrl,
                  { rate: 0.7 },
                )
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-night-950 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-300"
            >
              <Volume2 className="h-4 w-4" />
              <span>Lambat (0.7×)</span>
            </button>
          </div>
          {(speechFeedback.state === "error" ||
            speechFeedback.state === "no_ja_voice") &&
          speechFeedback.message ? (
            <p role="status" className="text-center text-xs text-amber-200">
              {speechFeedback.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {currentItem.options.map((option, idx) => {
          const isPicked = pickedOptionId === option.lessonId;
          const isCorrectOption = option.lessonId === currentItem.lesson.id;

          let style =
            "border-slate-700/80 bg-night-900 text-slate-100 hover:border-gold-400/70 hover:bg-night-850";
          if (answered) {
            if (isCorrectOption) {
              style = "border-emerald-400 bg-emerald-500/20 text-emerald-100";
            } else if (isPicked && !isCorrectOption) {
              style = "border-rose-500 bg-rose-500/20 text-rose-100";
            } else {
              style = "border-slate-800 bg-night-950/60 text-slate-500";
            }
          }

          return (
            <button
              key={`${currentItem.lesson.id}-${option.lessonId}`}
              type="button"
              disabled={answered}
              onClick={() => handleChooseOption(option)}
              className={`flex min-h-[58px] items-center gap-3 rounded-xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-gold-400 disabled:cursor-default ${style}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/30 bg-black/25 font-mono text-xs font-bold">
                {OPTION_SHORTCUT_KEYS[idx] ?? String(idx + 1)}
              </span>
              <div className="min-w-0 flex-1">
                <span
                  className={`block font-bold ${
                    currentItem.quizType === "listening"
                      ? "font-jp text-2xl"
                      : "text-sm"
                  }`}
                >
                  {option.label}
                </span>
                {answered && option.subLabel ? (
                  <span className="block text-[11px] opacity-80">
                    {option.subLabel}
                  </span>
                ) : null}
              </div>
              {answered && isCorrectOption ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              ) : null}
              {answered && isPicked && !isCorrectOption ? (
                <XCircle className="h-5 w-5 shrink-0 text-rose-400" />
              ) : null}
            </button>
          );
        })}
      </div>

      {answered ? (
        <div
          className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
            isPickedCorrect
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-rose-500/40 bg-rose-500/10"
          }`}
        >
          <div className="space-y-1.5">
            <p
              className={`text-sm font-extrabold ${
                isPickedCorrect ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {isPickedCorrect
                ? "Benar!"
                : `Belum tepat — jawaban benar: ${currentItem.lesson.symbol} (${currentItem.lesson.reading})`}
            </p>
            <p className="text-xs text-slate-200">
              {currentItem.lesson.reading} — {currentItem.lesson.meaning}
            </p>
            <p className="flex items-start gap-1.5 text-xs text-amber-100/90">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-400" />
              <span>{currentItem.lesson.mnemonicTrick}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-gold-500 to-amber-500 px-5 py-2 text-sm font-bold text-night-950 transition hover:from-gold-400 hover:to-amber-400"
          >
            <span>
              {currentIndex + 1 >= sessionItems.length
                ? "Lihat Ringkasan"
                : "Berikutnya"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <p className="text-center text-[11px] text-slate-500">
          Shortcut: Q / W / E / R (atau 1–4) untuk jawab · Enter / Spasi lanjut.
        </p>
      )}
    </div>
  );
}
