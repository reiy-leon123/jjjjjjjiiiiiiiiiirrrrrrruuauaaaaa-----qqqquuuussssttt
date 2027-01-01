"use client";

import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Lightbulb,
  MessageSquareText,
  RotateCcw,
  Volume2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type { KanjiJukugoExample } from "@/db/lessons/kanji-jukugo";
import type {
  KanjiReadingGuide,
  KanjiReadingItem,
} from "@/db/lessons/kanji-readings-types";
import type { LessonStatus } from "@/db/schema";
import {
  audioEngine,
  JAPANESE_VOICE_PACKS,
  type JapaneseVoicePack,
  type SpeechFeedback,
} from "@/lib/audio";
import { getReadingAudioPath } from "@/lib/dojo-audio";
import type { DojoLessonDTO } from "@/lib/dojo-service";
import type { LessonStrokeData } from "@/lib/srs";
import type { UserStrokeInput } from "@/lib/stroke-evaluator";
import { PronunciationPractice } from "./PronunciationPractice";

const WritingCanvas = dynamic(
  () => import("./WritingCanvas").then((mod) => mod.WritingCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-slate-800 bg-night-950/85 p-6 text-xs text-slate-400">
        Menyiapkan kanvas latihan tulis...
      </div>
    ),
  },
);

interface CachedLessonDetail {
  strokePaths: LessonStrokeData;
  jukugo: KanjiJukugoExample[];
  readingGuide: KanjiReadingGuide | null;
}

const LESSON_DETAIL_CACHE_LIMIT = 40;
const lessonDetailClientCache = new Map<string, CachedLessonDetail>();

function setLessonDetailCache(id: string, detail: CachedLessonDetail): void {
  if (lessonDetailClientCache.has(id)) {
    lessonDetailClientCache.delete(id);
  } else if (lessonDetailClientCache.size >= LESSON_DETAIL_CACHE_LIMIT) {
    const oldest = lessonDetailClientCache.keys().next().value;
    if (oldest !== undefined) {
      lessonDetailClientCache.delete(oldest);
    }
  }
  lessonDetailClientCache.set(id, detail);
}

interface LessonDetailModalProps {
  lesson: DojoLessonDTO | null;
  isSaving: boolean;
  feedback: { type: "error" | "success"; message: string } | null;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onNavigate: (direction: "prev" | "next") => void;
  onUpdateStatus: (lessonId: string, status: LessonStatus) => void;
  onCompletePractice: (lessonId: string, strokes?: UserStrokeInput[]) => void;
}

const STATUS_BADGE: Record<LessonStatus, { label: string; className: string }> =
  {
    new: {
      label: "Baru",
      className: "border-slate-700 bg-slate-800/80 text-slate-300",
    },
    learning: {
      label: "Sedang Dipelajari",
      className: "border-amber-500/45 bg-amber-500/15 text-amber-300",
    },
    mastered: {
      label: "Sudah Hafal",
      className: "border-emerald-500/45 bg-emerald-500/15 text-emerald-300",
    },
  };

function ReadingItemCard({
  item,
  accent,
  lessonId,
}: {
  item: KanjiReadingItem;
  accent: "emerald" | "indigo";
  lessonId: string;
}) {
  const badgeClass =
    accent === "emerald"
      ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-200"
      : "border-indigo-500/45 bg-indigo-500/15 text-indigo-200";
  const boxClass =
    accent === "emerald"
      ? "border-emerald-500/25 bg-night-950/75"
      : "border-indigo-500/25 bg-night-950/75";

  return (
    <div className={`space-y-2.5 rounded-xl border p-3 ${boxClass}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`font-jp rounded-lg border px-2.5 py-0.5 text-sm font-bold ${badgeClass}`}
        >
          {item.kana}
        </span>
        <span className="text-xs font-semibold text-slate-300">
          {item.romaji}
        </span>
      </div>

      {/* Contoh Kata */}
      <div className="space-y-1.5">
        {item.examples.map((ex) => (
          <div
            key={`${lessonId}-${item.kana}-${ex.word}`}
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-night-900/75 px-2.5 py-1.5"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="font-jp text-sm font-bold text-slate-50">
                  {ex.word}
                </span>
                <span className="font-jp text-xs font-semibold text-gold-300">
                  {ex.reading}
                </span>
              </div>
              <p className="text-xs text-slate-300">{ex.meaning}</p>
            </div>
            <button
              type="button"
              aria-label={`Dengarkan kata ${ex.word}`}
              onClick={() =>
                audioEngine.speakJapanese(
                  ex.reading,
                  ex.audioUrl ?? getReadingAudioPath(ex.reading),
                  {
                    rate: 1,
                  },
                )
              }
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-night-950 text-gold-400 transition hover:border-gold-400/70 hover:bg-night-850"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Contoh Kalimat Pendek */}
      <div className="rounded-lg border border-slate-800 bg-night-900/50 p-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <MessageSquareText className="h-3 w-3" />
              <span>Contoh Kalimat</span>
            </p>
            <p className="font-jp text-sm leading-relaxed font-semibold text-slate-50">
              {item.sentence.jp}
            </p>
            <p className="font-jp text-xs text-gold-300/90">
              {item.sentence.reading}
            </p>
            <p className="text-xs text-slate-300">{item.sentence.meaning}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-1">
            <button
              type="button"
              aria-label={`Dengarkan kalimat ${item.sentence.jp}`}
              onClick={() =>
                audioEngine.speakJapanese(
                  item.sentence.jp,
                  item.sentence.audioUrl ??
                    getReadingAudioPath(item.sentence.jp),
                  { rate: 1 },
                )
              }
              className="inline-flex h-7 w-9 items-center justify-center rounded-lg border border-gold-400/45 bg-gold-500/10 text-[10px] font-bold text-gold-300 transition hover:bg-gold-500/20"
            >
              1×
            </button>
            <button
              type="button"
              aria-label={`Dengarkan kalimat lambat ${item.sentence.jp}`}
              onClick={() =>
                audioEngine.speakJapanese(
                  item.sentence.jp,
                  item.sentence.audioUrl ??
                    getReadingAudioPath(item.sentence.jp),
                  { rate: 0.7 },
                )
              }
              className="inline-flex h-7 w-9 items-center justify-center rounded-lg border border-slate-700 bg-night-950 text-[10px] font-semibold text-slate-300 transition hover:border-gold-400/60 hover:text-gold-300"
            >
              0.7×
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LessonDetailModal({
  lesson,
  isSaving,
  feedback,
  hasPrev,
  hasNext,
  onClose,
  onNavigate,
  onUpdateStatus,
  onCompletePractice,
}: LessonDetailModalProps) {
  const [speechFeedback, setSpeechFeedback] = useState<SpeechFeedback>({
    state: "idle",
  });
  const [speechVoice, setSpeechVoice] = useState<JapaneseVoicePack>("female");
  const [loadedDetail, setLoadedDetail] = useState<{
    lessonId: string;
    detail: CachedLessonDetail;
  } | null>(null);

  useEffect(() => {
    const unsubFeedback =
      audioEngine.subscribeSpeechFeedback(setSpeechFeedback);
    const unsubPrefs = audioEngine.subscribe((prefs) => {
      setSpeechVoice(prefs.speechVoice);
    });
    return () => {
      unsubFeedback();
      unsubPrefs();
    };
  }, []);

  const activeLessonId = lesson?.id ?? null;
  const activeLessonCategory = lesson?.category ?? null;
  const inlineStrokePaths = lesson?.strokePaths ?? [];
  const inlineJukugo = lesson?.jukugo ?? [];
  const inlineReadingGuide = lesson?.readingGuide ?? null;

  useEffect(() => {
    if (!activeLessonId) return;
    const needsDetailFetch =
      inlineStrokePaths.length === 0 ||
      (activeLessonCategory === "kanji" &&
        inlineReadingGuide === null &&
        inlineJukugo.length === 0);

    if (!needsDetailFetch) {
      setLessonDetailCache(activeLessonId, {
        strokePaths: inlineStrokePaths,
        jukugo: inlineJukugo,
        readingGuide: inlineReadingGuide,
      });
      return;
    }

    const cached = lessonDetailClientCache.get(activeLessonId);
    if (cached) {
      setLoadedDetail({ lessonId: activeLessonId, detail: cached });
      return;
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(
          `/api/dojo/lessons/${encodeURIComponent(activeLessonId)}/stroke`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          strokePaths?: LessonStrokeData;
          jukugo?: KanjiJukugoExample[];
          readingGuide?: KanjiReadingGuide | null;
        };
        const detail: CachedLessonDetail = {
          strokePaths: Array.isArray(json.strokePaths) ? json.strokePaths : [],
          jukugo: Array.isArray(json.jukugo) ? json.jukugo : [],
          readingGuide: json.readingGuide ?? null,
        };
        setLessonDetailCache(activeLessonId, detail);
        setLoadedDetail({
          lessonId: activeLessonId,
          detail,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.error("[Dojo] gagal memuat detail & guratan materi:", err);
      }
    })();

    return () => {
      controller.abort();
    };
  }, [
    activeLessonId,
    activeLessonCategory,
    inlineStrokePaths,
    inlineJukugo,
    inlineReadingGuide,
  ]);

  const cachedForLesson = lesson
    ? loadedDetail?.lessonId === lesson.id
      ? loadedDetail.detail
      : (lessonDetailClientCache.get(lesson.id) ?? null)
    : null;

  const resolvedStrokePaths: LessonStrokeData = !lesson
    ? []
    : lesson.strokePaths.length > 0
      ? lesson.strokePaths
      : (cachedForLesson?.strokePaths ?? []);

  const statusInfo = lesson ? STATUS_BADGE[lesson.status] : null;
  const readingGuide =
    lesson?.readingGuide ?? cachedForLesson?.readingGuide ?? null;
  const resolvedJukugo =
    lesson && lesson.jukugo.length > 0
      ? lesson.jukugo
      : (cachedForLesson?.jukugo ?? []);

  return (
    <Modal
      open={lesson !== null}
      onClose={onClose}
      title={
        lesson
          ? `Dojo · ${lesson.category.toUpperCase()} (${lesson.jlptLevel})`
          : "Detail Materi"
      }
      description={
        lesson
          ? "Pelajari trik hafal cepat, bacaan Kun'yomi/On'yomi, lalu latih coretan Anda di kanvas."
          : undefined
      }
      maxWidthClass="max-w-4xl"
    >
      {lesson && statusInfo ? (
        <div className="space-y-5">
          {feedback ? (
            <div
              role={feedback.type === "error" ? "alert" : "status"}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
                feedback.type === "error"
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              }`}
            >
              {feedback.message}
            </div>
          ) : null}

          {(speechFeedback.state === "error" ||
            speechFeedback.state === "no_ja_voice") &&
          speechFeedback.message ? (
            <div
              role="status"
              className="sticky top-0 z-10 rounded-xl border border-amber-500/45 bg-night-950/95 px-3.5 py-2 text-xs text-amber-100 shadow-lg backdrop-blur-sm"
            >
              {speechFeedback.message}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Kolom Kiri: Detail Huruf & Trik Hafal Cepat */}
            <div className="space-y-4">
              <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-night-950/85 p-4">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-slate-700/80 bg-night-900">
                  <span className="font-jp text-6xl font-bold text-slate-50">
                    {lesson.symbol}
                  </span>
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </span>
                    {lesson.themeLabel ? (
                      <span className="inline-flex items-center rounded-full border border-slate-700 bg-night-900 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                        {lesson.themeLabel}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xl font-bold text-gold-400">
                    {lesson.reading}
                  </p>
                  <p className="text-sm text-slate-200">{lesson.meaning}</p>
                  {readingGuide ? (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {readingGuide.kunyomi.length > 0 ? (
                        <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                          Kun:{" "}
                          <span className="font-jp">
                            {readingGuide.kunyomi.map((r) => r.kana).join("・")}
                          </span>
                        </span>
                      ) : null}
                      {readingGuide.onyomi.length > 0 ? (
                        <span className="rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold text-indigo-200">
                          On:{" "}
                          <span className="font-jp">
                            {readingGuide.onyomi.map((r) => r.kana).join("・")}
                          </span>
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      aria-label={`Dengarkan pelafalan normal ${lesson.symbol}`}
                      onClick={() =>
                        audioEngine.speakJapanese(
                          lesson.speechText,
                          lesson.audioUrl,
                          { rate: 1 },
                        )
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-gold-400/50 bg-gold-500/10 px-2.5 py-1 text-xs font-semibold text-gold-300 transition hover:bg-gold-500/20"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Dengar (1×)</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Dengarkan pelafalan lambat ${lesson.symbol}`}
                      onClick={() =>
                        audioEngine.speakJapanese(
                          lesson.speechText,
                          lesson.audioUrl,
                          { rate: 0.7 },
                        )
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-700 bg-night-900 px-2.5 py-1 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-300"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Lambat (0.7×)</span>
                    </button>
                  </div>
                  <fieldset
                    aria-label="Pilih suara pelafalan Jepang"
                    className="flex flex-wrap items-center gap-1 border-0 p-0 pt-0.5"
                  >
                    <span className="mr-1 text-[11px] font-medium text-slate-400">
                      Suara:
                    </span>
                    {JAPANESE_VOICE_PACKS.map((pack) => {
                      const active = speechVoice === pack.id;
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          title={pack.description}
                          aria-pressed={active}
                          onClick={() => {
                            audioEngine.setSpeechVoice(pack.id);
                            audioEngine.speakJapanese(
                              lesson.speechText,
                              lesson.audioUrl,
                              { rate: 1 },
                            );
                          }}
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${
                            active
                              ? "border-gold-400/70 bg-gold-500/20 text-gold-300"
                              : "border-slate-700/80 bg-night-900 text-slate-400 hover:border-slate-500 hover:text-slate-200"
                          }`}
                        >
                          {pack.shortLabel}
                        </button>
                      );
                    })}
                  </fieldset>
                </div>
              </div>

              <div className="rounded-2xl border border-gold-500/35 bg-gold-500/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-gold-400 uppercase">
                  <Lightbulb className="h-4 w-4" />
                  <span>Trik Hafal Cepat</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-amber-50">
                  {lesson.mnemonicTrick}
                </p>
              </div>

              <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sky-300 uppercase">
                  <Eye className="h-4 w-4" />
                  <span>Petunjuk Visual</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-sky-100">
                  {lesson.visualHint}
                </p>
              </div>

              {readingGuide ? (
                <div className="space-y-4 rounded-2xl border border-slate-800 bg-night-900/70 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-200 uppercase">
                    <BookOpen className="h-4 w-4 text-gold-400" />
                    <span>Cara Baca: Kun'yomi &amp; On'yomi</span>
                  </div>

                  {readingGuide.kunyomi.length > 0 ? (
                    <div className="space-y-2">
                      <div>
                        <p className="text-xs font-bold text-emerald-300">
                          Kun'yomi (訓読み)
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Bacaan asli Jepang — sering dipakai berdiri sendiri
                          atau diikuti okurigana.
                        </p>
                      </div>
                      <div className="space-y-2">
                        {readingGuide.kunyomi.map((item) => (
                          <ReadingItemCard
                            key={`${lesson.id}-kun-${item.kana}`}
                            item={item}
                            accent="emerald"
                            lessonId={lesson.id}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {readingGuide.onyomi.length > 0 ? (
                    <div className="space-y-2">
                      <div>
                        <p className="text-xs font-bold text-indigo-300">
                          On'yomi (音読み)
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Bacaan serapan Tionghoa — sering dipakai pada kata
                          gabungan (jukugo).
                        </p>
                      </div>
                      <div className="space-y-2">
                        {readingGuide.onyomi.map((item) => (
                          <ReadingItemCard
                            key={`${lesson.id}-on-${item.kana}`}
                            item={item}
                            accent="indigo"
                            lessonId={lesson.id}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : resolvedJukugo.length > 0 ? (
                <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-indigo-300 uppercase">
                    <BookOpen className="h-4 w-4" />
                    <span>Contoh Kata (Jukugo)</span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {resolvedJukugo.map((item) => (
                      <div
                        key={`${lesson.id}-${item.word}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-night-950/75 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-jp text-base font-bold text-slate-50">
                              {item.word}
                            </span>
                            <span className="font-jp text-xs font-semibold text-gold-300">
                              {item.reading}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">
                            {item.meaning}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Dengarkan kata ${item.word}`}
                          onClick={() =>
                            audioEngine.speakJapanese(
                              item.reading,
                              getReadingAudioPath(item.reading),
                              {
                                rate: 1,
                              },
                            )
                          }
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-night-900 text-gold-400 transition hover:border-gold-400/70 hover:bg-night-850"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <PronunciationPractice lesson={lesson} />

              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 uppercase">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Ubah Status Penguasaan</span>
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={isSaving || lesson.status === "learning"}
                    onClick={() => onUpdateStatus(lesson.id, "learning")}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Tandai Sedang Dipelajari</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSaving || lesson.status === "mastered"}
                    onClick={() => onUpdateStatus(lesson.id, "mastered")}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Tandai Sudah Hafal</span>
                  </button>
                </div>
                {lesson.status !== "new" ? (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => onUpdateStatus(lesson.id, "new")}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-600 hover:text-slate-200 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset ke Baru</span>
                  </button>
                ) : null}
              </div>
            </div>

            {/* Kolom Kanan: Kanvas Latihan Tulis */}
            <WritingCanvas
              symbol={lesson.symbol}
              strokePaths={resolvedStrokePaths}
              practiceCount={lesson.practiceCount}
              bestStrokeScore={lesson.bestStrokeScore}
              isSaving={isSaving}
              onCompletePractice={(strokes) =>
                onCompletePractice(lesson.id, strokes)
              }
            />
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 pt-3">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => onNavigate("prev")}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-700 bg-night-950 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/50 hover:text-gold-400 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={() => onNavigate("next")}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-700 bg-night-950 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/50 hover:text-gold-400 disabled:opacity-40"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
