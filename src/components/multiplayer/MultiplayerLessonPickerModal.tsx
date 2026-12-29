"use client";

import { Check, Search, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { KANJI_THEMES } from "@/db/lessons/kanji-themes";
import type { JlptLevel, LessonCategory, LessonStatus } from "@/db/schema";
import {
  filterPickerLessonsByJlpt,
  GOJUON_ROWS,
  isPracticeSubsetCount,
  MP_CUSTOM_MAX_LESSONS,
  MP_CUSTOM_MIN_LESSONS,
  type PickerDataResponse,
  type PickerLessonItem,
} from "@/lib/mp-picker";

interface MultiplayerLessonPickerModalProps {
  open: boolean;
  onClose: () => void;
  jlptLevel: JlptLevel;
  mode: "coop" | "friendly";
  selectedIds: string[];
  onApply: (lessonIds: string[]) => void;
}

const STATUS_BADGE: Record<LessonStatus, string> = {
  mastered: "border-emerald-500/45 bg-emerald-500/15 text-emerald-200",
  learning: "border-amber-500/45 bg-amber-500/15 text-amber-200",
  new: "border-slate-700/80 bg-night-950 text-slate-300",
};

export function MultiplayerLessonPickerModal({
  open,
  onClose,
  jlptLevel,
  mode,
  selectedIds,
  onApply,
}: MultiplayerLessonPickerModalProps) {
  const [data, setData] = useState<PickerDataResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [draftIds, setDraftIds] = useState<string[]>(selectedIds);
  const [categoryTab, setCategoryTab] = useState<"all" | LessonCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDeckId, setSelectedDeckId] = useState("");

  useEffect(() => {
    if (!open) return;
    setDraftIds(selectedIds);
    setCategoryTab(jlptLevel === "N5" ? "all" : "kanji");
    setSearchQuery("");
    setSelectedDeckId("");

    if (data) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    fetch("/api/multiplayer/picker-data", { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as
          | PickerDataResponse
          | { error?: { message?: string } }
          | null;
        if (!res.ok || !json || !("lessons" in json)) {
          throw new Error(
            (json && "error" in json ? json.error?.message : undefined) ??
              "Gagal memuat daftar huruf Dojo.",
          );
        }
        if (active) setData(json);
      })
      .catch((err: unknown) => {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Koneksi terputus saat memuat materi.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, jlptLevel, selectedIds, data]);

  const jlptLessons = useMemo<PickerLessonItem[]>(() => {
    if (!data) return [];
    return filterPickerLessonsByJlpt(data.lessons, jlptLevel);
  }, [data, jlptLevel]);

  const leechSet = useMemo(
    () => new Set(data?.leechLessonIds ?? []),
    [data?.leechLessonIds],
  );

  const visibleLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jlptLessons.filter((item) => {
      if (categoryTab !== "all" && item.category !== categoryTab) return false;
      if (q.length > 0) {
        return (
          item.symbol.toLowerCase().includes(q) ||
          item.reading.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [jlptLessons, categoryTab, searchQuery]);

  const draftSet = useMemo(() => new Set(draftIds), [draftIds]);
  const draftCount = draftIds.length;
  const isTooFew = draftCount > 0 && draftCount < MP_CUSTOM_MIN_LESSONS;
  const isPractice = isPracticeSubsetCount(draftCount);

  function toggleLesson(id: string) {
    setDraftIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MP_CUSTOM_MAX_LESSONS) return prev;
      return [...prev, id];
    });
  }

  function applyPreset(
    kind: "all" | "mastered" | "unmastered" | "learning" | "leech" | "clear",
  ) {
    if (kind === "clear") {
      setDraftIds([]);
      return;
    }
    let matched: PickerLessonItem[];
    if (kind === "all") {
      matched = visibleLessons;
    } else if (kind === "mastered") {
      matched = visibleLessons.filter((l) => l.status === "mastered");
    } else if (kind === "learning") {
      matched = visibleLessons.filter((l) => l.status === "learning");
    } else if (kind === "unmastered") {
      matched = visibleLessons.filter((l) => l.status !== "mastered");
    } else {
      matched = visibleLessons.filter((l) => leechSet.has(l.id));
    }
    setDraftIds(matched.slice(0, MP_CUSTOM_MAX_LESSONS).map((l) => l.id));
  }

  function applyGojuon(chars: readonly string[]) {
    const charSet = new Set(chars);
    const matching = jlptLessons
      .filter((l) => {
        if (!charSet.has(l.symbol)) return false;
        if (categoryTab === "hiragana" || categoryTab === "katakana") {
          return l.category === categoryTab;
        }
        return l.category === "hiragana" || l.category === "katakana";
      })
      .map((l) => l.id);
    if (matching.length === 0) return;
    setDraftIds((prev) =>
      [...new Set([...prev, ...matching])].slice(0, MP_CUSTOM_MAX_LESSONS),
    );
  }

  function applyTheme(themeId: string) {
    const matching = jlptLessons
      .filter((l) => l.category === "kanji" && l.theme === themeId)
      .map((l) => l.id);
    if (matching.length === 0) return;
    setDraftIds((prev) =>
      [...new Set([...prev, ...matching])].slice(0, MP_CUSTOM_MAX_LESSONS),
    );
  }

  function handleImportDeck(deckId: string) {
    setSelectedDeckId(deckId);
    if (!deckId || !data) return;
    const deck = data.decks.find((d) => d.id === deckId);
    if (!deck) return;
    const allowedIds = new Set(jlptLessons.map((l) => l.id));
    const filtered = deck.lessonIds.filter((id) => allowedIds.has(id));
    setDraftIds(filtered.slice(0, MP_CUSTOM_MAX_LESSONS));
  }

  const showGojuonPresets =
    jlptLevel === "N5" &&
    (categoryTab === "all" ||
      categoryTab === "hiragana" ||
      categoryTab === "katakana");
  const showKanjiThemes =
    categoryTab === "kanji" &&
    (jlptLevel === "N5" || jlptLevel === "N4" || jlptLevel === "N3");

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Pilih Huruf Khusus · JLPT ${jlptLevel}`}
      description={
        mode === "coop"
          ? "Soal Co-op Boss Raid 100% hanya keluar dari huruf yang dipilih Host."
          : "Soal Friendly Duel 100% hanya keluar dari huruf yang dipilih Host."
      }
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-3">
        {jlptLevel === "N2" || jlptLevel === "N1" ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-200">
            Saat ini Dojo {jlptLevel} baru memiliki {jlptLessons.length} Kanji
            starter. Gunakan filter kategori standar (Campuran / Kanji /
            Kosakata / Tata Bahasa) untuk variasi soal penuh.
          </div>
        ) : null}

        {errorMsg ? (
          <div className="rounded-xl border border-rose-500/50 bg-rose-950/45 px-3 py-2 text-xs text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        {loading ? (
          <p className="py-10 text-center text-xs text-slate-400">
            Memuat materi Dojo &amp; progres SRS kamu...
          </p>
        ) : (
          <>
            {/* Tab kategori + Pencarian */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {jlptLevel === "N5" ? (
                  (
                    [
                      { key: "all", label: "Semua" },
                      { key: "hiragana", label: "Hiragana" },
                      { key: "katakana", label: "Katakana" },
                      { key: "kanji", label: "Kanji N5" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setCategoryTab(t.key)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                        categoryTab === t.key
                          ? "border-gold-400/70 bg-gold-500/15 text-gold-300"
                          : "border-slate-700 bg-night-950 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))
                ) : (
                  <span className="rounded-lg border border-gold-400/50 bg-gold-500/15 px-2.5 py-1 text-[11px] font-bold text-gold-300">
                    Kanji {jlptLevel} ({jlptLessons.length})
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  aria-label="Cari huruf atau kanji untuk filter multiplayer"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari huruf / arti..."
                  className="rounded-lg border border-slate-700 bg-night-950 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>
            </div>

            {/* Preset Progres Host */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset("all")}
                className="rounded-lg border border-slate-700 bg-night-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-gold-400/60"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={() => applyPreset("mastered")}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
              >
                Sudah Hafal
              </button>
              <button
                type="button"
                onClick={() => applyPreset("unmastered")}
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
              >
                Belum Hafal
              </button>
              <button
                type="button"
                onClick={() => applyPreset("learning")}
                className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/20"
              >
                Sedang Dipelajari
              </button>
              <button
                type="button"
                onClick={() => applyPreset("leech")}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                Leech SRS ({leechSet.size})
              </button>
              <button
                type="button"
                onClick={() => applyPreset("clear")}
                className="rounded-lg border border-slate-700 bg-night-950 px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
              >
                Bersihkan
              </button>
            </div>

            {/* Impor Deck dari /practice */}
            {data && data.decks.length > 0 ? (
              <label
                htmlFor="mp-picker-deck"
                className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-300"
              >
                <span>Impor Deck /practice:</span>
                <select
                  id="mp-picker-deck"
                  value={selectedDeckId}
                  onChange={(e) => handleImportDeck(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-night-950 px-2.5 py-1 text-xs text-slate-100"
                >
                  <option value="">— Pilih deck tersimpan —</option>
                  {data.decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.lessonIds.length} huruf)
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {/* Baris Gojuon (khusus N5 Kana) */}
            {showGojuonPresets ? (
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[10px] font-semibold text-slate-400 uppercase">
                  Baris:
                </span>
                {GOJUON_ROWS.map((row) => (
                  <button
                    key={row.label}
                    type="button"
                    onClick={() => applyGojuon(row.chars)}
                    className="font-jp rounded-md border border-slate-700/80 bg-night-900 px-2 py-0.5 text-[11px] text-slate-200 hover:border-sky-400/60"
                  >
                    {row.label}
                  </button>
                ))}
              </div>
            ) : null}

            {/* 8 Tema Kanji */}
            {showKanjiThemes ? (
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[10px] font-semibold text-slate-400 uppercase">
                  Tema:
                </span>
                {KANJI_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => applyTheme(theme.id)}
                    className="rounded-md border border-slate-700/80 bg-night-900 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-emerald-400/60"
                  >
                    {theme.label}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Grid Pilihan Huruf */}
            <div className="grid max-h-56 grid-cols-5 gap-1.5 overflow-y-auto rounded-2xl border border-slate-800 bg-night-950/70 p-2.5 sm:grid-cols-8">
              {visibleLessons.map((lesson) => {
                const selected = draftSet.has(lesson.id);
                const isLeech = leechSet.has(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    title={`${lesson.symbol} (${lesson.reading}) — ${lesson.meaning}`}
                    onClick={() => toggleLesson(lesson.id)}
                    className={`relative flex flex-col items-center justify-center rounded-xl border px-1.5 py-2 transition ${
                      selected
                        ? "border-gold-400 bg-amber-500/20 text-gold-200 ring-1 ring-gold-400/60"
                        : `${STATUS_BADGE[lesson.status]} hover:border-slate-500`
                    }`}
                  >
                    <span className="font-jp text-lg font-bold leading-none">
                      {lesson.symbol}
                    </span>
                    <span className="mt-1 max-w-full truncate text-[9px] text-slate-400">
                      {lesson.reading}
                    </span>
                    {selected ? (
                      <Check className="absolute top-0.5 right-0.5 h-3 w-3 text-gold-400" />
                    ) : isLeech ? (
                      <span
                        className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-rose-400"
                        title="Leech SRS"
                      />
                    ) : null}
                  </button>
                );
              })}
              {visibleLessons.length === 0 ? (
                <p className="col-span-full py-6 text-center text-xs text-slate-500">
                  Tidak ada huruf yang cocok dengan pencarian.
                </p>
              ) : null}
            </div>
          </>
        )}

        {/* Footer Status Hadiah & Tombol Terapkan */}
        <div className="space-y-2.5 border-t border-slate-800 pt-3">
          <div
            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
              draftCount === 0
                ? "border-slate-700 bg-night-950 text-slate-300"
                : isTooFew
                  ? "border-rose-500/50 bg-rose-950/40 text-rose-200"
                  : isPractice && mode === "coop"
                    ? "border-amber-500/45 bg-amber-950/35 text-amber-200"
                    : "border-emerald-500/45 bg-emerald-950/30 text-emerald-200"
            }`}
          >
            {draftCount === 0 ? (
              <span>
                Mode Standar: Pool penuh sesuai kategori (hadiah 100%).
              </span>
            ) : isTooFew ? (
              <span>
                Dipilih {draftCount} huruf. Pilih minimal{" "}
                {MP_CUSTOM_MIN_LESSONS} huruf atau bersihkan untuk mode standar.
              </span>
            ) : isPractice && mode === "coop" ? (
              <span>
                <Sparkles className="mr-1 inline h-3.5 w-3.5 text-gold-400" />
                Mode Latihan ({draftCount} huruf): 50% EXP &amp; Koin, 0 Honor
                Token, tanpa bonus MVP (Daily First Clear tetap aman!).
              </span>
            ) : (
              <span>
                Filter Aktif ({draftCount} huruf): Pool 100% ketat &amp; hadiah{" "}
                {mode === "coop" ? "100% penuh." : "Friendly Duel standar."}
              </span>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isTooFew}
              onClick={() => {
                onApply(draftIds);
                onClose();
              }}
              className="rounded-xl bg-gradient-to-r from-amber-600 to-gold-500 px-4 py-2 text-xs font-extrabold text-night-950 transition hover:from-amber-500 hover:to-gold-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {draftCount === 0
                ? "Gunakan Pool Standar"
                : `Terapkan (${draftCount} Huruf)`}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
