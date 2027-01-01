"use client";

import {
  BookOpen,
  Check,
  Play,
  RotateCcw,
  Save,
  Search,
  Swords,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PracticeDeckDTO } from "@/app/api/practice/decks/route";
import { MissionToastBanner } from "@/components/goals/MissionToastBanner";
import { Modal } from "@/components/ui/Modal";
import { KANJI_THEMES } from "@/db/lessons/kanji-themes";
import type {
  CharacterGender,
  HeroId,
  LessonCategory,
  LessonJlptLevel,
  StudyMode,
} from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import type { DojoLessonDTO } from "@/lib/dojo-service";
import type { NewlyCompletedMissionDTO } from "@/lib/goal-service";
import type { PracticeQuestionDTO } from "@/lib/question-engine";
import {
  FSRS_RATING_META,
  type FsrsRatingValue,
  STUDY_MODE_OPTIONS,
} from "@/lib/study-modes";
import { PracticeDrillPanel } from "./PracticeDrillPanel";
import { PracticeSparringPanel } from "./PracticeSparringPanel";

const ALL_LEVELS: readonly LessonJlptLevel[] = [
  "BASIC",
  "N5",
  "N4",
  "N3",
  "N2",
  "N1",
];

const ALL_CATEGORIES: ReadonlyArray<{ key: LessonCategory; label: string }> = [
  { key: "hiragana", label: "Hiragana" },
  { key: "katakana", label: "Katakana" },
  { key: "kanji", label: "Kanji" },
];

const GOJUON_ROWS: ReadonlyArray<{ label: string; chars: readonly string[] }> =
  [
    {
      label: "あ行",
      chars: ["あ", "い", "う", "え", "お", "ア", "イ", "ウ", "エ", "オ"],
    },
    {
      label: "か行",
      chars: ["か", "き", "く", "け", "こ", "カ", "キ", "ク", "ケ", "コ"],
    },
    {
      label: "さ行",
      chars: ["さ", "し", "す", "せ", "そ", "サ", "シ", "ス", "セ", "ソ"],
    },
    {
      label: "た行",
      chars: ["た", "ち", "つ", "て", "と", "タ", "チ", "ツ", "テ", "ト"],
    },
    {
      label: "な行",
      chars: ["な", "に", "ぬ", "ね", "の", "ナ", "ニ", "ヌ", "ネ", "ノ"],
    },
    {
      label: "は行",
      chars: ["は", "ひ", "ふ", "へ", "ほ", "ハ", "ヒ", "フ", "ヘ", "ホ"],
    },
    {
      label: "ま行",
      chars: ["ま", "み", "む", "め", "も", "マ", "ミ", "ム", "メ", "モ"],
    },
    { label: "や行", chars: ["や", "ゆ", "よ", "ヤ", "ユ", "ヨ"] },
    {
      label: "ら行",
      chars: ["ら", "り", "る", "れ", "ろ", "ラ", "リ", "ル", "レ", "ロ"],
    },
    { label: "わ行", chars: ["わ", "を", "ん", "ワ", "ヲ", "ン"] },
  ];

interface PracticeClientProps {
  characterName: string;
  characterHeroId?: HeroId;
  characterGender: CharacterGender;
  preferredStudyMode: StudyMode;
  lessons: DojoLessonDTO[];
  initialDecks: PracticeDeckDTO[];
  initialLevel: LessonJlptLevel | null;
  leechLessonIds: string[];
  dueCardCount: number;
  todayQueueLessonIds?: string[];
  initialFocusToday?: boolean;
}

type SubMode = "drill" | "sparring";
type FocusMode = "smart" | "unmastered" | "leech" | "all";

export function PracticeClient({
  characterName,
  characterHeroId,
  characterGender,
  preferredStudyMode,
  lessons,
  initialDecks,
  initialLevel,
  leechLessonIds,
  dueCardCount,
  todayQueueLessonIds = [],
  initialFocusToday = false,
}: PracticeClientProps) {
  const isSubmittingRef = useRef(false);

  const [subMode, setSubMode] = useState<SubMode>("drill");
  const [missionToast, setMissionToast] = useState<NewlyCompletedMissionDTO[]>(
    [],
  );
  const [selectedLevels, setSelectedLevels] = useState<LessonJlptLevel[]>(
    () => {
      if (initialFocusToday && todayQueueLessonIds.length > 0) {
        const todaySet = new Set(todayQueueLessonIds);
        const levels = [
          ...new Set(
            lessons.filter((l) => todaySet.has(l.id)).map((l) => l.jlptLevel),
          ),
        ];
        if (levels.length > 0) return levels;
      }
      return initialLevel
        ? initialLevel === "N5"
          ? ["BASIC", "N5"]
          : [initialLevel]
        : ["BASIC", "N5"];
    },
  );
  const [selectedCategories, setSelectedCategories] = useState<
    LessonCategory[]
  >(() => {
    if (initialFocusToday && todayQueueLessonIds.length > 0) {
      const todaySet = new Set(todayQueueLessonIds);
      const cats = [
        ...new Set(
          lessons.filter((l) => todaySet.has(l.id)).map((l) => l.category),
        ),
      ];
      if (cats.length > 0) return cats;
    }
    return initialLevel && initialLevel !== "BASIC" && initialLevel !== "N5"
      ? ["kanji"]
      : ["hiragana", "katakana", "kanji"];
  });
  const [studyMode, setStudyMode] = useState<StudyMode>(
    preferredStudyMode === "mixed" ? "jp_to_romaji" : preferredStudyMode,
  );
  const [focus, setFocus] = useState<FocusMode>("smart");
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [syncToSrs, setSyncToSrs] = useState<boolean>(true);
  const [selectedLessonIds, setSelectedLessonIds] = useState<string[]>(
    initialFocusToday && todayQueueLessonIds.length > 0
      ? todayQueueLessonIds
      : [],
  );
  const [pickerSearch, setPickerSearch] = useState("");

  const [decks, setDecks] = useState<PracticeDeckDTO[]>(initialDecks);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [deckName, setDeckName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<PracticeDeckDTO | null>(
    null,
  );
  const [deckBusy, setDeckBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const [sessionItems, setSessionItems] = useState<PracticeQuestionDTO[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [savingRate, setSavingRate] = useState(false);
  const [summary, setSummary] = useState<{
    total: number;
    correct: number;
    wrong: number;
    totalDamage: number;
    maxCombo: number;
    ratings: Record<FsrsRatingValue, number>;
  } | null>(null);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [totalDamage, setTotalDamage] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [ratingsCount, setRatingsCount] = useState<
    Record<FsrsRatingValue, number>
  >({ 1: 0, 2: 0, 3: 0, 4: 0 });

  useEffect(() => {
    audioEngine.stopAmbience();
    audioEngine.playBgm("dojo");
  }, []);

  const leechSet = useMemo(() => new Set(leechLessonIds), [leechLessonIds]);

  const poolLessons = useMemo(() => {
    const levelSet = new Set(selectedLevels);
    const catSet = new Set(selectedCategories);
    const q = pickerSearch.trim().toLowerCase();
    return lessons.filter((lesson) => {
      if (!levelSet.has(lesson.jlptLevel)) return false;
      if (!catSet.has(lesson.category)) return false;
      if (q.length > 0) {
        return (
          lesson.symbol.toLowerCase().includes(q) ||
          lesson.reading.toLowerCase().includes(q) ||
          lesson.meaning.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [lessons, selectedLevels, selectedCategories, pickerSearch]);

  const selectedSet = useMemo(
    () => new Set(selectedLessonIds),
    [selectedLessonIds],
  );

  function toggleLevel(level: LessonJlptLevel) {
    setSelectedLevels((prev) => {
      if (prev.includes(level)) {
        return prev.length > 1 ? prev.filter((l) => l !== level) : prev;
      }
      return [...prev, level];
    });
  }

  function toggleCategory(cat: LessonCategory) {
    setSelectedCategories((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((c) => c !== cat) : prev;
      }
      return [...prev, cat];
    });
  }

  function toggleLesson(id: string) {
    setSelectedLessonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function applyPreset(kind: "all" | "clear" | "unmastered" | "leech") {
    if (kind === "clear") {
      setSelectedLessonIds([]);
      return;
    }
    if (kind === "all") {
      setSelectedLessonIds(poolLessons.slice(0, 400).map((l) => l.id));
      return;
    }
    if (kind === "unmastered") {
      setSelectedLessonIds(
        poolLessons
          .filter((l) => l.status !== "mastered")
          .slice(0, 400)
          .map((l) => l.id),
      );
      return;
    }
    setSelectedLessonIds(
      poolLessons
        .filter((l) => leechSet.has(l.id))
        .slice(0, 400)
        .map((l) => l.id),
    );
  }

  function applyTodayQueuePreset() {
    if (todayQueueLessonIds.length === 0) return;
    const todaySet = new Set(todayQueueLessonIds);
    const matching = lessons.filter((l) => todaySet.has(l.id));
    if (matching.length === 0) return;
    setSelectedLevels([...new Set(matching.map((l) => l.jlptLevel))]);
    setSelectedCategories([...new Set(matching.map((l) => l.category))]);
    setSelectedLessonIds(todayQueueLessonIds);
  }

  function applyGojuonPreset(chars: readonly string[]) {
    const charSet = new Set(chars);
    const matchingIds = poolLessons
      .filter((l) => charSet.has(l.symbol))
      .map((l) => l.id);
    if (matchingIds.length === 0) return;
    setSelectedLessonIds((prev) => [...new Set([...prev, ...matchingIds])]);
  }

  function applyThemePreset(themeId: string) {
    const matchingIds = poolLessons
      .filter((l) => l.category === "kanji" && l.theme === themeId)
      .map((l) => l.id);
    if (matchingIds.length === 0) return;
    setSelectedLessonIds((prev) => [...new Set([...prev, ...matchingIds])]);
  }

  function loadDeck(deck: PracticeDeckDTO) {
    setSelectedLevels(
      deck.jlptLevels.length > 0 ? deck.jlptLevels : ["BASIC", "N5"],
    );
    setSelectedCategories(
      deck.categories.length > 0 ? deck.categories : ["hiragana", "katakana"],
    );
    setSelectedLessonIds(deck.lessonIds);
    setStudyMode(deck.studyMode);
    setErrorMessage(null);
  }

  async function handleStartSession() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setStarting(true);
    setErrorMessage(null);
    setSummary(null);

    try {
      const res = await fetch("/api/practice/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jlptLevels: selectedLevels,
          categories: selectedCategories,
          lessonIds:
            selectedLessonIds.length > 0
              ? selectedLessonIds.slice(0, 400)
              : undefined,
          studyMode,
          focus,
          count: questionCount,
        }),
      });
      const json = (await res.json()) as {
        items?: PracticeQuestionDTO[];
        error?: { message?: string };
      };
      if (!res.ok || !json.items || json.items.length === 0) {
        setErrorMessage(
          json.error?.message ?? "Gagal menyiapkan sesi latihan.",
        );
        return;
      }

      setSessionItems(json.items);
      setCurrentIdx(0);
      setCombo(0);
      setMaxCombo(0);
      setTotalDamage(0);
      setCorrectCount(0);
      setWrongCount(0);
      setRatingsCount({ 1: 0, 2: 0, 3: 0, 4: 0 });
    } catch {
      setErrorMessage("Koneksi terputus saat memulai latihan.");
    } finally {
      isSubmittingRef.current = false;
      setStarting(false);
    }
  }

  async function handleRateItem(payload: {
    item: PracticeQuestionDTO;
    isCorrect: boolean;
    rating: FsrsRatingValue;
    damage?: number;
  }) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSavingRate(true);

    try {
      const rateRes = await fetch("/api/practice/rate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardKey: payload.item.cardKey,
          lessonId: payload.item.lessonId,
          jlptLevel: payload.item.jlptLevel,
          direction: payload.item.direction,
          isCorrect: payload.isCorrect,
          rating: payload.rating,
          syncToSrs,
        }),
      });
      const rateJson = (await rateRes.json().catch(() => null)) as {
        newlyCompletedMissions?: NewlyCompletedMissionDTO[];
      } | null;
      if (
        rateJson?.newlyCompletedMissions &&
        rateJson.newlyCompletedMissions.length > 0
      ) {
        audioEngine.playSfx("mission_complete");
        setMissionToast(rateJson.newlyCompletedMissions);
      }

      const nextCorrect = correctCount + (payload.isCorrect ? 1 : 0);
      const nextWrong = wrongCount + (payload.isCorrect ? 0 : 1);
      const nextCombo = payload.isCorrect ? combo + 1 : 0;
      const nextMaxCombo = Math.max(maxCombo, nextCombo);
      const nextDmg = totalDamage + (payload.damage ?? 0);
      const nextRatings = {
        ...ratingsCount,
        [payload.rating]: ratingsCount[payload.rating] + 1,
      };

      setCorrectCount(nextCorrect);
      setWrongCount(nextWrong);
      setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);
      setTotalDamage(nextDmg);
      setRatingsCount(nextRatings);

      if (currentIdx + 1 >= sessionItems.length) {
        audioEngine.playSfx("victory");
        setSummary({
          total: sessionItems.length,
          correct: nextCorrect,
          wrong: nextWrong,
          totalDamage: nextDmg,
          maxCombo: nextMaxCombo,
          ratings: nextRatings,
        });
        setSessionItems([]);
      } else {
        setCurrentIdx((prev) => prev + 1);
      }
    } finally {
      isSubmittingRef.current = false;
      setSavingRate(false);
    }
  }

  async function handleSaveDeck() {
    if (isSubmittingRef.current || deckName.trim().length < 2) return;
    isSubmittingRef.current = true;
    setDeckBusy(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/practice/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: deckName.trim(),
          jlptLevels: selectedLevels,
          categories: selectedCategories,
          lessonIds: selectedLessonIds.slice(0, 400),
          studyMode,
        }),
      });
      const json = (await res.json()) as {
        deck?: PracticeDeckDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.deck) {
        setErrorMessage(json.error?.message ?? "Gagal menyimpan deck.");
        return;
      }
      setDecks((prev) => [json.deck as PracticeDeckDTO, ...prev].slice(0, 10));
      setDeckName("");
      setSaveModalOpen(false);
    } finally {
      isSubmittingRef.current = false;
      setDeckBusy(false);
    }
  }

  async function handleDeleteDeck() {
    if (isSubmittingRef.current || !deleteTarget) return;
    isSubmittingRef.current = true;
    setDeckBusy(true);
    try {
      const res = await fetch("/api/practice/decks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deckId: deleteTarget.id }),
      });
      if (res.ok) {
        setDecks((prev) => prev.filter((d) => d.id !== deleteTarget.id));
        setDeleteTarget(null);
      }
    } finally {
      isSubmittingRef.current = false;
      setDeckBusy(false);
    }
  }

  const activeItem = sessionItems[currentIdx];

  return (
    <section className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-night-900/95 p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-sky-500/35 bg-sky-500/15">
            <Swords className="h-6 w-6 text-sky-300" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-50">Practice Arena</h1>
            <p className="text-sm text-slate-400">
              Custom deck, 4 level AnkiDroid (FSRS) &amp; Sparring Dojo untuk{" "}
              {characterName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-semibold text-amber-300">
            {dueCardCount} kartu siap diulang
          </span>
          <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-3 py-1 font-semibold text-rose-300">
            {leechLessonIds.length} materi Leech
          </span>
        </div>
      </div>

      {/* Sesi Aktif: Drill atau Sparring */}
      {activeItem ? (
        subMode === "drill" ? (
          <PracticeDrillPanel
            item={activeItem}
            index={currentIdx}
            total={sessionItems.length}
            saving={savingRate}
            syncToSrs={syncToSrs}
            onRate={handleRateItem}
            onExit={() => setSessionItems([])}
          />
        ) : (
          <PracticeSparringPanel
            item={activeItem}
            index={currentIdx}
            total={sessionItems.length}
            combo={combo}
            totalDamage={totalDamage}
            characterHeroId={characterHeroId}
            characterGender={characterGender}
            characterName={characterName}
            saving={savingRate}
            onRate={handleRateItem}
            onExit={() => setSessionItems([])}
          />
        )
      ) : summary ? (
        <div className="space-y-5 rounded-3xl border border-emerald-500/40 bg-night-900/95 p-6 text-center sm:p-8">
          <h2 className="text-2xl font-extrabold text-emerald-300">
            Sesi Latihan Selesai!
          </h2>
          <p className="text-sm text-slate-300">
            Benar{" "}
            <strong className="text-emerald-300">{summary.correct}</strong> /{" "}
            {summary.total} (Salah:{" "}
            <strong className="text-rose-300">{summary.wrong}</strong>)
            {subMode === "sparring"
              ? ` · Total DMG ${summary.totalDamage} · Kombo Maks ${summary.maxCombo}×`
              : ""}
          </p>
          <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            {([1, 2, 3, 4] as const).map((r) => (
              <div
                key={r}
                className={`rounded-xl border px-3 py-2.5 ${FSRS_RATING_META[r].badgeClass}`}
              >
                <p className="text-[11px] font-bold">
                  {FSRS_RATING_META[r].shortLabel}
                </p>
                <p className="mt-0.5 text-xl font-black">
                  {summary.ratings[r]}
                </p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleStartSession()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2.5 text-sm font-bold text-white"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Latihan Lagi</span>
            </button>
            <button
              type="button"
              onClick={() => setSummary(null)}
              className="min-h-[44px] rounded-xl border border-slate-700 bg-night-950 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:border-slate-500"
            >
              Ubah Pengaturan Deck
            </button>
          </div>
        </div>
      ) : (
        /* Panel Pengaturan Practice */
        <div className="space-y-6 rounded-3xl border border-slate-800 bg-night-900/95 p-6">
          {/* Sub-mode switcher */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setSubMode("drill")}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                subMode === "drill"
                  ? "border-sky-400/70 bg-sky-500/15 text-sky-100"
                  : "border-slate-800 bg-night-950/70 text-slate-300 hover:border-slate-600"
              }`}
            >
              <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
              <div>
                <p className="text-sm font-bold">
                  Drill Flashcard (4 Level Anki)
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Tanpa tekanan timer. Pilih 1 dari 4 tombol FSRS dengan
                  estimasi interval nyata.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubMode("sparring")}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition ${
                subMode === "sparring"
                  ? "border-amber-400/70 bg-amber-500/15 text-amber-100"
                  : "border-slate-800 bg-night-950/70 text-slate-300 hover:border-slate-600"
              }`}
            >
              <Swords className="mt-0.5 h-5 w-5 shrink-0 text-gold-400" />
              <div>
                <p className="text-sm font-bold">
                  Sparring vs Boneka Kayu (木人)
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Simulasi combat berbatas waktu, kombo &amp; audio tanpa risiko
                  Game Over atau farming koin.
                </p>
              </div>
            </button>
          </div>

          {/* Saved Custom Decks */}
          <div className="space-y-2 rounded-2xl border border-slate-800 bg-night-950/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-200 uppercase">
                Custom Deck Tersimpan ({decks.length}/10)
              </p>
              <button
                type="button"
                disabled={decks.length >= 10}
                onClick={() => {
                  setErrorMessage(null);
                  setSaveModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gold-400/45 bg-gold-500/10 px-3 py-1.5 text-xs font-semibold text-gold-300 hover:bg-gold-500/20 disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Simpan Deck Ini</span>
              </button>
            </div>
            {decks.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada custom deck. Pilih filter/huruf favoritmu lalu simpan
                agar bisa dipakai lagi kapan saja.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {decks.map((deck) => (
                  <div
                    key={deck.id}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-night-900 px-2.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => loadDeck(deck)}
                      className="font-semibold text-slate-100 hover:text-gold-400"
                    >
                      {deck.name} ({deck.lessonIds.length || "Semua"})
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus deck ${deck.name}`}
                      onClick={() => setDeleteTarget(deck)}
                      className="ml-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Filter Level, Kategori, Mode, Focus, Jumlah */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-300">
                  Tingkat Materi (Multi-Pilih)
                </p>
                <div className="flex flex-wrap gap-2">
                  {ALL_LEVELS.map((lvl) => {
                    const active = selectedLevels.includes(lvl);
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => toggleLevel(lvl)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? "border-crimson-400 bg-crimson-600/30 text-white"
                            : "border-slate-700 bg-night-950 text-slate-400 hover:border-slate-500"
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-300">
                  Kategori Huruf
                </p>
                <div className="flex flex-wrap gap-2">
                  {ALL_CATEGORIES.map((cat) => {
                    const active = selectedCategories.includes(cat.key);
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => toggleCategory(cat.key)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200"
                            : "border-slate-700 bg-night-950 text-slate-400 hover:border-slate-500"
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="text-xs font-semibold text-slate-300">
                Mode Arah Soal
                <select
                  aria-label="Mode pengerjaan latihan"
                  value={studyMode}
                  onChange={(e) => setStudyMode(e.target.value as StudyMode)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-xs text-slate-100"
                >
                  {STUDY_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.shortLabel}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-300">
                Prioritas Kartu
                <select
                  aria-label="Fokus materi latihan"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value as FocusMode)}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-xs text-slate-100"
                >
                  <option value="smart">Smart FSRS</option>
                  <option value="unmastered">Belum Hafal</option>
                  <option value="leech">Sering Salah (Leech)</option>
                  <option value="all">Acak Semua</option>
                </select>
              </label>

              <label className="text-xs font-semibold text-slate-300">
                Jumlah Soal
                <select
                  aria-label="Jumlah soal latihan"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-xs text-slate-100"
                >
                  {[5, 10, 15, 20, 30].map((n) => (
                    <option key={n} value={n}>
                      {n} soal
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 sm:col-span-3">
                <input
                  type="checkbox"
                  checked={syncToSrs}
                  onChange={(e) => setSyncToSrs(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 accent-emerald-500"
                />
                <span>
                  Sinkronkan hasil ke SRS Adventure (jadwal review ikut
                  terbarui)
                </span>
              </label>
            </div>
          </div>

          {/* Custom Character / Kanji Picker */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-night-950/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-200">
                Pilih Huruf / Kanji Spesifik (Opsional):{" "}
                <span className="text-gold-400">
                  {selectedLessonIds.length === 0
                    ? `Semua (${poolLessons.length} tersedia)`
                    : `${selectedLessonIds.length} dipilih`}
                </span>
              </p>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  aria-label="Cari huruf atau kanji untuk deck latihan"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Cari huruf / bacaan..."
                  className="rounded-lg border border-slate-700 bg-night-900 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {todayQueueLessonIds.length > 0 ? (
                <button
                  type="button"
                  onClick={applyTodayQueuePreset}
                  className="rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  Antrean Hari Ini ({todayQueueLessonIds.length})
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => applyPreset("all")}
                className="rounded-lg border border-slate-700 bg-night-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-gold-400/60"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={() => applyPreset("unmastered")}
                className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
              >
                Belum Hafal
              </button>
              <button
                type="button"
                onClick={() => applyPreset("leech")}
                className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
              >
                Sering Salah (Leech)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("clear")}
                className="rounded-lg border border-slate-700 bg-night-900 px-2.5 py-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
              >
                Reset Pilihan
              </button>
            </div>

            {selectedCategories.includes("hiragana") ||
            selectedCategories.includes("katakana") ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">
                  Baris Gojūon:
                </span>
                {GOJUON_ROWS.map((row) => (
                  <button
                    key={row.label}
                    type="button"
                    onClick={() => applyGojuonPreset(row.chars)}
                    className="font-jp rounded-md border border-slate-800 bg-night-900 px-2 py-0.5 text-[11px] text-slate-300 hover:border-sky-400/60 hover:text-sky-200"
                  >
                    {row.label}
                  </button>
                ))}
              </div>
            ) : null}

            {selectedCategories.includes("kanji") ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">
                  Tema Kanji:
                </span>
                {KANJI_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => applyThemePreset(theme.id)}
                    className="rounded-md border border-slate-800 bg-night-900 px-2 py-0.5 text-[11px] text-slate-300 hover:border-emerald-400/60 hover:text-emerald-200"
                  >
                    {theme.label}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="grid max-h-56 grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-10 md:grid-cols-12">
              {poolLessons.slice(0, 240).map((lesson) => {
                const picked = selectedSet.has(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    title={`${lesson.symbol} (${lesson.reading}) — ${lesson.meaning}`}
                    onClick={() => toggleLesson(lesson.id)}
                    className={`relative flex h-11 items-center justify-center rounded-lg border font-jp text-lg font-bold transition ${
                      picked
                        ? "border-gold-400 bg-gold-500/20 text-amber-100"
                        : leechSet.has(lesson.id)
                          ? "border-rose-500/40 bg-rose-500/10 text-rose-200 hover:border-gold-400/50"
                          : "border-slate-800 bg-night-900 text-slate-200 hover:border-slate-600"
                    }`}
                  >
                    {lesson.symbol}
                    {picked ? (
                      <Check className="absolute top-0.5 right-0.5 h-2.5 w-2.5 text-gold-400" />
                    ) : null}
                  </button>
                );
              })}
            </div>
            {poolLessons.length > 240 ? (
              <p className="text-[11px] text-slate-500">
                Menampilkan 240 dari {poolLessons.length} huruf. Gunakan
                pencarian atau preset tema untuk memilih sisanya.
              </p>
            ) : null}
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
            >
              {errorMessage}
            </div>
          ) : null}

          <button
            type="button"
            disabled={starting}
            onClick={() => void handleStartSession()}
            className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500 disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>
              {starting
                ? "Menyiapkan Sesi..."
                : subMode === "drill"
                  ? "Mulai Drill Flashcard (4 Level Anki)"
                  : "Mulai Sparring vs Boneka Kayu"}
            </span>
          </button>
        </div>
      )}

      <Modal
        open={saveModalOpen}
        onClose={() => {
          if (!deckBusy) setSaveModalOpen(false);
        }}
        title="Simpan Custom Deck"
        description="Simpan kombinasi level, kategori, mode arah, dan huruf pilihanmu agar bisa langsung dipakai lagi."
        dismissible={!deckBusy}
      >
        <div className="space-y-4">
          <label className="block text-xs font-semibold text-slate-300">
            Nama Deck
            <input
              type="text"
              aria-label="Nama custom deck latihan"
              value={deckName}
              onChange={(e) => setDeckName(e.target.value)}
              placeholder="Misal: Kanji Alam N4 Sulit"
              maxLength={40}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-night-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-gold-400/70 focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={deckBusy}
              onClick={() => setSaveModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-night-850 px-4 py-2 text-xs font-semibold text-slate-200"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={deckBusy || deckName.trim().length < 2}
              onClick={() => void handleSaveDeck()}
              className="rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {deckBusy ? "Menyimpan..." : "Simpan Deck"}
            </button>
          </div>
        </div>
      </Modal>

      <MissionToastBanner
        missions={missionToast}
        onDismiss={() => setMissionToast([])}
      />

      <Modal
        open={deleteTarget !== null}
        onClose={() => {
          if (!deckBusy) setDeleteTarget(null);
        }}
        title={`Hapus Deck "${deleteTarget?.name ?? ""}"?`}
        description="Daftar custom deck ini akan dihapus dari akun Anda."
        dismissible={!deckBusy}
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={deckBusy}
            onClick={() => setDeleteTarget(null)}
            className="rounded-xl border border-slate-700 bg-night-850 px-4 py-2 text-xs font-semibold text-slate-200"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deckBusy}
            onClick={() => void handleDeleteDeck()}
            className="rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {deckBusy ? "Menghapus..." : "Ya, Hapus"}
          </button>
        </div>
      </Modal>
    </section>
  );
}
