"use client";

import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  History,
  Save,
  ScrollText,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { JLPT_LEVELS, type LessonJlptLevel } from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import type { HistorySummaryResult } from "@/lib/history-service";
import type { GrimoireGroup } from "@/lib/srs";
import {
  FSRS_RATING_META,
  type FsrsRatingValue,
  formatNextReviewLabel,
  STUDY_MODE_SHORT_LABELS,
} from "@/lib/study-modes";
import { SaveSlotsPanel } from "./SaveSlotsPanel";

interface HistoryClientProps {
  characterName: string;
  initialData: HistorySummaryResult;
}

type HistoryTab = "logs" | "saves" | "grimoire";

const OUTCOME_LABEL: Record<string, { label: string; className: string }> = {
  checkpoint: {
    label: "Checkpoint",
    className: "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
  },
  saved: {
    label: "Simpan Manual",
    className: "border-gold-400/35 bg-gold-500/15 text-gold-400",
  },
  game_over: {
    label: "Tumbang",
    className: "border-rose-500/35 bg-rose-500/15 text-rose-300",
  },
  stage_clear: {
    label: "Stage Selesai",
    className: "border-sky-500/35 bg-sky-500/15 text-sky-300",
  },
};

const GRIMOIRE_GROUP_STYLE: Record<
  GrimoireGroup,
  { label: string; badge: string; card: string; bar: string }
> = {
  weak: {
    label: "Perlu Diulang",
    badge: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    card: "border-rose-500/30 bg-rose-500/5",
    bar: "bg-rose-500",
  },
  learning: {
    label: "Sedang Dipelajari",
    badge: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    card: "border-amber-500/25 bg-amber-500/5",
    bar: "bg-amber-400",
  },
  mastered: {
    label: "Dikuasai",
    badge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    card: "border-emerald-500/25 bg-emerald-500/5",
    bar: "bg-emerald-400",
  },
};

const GROUP_FILTERS: Array<{ key: "all" | GrimoireGroup; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "weak", label: "Perlu Diulang (Lemah)" },
  { key: "learning", label: "Sedang Dipelajari" },
  { key: "mastered", label: "Dikuasai" },
];

export function HistoryClient({
  characterName,
  initialData,
}: HistoryClientProps) {
  const [activeTab, setActiveTab] = useState<HistoryTab>("logs");
  const [grimoireFilter, setGrimoireFilter] = useState<"all" | GrimoireGroup>(
    "all",
  );
  const [jlptFilter, setJlptFilter] = useState<"ALL" | LessonJlptLevel>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    audioEngine.stopAmbience();
    audioEngine.playBgm("hub");
  }, []);

  const filteredGrimoire = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialData.grimoire.filter((item) => {
      if (grimoireFilter !== "all" && item.group !== grimoireFilter) {
        return false;
      }
      if (jlptFilter !== "ALL" && item.jlptLevel !== jlptFilter) {
        return false;
      }
      if (q.length > 0) {
        return (
          item.prompt.toLowerCase().includes(q) ||
          (item.subPrompt?.toLowerCase().includes(q) ?? false) ||
          item.correctAnswerText.toLowerCase().includes(q) ||
          item.explanation.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [grimoireFilter, initialData.grimoire, jlptFilter, searchQuery]);

  return (
    <section className="mt-6 rounded-3xl border border-slate-800 bg-night-900/95 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-gold-500/35 bg-gold-500/15">
            <History className="h-6 w-6 text-gold-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-50">
              Riwayat &amp; Grimoire
            </h1>
            <p className="text-sm text-slate-400">
              Rekam jejak petualangan, slot simpan, dan catatan belajar milik{" "}
              {characterName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-3 py-1 font-semibold text-rose-300">
            {initialData.stats.weakCount} Lemah
          </span>
          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-semibold text-amber-300">
            {initialData.stats.learningCount} Dipelajari
          </span>
          <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-300">
            {initialData.stats.masteredCount} Dikuasai
          </span>
        </div>
      </div>

      {/* Navigasi 3 Tab */}
      <div
        role="tablist"
        aria-label="Tab riwayat dan Grimoire"
        className="mt-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "logs"}
          onClick={() => setActiveTab("logs")}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            activeTab === "logs"
              ? "border-gold-400/60 bg-gold-500/15 text-gold-400"
              : "border-slate-800 bg-night-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
          }`}
        >
          <History className="h-4 w-4" />
          <span>Riwayat Petualangan</span>
          <span className="rounded-md bg-night-900/90 px-1.5 py-0.5 text-[11px]">
            {initialData.stats.totalLogs}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "saves"}
          onClick={() => setActiveTab("saves")}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            activeTab === "saves"
              ? "border-gold-400/60 bg-gold-500/15 text-gold-400"
              : "border-slate-800 bg-night-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
          }`}
        >
          <Save className="h-4 w-4" />
          <span>Save &amp; Load Slots</span>
          <span className="rounded-md bg-night-900/90 px-1.5 py-0.5 text-[11px]">
            {initialData.stats.totalSlots}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "grimoire"}
          onClick={() => setActiveTab("grimoire")}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            activeTab === "grimoire"
              ? "border-gold-400/60 bg-gold-500/15 text-gold-400"
              : "border-slate-800 bg-night-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
          }`}
        >
          <ScrollText className="h-4 w-4" />
          <span>Buku Catatan / Grimoire</span>
          <span className="rounded-md bg-night-900/90 px-1.5 py-0.5 text-[11px]">
            {initialData.stats.totalGrimoire}
          </span>
        </button>
      </div>

      {/* Konten Tab 1: Riwayat Petualangan */}
      {activeTab === "logs" ? (
        <div className="mt-5">
          {initialData.adventureLogs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-800 bg-night-950/60 px-4 py-10 text-center text-sm text-slate-400">
              Belum ada sesi petualangan tercatat. Selesaikan pertempuran atau
              capai Checkpoint di Mode Petualangan untuk mengisi riwayat
              otomatis.
            </p>
          ) : (
            <ul className="space-y-3">
              {initialData.adventureLogs.map((log) => {
                const badge = OUTCOME_LABEL[log.outcome] ?? {
                  label: log.outcome,
                  className: "border-slate-700 bg-slate-800 text-slate-300",
                };
                return (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-night-950/80 p-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-slate-700 bg-night-900 px-2 py-0.5 text-xs font-extrabold text-slate-100">
                          {log.jlptLevel}
                        </span>
                        <span className="text-sm font-bold text-slate-100">
                          CP {log.startedFromCheckpoint} → CP{" "}
                          {log.endedAtCheckpoint}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span>{formatDate(log.createdAt)}</span>
                        <span>Monster: {log.monstersDefeated}</span>
                        <span>
                          Benar:{" "}
                          <strong className="text-emerald-300">
                            {log.questionsCorrect}
                          </strong>
                        </span>
                        <span>
                          Salah:{" "}
                          <strong className="text-rose-300">
                            {log.questionsWrong}
                          </strong>
                        </span>
                        <span>
                          Akurasi:{" "}
                          <strong className="text-gold-400">
                            {log.accuracyPercent !== null
                              ? `${log.accuracyPercent}%`
                              : "-"}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/adventure/${log.jlptLevel}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-gold-400/45 bg-gold-500/10 px-3.5 py-1.5 text-xs font-bold text-gold-400 transition hover:bg-gold-500/20"
                    >
                      <span>Lanjut dari Sini</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}

      {/* Konten Tab 2: Save & Load Slots */}
      {activeTab === "saves" ? (
        <div className="mt-5 rounded-2xl border border-slate-800 bg-night-950/80 p-5">
          <SaveSlotsPanel initialSlots={initialData.saveSlots} />
        </div>
      ) : null}

      {/* Konten Tab 3: Buku Catatan / Grimoire */}
      {activeTab === "grimoire" ? (
        <div className="mt-5 space-y-5">
          {/* Kartu Ringkasan 3 Grup */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                <span>Perlu Diulang (Lemah)</span>
              </div>
              <p className="mt-1 text-2xl font-extrabold text-slate-50">
                {initialData.stats.weakCount}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <Clock className="h-4 w-4" />
                <span>Sedang Dipelajari</span>
              </div>
              <p className="mt-1 text-2xl font-extrabold text-slate-50">
                {initialData.stats.learningCount}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Dikuasai</span>
              </div>
              <p className="mt-1 text-2xl font-extrabold text-slate-50">
                {initialData.stats.masteredCount}
              </p>
            </div>
          </div>

          {/* Filter Grup, JLPT, Pencarian */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {GROUP_FILTERS.map((filter) => {
                const isActive = grimoireFilter === filter.key;
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setGrimoireFilter(filter.key)}
                    className={`min-h-[34px] rounded-full border px-3 py-1 text-xs font-bold transition ${
                      isActive
                        ? "border-crimson-500/60 bg-crimson-500/20 text-rose-200"
                        : "border-slate-800 bg-night-950 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  aria-label="Cari soal, kata, atau penjelasan di Grimoire"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Cari soal / kata / penjelasan..."
                  className="w-full rounded-xl border border-slate-700/80 bg-night-950 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-gold-400/70 focus:outline-none sm:w-56"
                />
              </div>

              <select
                aria-label="Filter tingkatan JLPT Grimoire"
                value={jlptFilter}
                onChange={(event) =>
                  setJlptFilter(event.target.value as "ALL" | LessonJlptLevel)
                }
                className="rounded-xl border border-slate-700/80 bg-night-950 px-3 py-2 text-xs font-medium text-slate-200 focus:border-gold-400/70 focus:outline-none"
              >
                <option value="ALL">Semua JLPT</option>
                <option value="BASIC">BASIC (Kana)</option>
                {JLPT_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredGrimoire.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-800 bg-night-950/60 px-4 py-10 text-center text-sm text-slate-400">
              {initialData.grimoire.length === 0
                ? "Grimoire masih kosong. Bertarunglah melawan monster di Mode Petualangan untuk mencatat soal yang Anda temui."
                : "Tidak ada catatan soal yang cocok dengan filter saat ini."}
            </p>
          ) : (
            <ul className="space-y-3">
              {filteredGrimoire.map((item) => {
                const style = GRIMOIRE_GROUP_STYLE[item.group];
                const masteryPct = Math.round((item.masteryScore / 5) * 100);
                const ratingMeta =
                  item.lastRating &&
                  item.lastRating >= 1 &&
                  item.lastRating <= 4
                    ? FSRS_RATING_META[item.lastRating as FsrsRatingValue]
                    : null;
                return (
                  <li
                    key={item.id}
                    className={`rounded-2xl border p-4 ${style.card}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${style.badge}`}
                          >
                            {style.label}
                          </span>
                          {ratingMeta ? (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ratingMeta.badgeClass}`}
                            >
                              FSRS: {ratingMeta.shortLabel}
                            </span>
                          ) : null}
                          <span className="rounded-md bg-night-900 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                            {item.jlptLevel} · {item.category}
                          </span>
                          <span className="rounded-md border border-slate-700/80 bg-night-950 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                            {STUDY_MODE_SHORT_LABELS[item.direction]}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Benar:{" "}
                            <strong className="text-emerald-300">
                              {item.correctCount}
                            </strong>{" "}
                            · Salah:{" "}
                            <strong className="text-rose-300">
                              {item.wrongCount}
                            </strong>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Jadwal ulang:{" "}
                          <strong className="text-slate-200">
                            {formatNextReviewLabel(item.nextReviewAt)}
                          </strong>
                          {item.stability !== undefined &&
                          item.reps !== undefined
                            ? ` · Rep ${item.reps} · Stabilitas ${item.stability.toFixed(1)}h`
                            : ""}
                        </p>
                        <p className="text-sm font-medium text-slate-200">
                          {item.prompt}
                        </p>
                        {item.subPrompt ? (
                          <p className="font-jp text-xl font-bold text-gold-400">
                            {item.subPrompt}
                          </p>
                        ) : null}
                      </div>

                      <div className="w-32 shrink-0 space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>Penguasaan</span>
                          <span className="font-mono text-slate-200">
                            {item.masteryScore}/5
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-night-950">
                          <div
                            className={`h-full rounded-full transition-all ${style.bar}`}
                            style={{ width: `${masteryPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-slate-800/70 pt-3 text-xs">
                      <div className="space-y-1">
                        <p className="text-emerald-300">
                          Jawaban benar:{" "}
                          <strong className="text-emerald-200">
                            {item.correctAnswerText}
                          </strong>
                        </p>
                        <p className="leading-relaxed text-slate-400">
                          {item.explanation}
                        </p>
                      </div>

                      {item.lessonId ? (
                        <Link
                          href="/dojo"
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>Pelajari di Dojo</span>
                        </Link>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
