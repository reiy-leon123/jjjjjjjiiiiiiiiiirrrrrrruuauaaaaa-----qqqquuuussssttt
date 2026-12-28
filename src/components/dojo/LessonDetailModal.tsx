"use client";

import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Lightbulb,
  RotateCcw,
  Volume2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { LessonStatus } from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import type { DojoLessonDTO } from "@/lib/dojo-service";
import { PronunciationPractice } from "./PronunciationPractice";
import { WritingCanvas } from "./WritingCanvas";

interface LessonDetailModalProps {
  lesson: DojoLessonDTO | null;
  isSaving: boolean;
  feedback: { type: "error" | "success"; message: string } | null;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onNavigate: (direction: "prev" | "next") => void;
  onUpdateStatus: (lessonId: string, status: LessonStatus) => void;
  onCompletePractice: (lessonId: string) => void;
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
  const statusInfo = lesson ? STATUS_BADGE[lesson.status] : null;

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
          ? "Pelajari trik hafal cepat, lalu latih coretan Anda di kanvas."
          : undefined
      }
      maxWidthClass="max-w-3xl"
    >
      {lesson && statusInfo ? (
        <div className="max-h-[76vh] space-y-5 overflow-y-auto pr-1">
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

              {lesson.jukugo.length > 0 ? (
                <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-indigo-300 uppercase">
                    <BookOpen className="h-4 w-4" />
                    <span>Contoh Kata (Jukugo)</span>
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {lesson.jukugo.map((item) => (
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
                            audioEngine.speakJapanese(item.reading, null, {
                              rate: 1,
                            })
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
              strokePaths={lesson.strokePaths}
              practiceCount={lesson.practiceCount}
              isSaving={isSaving}
              onCompletePractice={() => onCompletePractice(lesson.id)}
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
