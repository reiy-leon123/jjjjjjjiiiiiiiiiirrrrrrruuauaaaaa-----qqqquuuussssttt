"use client";

import {
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Headphones,
  PenTool,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { MissionToastBanner } from "@/components/goals/MissionToastBanner";
import { Modal } from "@/components/ui/Modal";
import { KANJI_THEMES, type KanjiThemeId } from "@/db/lessons/kanji-themes";
import {
  JLPT_LEVELS,
  type JlptLevel,
  type LessonCategory,
  type LessonStatus,
} from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import type { DojoLessonDTO, DojoProgressCounts } from "@/lib/dojo-service";
import type { NewlyCompletedMissionDTO } from "@/lib/goal-service";
import type { UserStrokeInput } from "@/lib/stroke-evaluator";
import { DojoQuizPanel, type UpdatedLessonProgressItem } from "./DojoQuizPanel";
import { LessonDetailModal } from "./LessonDetailModal";

interface DojoClientProps {
  characterName: string;
  initialLessons: DojoLessonDTO[];
  initialSummary: DojoProgressCounts;
  todayQueueLessonIds?: string[];
  initialFocusToday?: boolean;
}

const CATEGORY_TABS: Array<{ key: LessonCategory; label: string }> = [
  { key: "hiragana", label: "Hiragana" },
  { key: "katakana", label: "Katakana" },
  { key: "kanji", label: "Kanji" },
];

const KANJI_JLPT_FILTERS: Array<"ALL" | JlptLevel> = ["ALL", ...JLPT_LEVELS];
const DOJO_PAGE_SIZE = 60;

const CARD_STATUS_STYLES: Record<
  LessonStatus,
  { card: string; badge: string; label: string }
> = {
  new: {
    card: "border-slate-800 bg-night-950/80 hover:border-slate-600",
    badge: "bg-slate-800 text-slate-300",
    label: "Baru",
  },
  learning: {
    card: "border-amber-500/45 bg-amber-500/10 hover:border-amber-400/75",
    badge: "bg-amber-500/20 text-amber-300",
    label: "Dipelajari",
  },
  mastered: {
    card: "border-emerald-500/45 bg-emerald-500/10 hover:border-emerald-400/75",
    badge: "bg-emerald-500/20 text-emerald-300",
    label: "Hafal",
  },
};

export function DojoClient({
  characterName,
  initialLessons,
  initialSummary,
  todayQueueLessonIds = [],
  initialFocusToday = false,
}: DojoClientProps) {
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    audioEngine.stopAmbience();
    audioEngine.playBgm("dojo");
  }, []);

  const [lessons, setLessons] = useState<DojoLessonDTO[]>(initialLessons);
  const [summary, setSummary] = useState<DojoProgressCounts>(initialSummary);
  const [dojoMode, setDojoMode] = useState<"cards" | "quiz">("cards");
  const [activeCategory, setActiveCategory] =
    useState<LessonCategory>("hiragana");
  const [kanjiFilter, setKanjiFilter] = useState<"ALL" | JlptLevel>("ALL");
  const [kanjiThemeFilter, setKanjiThemeFilter] = useState<
    "ALL" | KanjiThemeId
  >("ALL");
  const [statusFilter, setStatusFilter] = useState<"all" | LessonStatus>("all");
  const [todayOnly, setTodayOnly] = useState(
    initialFocusToday && todayQueueLessonIds.length > 0,
  );
  const [missionToast, setMissionToast] = useState<NewlyCompletedMissionDTO[]>(
    [],
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(DOJO_PAGE_SIZE);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [modalFeedback, setModalFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkConfirmStatus, setBulkConfirmStatus] =
    useState<LessonStatus | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const categoryStats = useMemo(() => {
    const map: Record<LessonCategory, { total: number; mastered: number }> = {
      hiragana: { total: 0, mastered: 0 },
      katakana: { total: 0, mastered: 0 },
      kanji: { total: 0, mastered: 0 },
    };
    for (const item of lessons) {
      map[item.category].total += 1;
      if (item.status === "mastered") map[item.category].mastered += 1;
    }
    return map;
  }, [lessons]);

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
      if (kanjiFilter !== "ALL" && item.jlptLevel !== kanjiFilter) continue;
      counts.ALL += 1;
      if (item.theme) {
        counts[item.theme] += 1;
      }
    }
    return counts;
  }, [kanjiFilter, lessons]);

  const todayOrderMap = useMemo(
    () => new Map(todayQueueLessonIds.map((id, idx) => [id, idx])),
    [todayQueueLessonIds],
  );

  const visibleLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = lessons.filter((item) => {
      if (todayOnly) {
        if (!todayOrderMap.has(item.id)) return false;
      } else {
        if (item.category !== activeCategory) return false;
        if (
          activeCategory === "kanji" &&
          kanjiFilter !== "ALL" &&
          item.jlptLevel !== kanjiFilter
        ) {
          return false;
        }
        if (
          activeCategory === "kanji" &&
          kanjiThemeFilter !== "ALL" &&
          item.theme !== kanjiThemeFilter
        ) {
          return false;
        }
      }
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (q.length > 0) {
        return (
          item.symbol.toLowerCase().includes(q) ||
          item.reading.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (todayOnly) {
      return [...filtered].sort(
        (a, b) =>
          (todayOrderMap.get(a.id) ?? 999) - (todayOrderMap.get(b.id) ?? 999),
      );
    }
    return filtered;
  }, [
    activeCategory,
    kanjiFilter,
    kanjiThemeFilter,
    lessons,
    searchQuery,
    statusFilter,
    todayOnly,
    todayOrderMap,
  ]);

  // Reset batas pagination setiap kali tab/filter/pencarian berubah agar DOM tetap ringan
  // biome-ignore lint/correctness/useExhaustiveDependencies: sengaja reset batas halaman saat filter berubah
  useEffect(() => {
    setVisibleLimit(DOJO_PAGE_SIZE);
  }, [
    activeCategory,
    kanjiFilter,
    kanjiThemeFilter,
    statusFilter,
    searchQuery,
  ]);

  const renderedLessons = useMemo(
    () => visibleLessons.slice(0, visibleLimit),
    [visibleLessons, visibleLimit],
  );
  const remainingCount = Math.max(
    0,
    visibleLessons.length - renderedLessons.length,
  );

  const selectedIndex = useMemo(() => {
    if (!selectedLessonId) return -1;
    return visibleLessons.findIndex((item) => item.id === selectedLessonId);
  }, [selectedLessonId, visibleLessons]);

  const selectedLesson = useMemo(() => {
    if (!selectedLessonId) return null;
    return lessons.find((item) => item.id === selectedLessonId) ?? null;
  }, [lessons, selectedLessonId]);

  const masteredPercent =
    summary.total > 0
      ? Math.round((summary.masteredCount / summary.total) * 100)
      : 0;

  async function mutateProgress(payload: {
    lessonId: string;
    status?: LessonStatus;
    incrementPractice?: boolean;
    strokes?: UserStrokeInput[];
  }) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSaving(true);
    setModalFeedback(null);

    try {
      const res = await fetch("/api/dojo/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        progress?: {
          lessonId: string;
          status: LessonStatus;
          practiceCount: number;
          bestStrokeScore?: number;
          updatedAt: number;
        };
        strokeEvaluation?: { score: number; grade: string } | null;
        newlyCompletedMissions?: NewlyCompletedMissionDTO[];
        error?: { message?: string };
      };

      if (!res.ok || !json.progress) {
        setModalFeedback({
          type: "error",
          message: json.error?.message ?? "Gagal menyimpan progres Dojo.",
        });
        return;
      }

      const updated = json.progress;
      setLessons((prev) => {
        const next = prev.map((item) =>
          item.id === updated.lessonId
            ? {
                ...item,
                status: updated.status,
                practiceCount: updated.practiceCount,
                bestStrokeScore:
                  updated.bestStrokeScore ?? item.bestStrokeScore,
                updatedAt: updated.updatedAt,
              }
            : item,
        );
        setSummary(recomputeSummary(next));
        return next;
      });

      if (
        json.newlyCompletedMissions &&
        json.newlyCompletedMissions.length > 0
      ) {
        audioEngine.playSfx("mission_complete");
        setMissionToast(json.newlyCompletedMissions);
      }

      const scoreSuffix =
        json.strokeEvaluation && json.strokeEvaluation.score > 0
          ? ` Nilai tulisan: ${json.strokeEvaluation.score}%.`
          : "";
      setModalFeedback({
        type: "success",
        message: payload.incrementPractice
          ? `Latihan tercatat! Total latihan sekarang ${updated.practiceCount}×.${scoreSuffix}`
          : `Status diperbarui menjadi "${CARD_STATUS_STYLES[updated.status].label}".`,
      });
    } catch {
      setModalFeedback({
        type: "error",
        message: "Koneksi terputus saat menyimpan progres Dojo.",
      });
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  }

  function handleBulkProgressUpdated(updates: UpdatedLessonProgressItem[]) {
    const updateMap = new Map(updates.map((u) => [u.lessonId, u]));
    setLessons((prev) => {
      const next = prev.map((item) => {
        const updated = updateMap.get(item.id);
        if (!updated) return item;
        return {
          ...item,
          status: updated.status,
          practiceCount: updated.practiceCount,
          updatedAt: updated.updatedAt,
        };
      });
      setSummary(recomputeSummary(next));
      return next;
    });
  }

  async function applyBulkStatus(targetStatus: LessonStatus) {
    if (isSubmittingRef.current || selectedIds.size === 0) return;
    isSubmittingRef.current = true;
    setIsSaving(true);
    setBulkFeedback(null);
    const idsToUpdate = [...selectedIds];

    try {
      const res = await fetch("/api/dojo/progress/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonIds: idsToUpdate,
          status: targetStatus,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        updatedIds?: string[];
        status?: LessonStatus;
        updatedAt?: number;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.updatedIds || !json.status) {
        setBulkFeedback({
          type: "error",
          message:
            json?.error?.message ?? "Gagal memperbarui status huruf massal.",
        });
        return;
      }

      const updatedSet = new Set(json.updatedIds);
      const nextStatus = json.status;
      const nextUpdatedAt = json.updatedAt ?? Date.now();
      setLessons((prev) => {
        const next = prev.map((item) =>
          updatedSet.has(item.id)
            ? { ...item, status: nextStatus, updatedAt: nextUpdatedAt }
            : item,
        );
        setSummary(recomputeSummary(next));
        return next;
      });
      audioEngine.playSfx("correct");
      setBulkFeedback({
        type: "success",
        message: `${json.updatedIds.length} huruf berhasil ditandai "${CARD_STATUS_STYLES[nextStatus].label}".`,
      });
      setSelectedIds(new Set());
      setBulkConfirmStatus(null);
    } catch {
      setBulkFeedback({
        type: "error",
        message: "Koneksi terputus saat memperbarui status massal.",
      });
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  }

  function handleBulkActionClick(targetStatus: LessonStatus) {
    if (selectedIds.size === 0 || isSaving) return;
    if (selectedIds.size > 50) {
      setBulkConfirmStatus(targetStatus);
      return;
    }
    void applyBulkStatus(targetStatus);
  }

  function toggleCardSelection(lessonId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(lessonId)) {
        next.delete(lessonId);
      } else {
        next.add(lessonId);
      }
      return next;
    });
  }

  function handleNavigate(direction: "prev" | "next") {
    if (selectedIndex === -1) return;
    const nextIdx =
      direction === "prev" ? selectedIndex - 1 : selectedIndex + 1;
    const target = visibleLessons[nextIdx];
    if (target) {
      setModalFeedback(null);
      setSelectedLessonId(target.id);
    }
  }

  return (
    <section className="mt-6 rounded-3xl border border-slate-800 bg-night-900/95 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/15">
            <BookOpen className="h-6 w-6 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-50">
              Dojo Pembelajaran
            </h1>
            <p className="text-sm text-slate-400">
              {summary.masteredCount} / {summary.total} huruf dikuasai oleh{" "}
              {characterName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {summary.masteredCount} Hafal
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-semibold text-amber-300">
            <Clock className="h-3.5 w-3.5" />
            {summary.learningCount} Dipelajari
          </span>
          <span className="rounded-full border border-slate-700 bg-night-950 px-3 py-1 font-semibold text-slate-300">
            {summary.newCount} Baru
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
          <span>Progres Penguasaan Total</span>
          <span className="font-mono text-emerald-400">{masteredPercent}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-night-950">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all"
            style={{ width: `${masteredPercent}%` }}
          />
        </div>
      </div>

      {/* Switcher Mode Dojo */}
      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDojoMode("cards")}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            dojoMode === "cards"
              ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-300"
              : "border-slate-800 bg-night-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Belajar Kartu & Tulis</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSelectedLessonId(null);
            setSelectionMode(false);
            setSelectedIds(new Set());
            setBulkConfirmStatus(null);
            setDojoMode("quiz");
          }}
          className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
            dojoMode === "quiz"
              ? "border-gold-400/60 bg-gold-500/15 text-gold-400"
              : "border-slate-800 bg-night-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
          }`}
        >
          <Headphones className="h-4 w-4" />
          <span>Latihan Kuis & Listening</span>
        </button>
      </div>

      {dojoMode === "quiz" ? (
        <DojoQuizPanel
          lessons={lessons}
          onProgressUpdated={handleBulkProgressUpdated}
          onMissionsCompleted={(completed) => {
            if (completed.length > 0) {
              audioEngine.playSfx("mission_complete");
              setMissionToast(completed);
            }
          }}
          onExitToCards={() => setDojoMode("cards")}
        />
      ) : (
        <>
          {/* Tab Kategori */}
          {todayQueueLessonIds.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs">
              <span className="font-semibold text-emerald-200">
                {todayOnly
                  ? `Menampilkan Antrean Huruf Hari Ini (${todayQueueLessonIds.length} huruf).`
                  : `Punya ${todayQueueLessonIds.length} huruf di Target Hari Ini.`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setTodayOnly((prev) => !prev);
                  setSelectedLessonId(null);
                }}
                className="rounded-lg border border-emerald-400/50 bg-night-950/80 px-3 py-1 font-bold text-emerald-200 transition hover:bg-emerald-500/20"
              >
                {todayOnly ? "Tampilkan Semua" : "Fokus Hari Ini"}
              </button>
            </div>
          ) : null}
          <div
            role="tablist"
            aria-label="Kategori pembelajaran Dojo"
            className="mt-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3"
          >
            {CATEGORY_TABS.map((tab) => {
              const isActive = activeCategory === tab.key;
              const stat = categoryStats[tab.key];
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setTodayOnly(false);
                    setActiveCategory(tab.key);
                    setSelectedLessonId(null);
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold transition ${
                    isActive && !todayOnly
                      ? "border-gold-400/60 bg-gold-500/15 text-gold-400"
                      : "border-slate-800 bg-night-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="rounded-md bg-night-900/90 px-1.5 py-0.5 text-[11px] font-semibold text-slate-300">
                    {stat.mastered}/{stat.total}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sub-filter Kanji JLPT + Filter Status + Pencarian */}
          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {activeCategory === "kanji" ? (
                KANJI_JLPT_FILTERS.map((level) => {
                  const active = kanjiFilter === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setKanjiFilter(level)}
                      className={`min-h-[34px] rounded-full border px-3 py-1 text-xs font-bold transition ${
                        active
                          ? "border-crimson-500/60 bg-crimson-500/20 text-rose-200"
                          : "border-slate-800 bg-night-950 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                      }`}
                    >
                      {level === "ALL"
                        ? `Semua Level (${kanjiLevelCounts.ALL})`
                        : `${level} (${kanjiLevelCounts[level]})`}
                    </button>
                  );
                })
              ) : (
                <p className="text-xs text-slate-400">
                  Klik kartu untuk melihat trik hafal cepat dan membuka kanvas
                  latihan tulis.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  aria-label="Cari huruf, cara baca, atau arti"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Cari huruf / romaji / arti..."
                  className="w-full rounded-xl border border-slate-700/80 bg-night-950 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-gold-400/70 focus:outline-none sm:w-56"
                />
              </div>

              <select
                aria-label="Filter status penguasaan"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as "all" | LessonStatus)
                }
                className="rounded-xl border border-slate-700/80 bg-night-950 px-3 py-2 text-xs font-medium text-slate-200 focus:border-gold-400/70 focus:outline-none"
              >
                <option value="all">Semua Status</option>
                <option value="new">Baru</option>
                <option value="learning">Sedang Dipelajari</option>
                <option value="mastered">Sudah Hafal</option>
              </select>

              {activeCategory === "kanji" ? (
                <select
                  aria-label="Filter tema Kanji"
                  value={kanjiThemeFilter}
                  onChange={(event) =>
                    setKanjiThemeFilter(
                      event.target.value as "ALL" | KanjiThemeId,
                    )
                  }
                  className="rounded-xl border border-slate-700/80 bg-night-950 px-3 py-2 text-xs font-medium text-slate-200 focus:border-gold-400/70 focus:outline-none"
                >
                  <option value="ALL">
                    Semua Tema ({kanjiThemeCounts.ALL})
                  </option>
                  {KANJI_THEMES.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.label} ({kanjiThemeCounts[theme.id]})
                    </option>
                  ))}
                </select>
              ) : null}

              <button
                type="button"
                aria-pressed={selectionMode}
                onClick={() => {
                  setSelectionMode((prev) => {
                    if (prev) {
                      setSelectedIds(new Set());
                      setBulkConfirmStatus(null);
                    }
                    return !prev;
                  });
                  setSelectedLessonId(null);
                  setBulkFeedback(null);
                }}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  selectionMode
                    ? "border-gold-400 bg-gold-500/20 text-gold-200"
                    : "border-slate-700/80 bg-night-950 text-slate-200 hover:border-gold-400/60 hover:text-gold-300"
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>{selectionMode ? "Selesai Pilih" : "Pilih"}</span>
              </button>
            </div>
          </div>

          {/* Toolbar Pilih Cepat (Mode Pilih) */}
          {selectionMode ? (
            <div className="mt-4 space-y-2.5 rounded-2xl border border-gold-400/40 bg-gold-500/10 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-gold-200">
                  Mode Pilih Aktif · {selectedIds.size} dari{" "}
                  {visibleLessons.length} huruf dipilih
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={visibleLessons.length === 0}
                    onClick={() =>
                      setSelectedIds(new Set(visibleLessons.map((l) => l.id)))
                    }
                    className="rounded-lg border border-gold-400/50 bg-night-950/90 px-2.5 py-1 text-[11px] font-bold text-gold-200 transition hover:bg-gold-500/20 disabled:opacity-40"
                  >
                    Pilih Semua ({visibleLessons.length})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        new Set(
                          visibleLessons
                            .filter((l) => l.status !== "mastered")
                            .map((l) => l.id),
                        ),
                      )
                    }
                    className="rounded-lg border border-amber-500/45 bg-night-950/90 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/20"
                  >
                    Belum Hafal
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        new Set(
                          visibleLessons
                            .filter((l) => l.status === "new")
                            .map((l) => l.id),
                        ),
                      )
                    }
                    className="rounded-lg border border-slate-700 bg-night-950/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-slate-500"
                  >
                    Baru
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        new Set(
                          visibleLessons
                            .filter((l) => l.status === "mastered")
                            .map((l) => l.id),
                        ),
                      )
                    }
                    className="rounded-lg border border-emerald-500/45 bg-night-950/90 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                  >
                    Hafal
                  </button>
                  <button
                    type="button"
                    disabled={selectedIds.size === 0}
                    onClick={() => setSelectedIds(new Set())}
                    className="rounded-lg border border-slate-700 bg-night-950/90 px-2.5 py-1 text-[11px] font-semibold text-slate-400 transition hover:text-slate-100 disabled:opacity-40"
                  >
                    Batal Pilih
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-amber-100/80">
                Klik kartu untuk mencentang/batal centang. Tandai Hafal massal
                langsung memperbarui progres &amp; antrean belajar tanpa
                koin/streak harian.
              </p>
            </div>
          ) : null}

          {bulkFeedback ? (
            <div
              role={bulkFeedback.type === "error" ? "alert" : "status"}
              className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                bulkFeedback.type === "success"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/10 text-rose-200"
              }`}
            >
              {bulkFeedback.message}
            </div>
          ) : null}

          {/* Grid Kartu */}
          {visibleLessons.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-night-950/60 px-4 py-10 text-center text-sm text-slate-400">
              Tidak ada materi yang cocok dengan filter saat ini.
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {renderedLessons.map((lesson) => {
                  const style = CARD_STATUS_STYLES[lesson.status];
                  const isSelected =
                    selectionMode && selectedIds.has(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      aria-pressed={selectionMode ? isSelected : undefined}
                      onClick={() => {
                        if (selectionMode) {
                          toggleCardSelection(lesson.id);
                          return;
                        }
                        setModalFeedback(null);
                        setSelectedLessonId(lesson.id);
                      }}
                      className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${style.card} ${
                        isSelected
                          ? "border-gold-400 ring-2 ring-gold-400/70"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {selectionMode ? (
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                isSelected
                                  ? "border-gold-400 bg-gold-500 text-night-950"
                                  : "border-slate-600 bg-night-950/90"
                              }`}
                            >
                              {isSelected ? (
                                <Check className="h-3 w-3 stroke-[3]" />
                              ) : null}
                            </span>
                          ) : null}
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${style.badge}`}
                          >
                            {style.label}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {lesson.jlptLevel}
                        </span>
                      </div>

                      <div className="my-3 text-center">
                        <p className="font-jp text-4xl font-bold text-slate-50 transition group-hover:scale-105">
                          {lesson.symbol}
                        </p>
                        <p className="mt-1 text-sm font-bold text-gold-400">
                          {lesson.reading}
                        </p>
                      </div>

                      <div className="space-y-1 border-t border-slate-800/70 pt-2">
                        <p className="line-clamp-2 text-[11px] text-slate-300">
                          {lesson.meaning}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                          <PenTool className="h-3 w-3" />
                          <span>{lesson.practiceCount}× latihan</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {remainingCount > 0 ? (
                <div className="mt-5 flex flex-col items-center gap-2">
                  <p className="text-xs text-slate-400">
                    Menampilkan {renderedLessons.length} dari{" "}
                    {visibleLessons.length} huruf
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleLimit((prev) => prev + DOJO_PAGE_SIZE)
                    }
                    className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-gold-400/50 bg-gold-500/10 px-5 py-2 text-xs font-bold text-gold-300 transition hover:bg-gold-500/20"
                  >
                    Muat Lebih Banyak (+
                    {Math.min(DOJO_PAGE_SIZE, remainingCount)})
                  </button>
                </div>
              ) : null}
              {selectionMode ? (
                <div className="sticky bottom-4 z-30 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/50 bg-night-900/95 p-3.5 shadow-2xl shadow-black/70 backdrop-blur-sm">
                  <span className="text-xs font-bold text-gold-200">
                    {selectedIds.size} huruf dipilih
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={selectedIds.size === 0 || isSaving}
                      onClick={() => handleBulkActionClick("new")}
                      className="rounded-xl border border-slate-700 bg-night-950 px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:border-slate-500 disabled:opacity-40"
                    >
                      Belum Dipelajari (Baru)
                    </button>
                    <button
                      type="button"
                      disabled={selectedIds.size === 0 || isSaving}
                      onClick={() => handleBulkActionClick("learning")}
                      className="rounded-xl border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-40"
                    >
                      Sedang Dipelajari
                    </button>
                    <button
                      type="button"
                      disabled={selectedIds.size === 0 || isSaving}
                      onClick={() => handleBulkActionClick("mastered")}
                      className="rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 px-3.5 py-1.5 text-xs font-bold text-night-950 transition hover:from-emerald-400 hover:to-emerald-300 disabled:opacity-40"
                    >
                      {isSaving ? "Menyimpan..." : "Sudah Hafal"}
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}

          <Modal
            open={bulkConfirmStatus !== null}
            onClose={() => {
              if (!isSaving) setBulkConfirmStatus(null);
            }}
            title="Konfirmasi Ubah Status Massal"
            description={
              bulkConfirmStatus
                ? `Tandai ${selectedIds.size} huruf sebagai "${CARD_STATUS_STYLES[bulkConfirmStatus].label}"?`
                : undefined
            }
            dismissible={!isSaving}
            maxWidthClass="max-w-md"
          >
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-300">
                Perubahan massal akan langsung memperbarui persentase progres,
                sisa huruf, dan Antrean Huruf Hari Ini. Menandai Hafal secara
                massal tidak menambah Target Hari Ini, Daily Streak, ataupun
                bonus koin misi harian.
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setBulkConfirmStatus(null)}
                  className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSaving || !bulkConfirmStatus}
                  onClick={() => {
                    if (bulkConfirmStatus) {
                      void applyBulkStatus(bulkConfirmStatus);
                    }
                  }}
                  className="rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 px-4 py-2 text-xs font-bold text-night-950 transition hover:from-emerald-400 hover:to-emerald-300 disabled:opacity-50"
                >
                  {isSaving
                    ? "Menyimpan..."
                    : `Ya, Tandai ${selectedIds.size} Huruf`}
                </button>
              </div>
            </div>
          </Modal>

          <LessonDetailModal
            lesson={selectedLesson}
            isSaving={isSaving}
            feedback={modalFeedback}
            hasPrev={selectedIndex > 0}
            hasNext={
              selectedIndex !== -1 && selectedIndex < visibleLessons.length - 1
            }
            onClose={() => {
              setSelectedLessonId(null);
              setModalFeedback(null);
            }}
            onNavigate={handleNavigate}
            onUpdateStatus={(lessonId, status) =>
              void mutateProgress({ lessonId, status })
            }
            onCompletePractice={(lessonId, strokes) =>
              void mutateProgress({
                lessonId,
                incrementPractice: true,
                strokes,
              })
            }
          />
        </>
      )}

      <MissionToastBanner
        missions={missionToast}
        onDismiss={() => setMissionToast([])}
      />
    </section>
  );
}

function recomputeSummary(items: DojoLessonDTO[]): DojoProgressCounts {
  let newCount = 0;
  let learningCount = 0;
  let masteredCount = 0;
  for (const item of items) {
    if (item.status === "mastered") masteredCount += 1;
    else if (item.status === "learning") learningCount += 1;
    else newCount += 1;
  }
  return {
    total: items.length,
    newCount,
    learningCount,
    masteredCount,
  };
}
