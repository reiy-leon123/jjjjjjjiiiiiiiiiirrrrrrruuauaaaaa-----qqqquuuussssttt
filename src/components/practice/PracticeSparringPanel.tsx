"use client";

import {
  Clock,
  Eraser,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  Shield,
  Undo2,
  Volume2,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CharacterAvatar } from "@/components/ui/CharacterAvatar";
import { Modal } from "@/components/ui/Modal";
import type { CharacterGender, HeroId } from "@/db/schema";
import { getHeroProfile } from "@/lib/assets";
import { audioEngine, type SpeechFeedback } from "@/lib/audio";
import {
  type BrushStroke,
  drawBrushIncrementalSegment,
  drawBrushStroke,
  toBrushCanvasPoint,
  toNormalizedUserStrokes,
} from "@/lib/brush-canvas";
import { applySpiritGaugeGain, calculateSpiritGaugeGain } from "@/lib/combat";
import { gradeFromAdventureAnswer } from "@/lib/fsrs";
import type { PracticeQuestionDTO } from "@/lib/question-engine";
import {
  isContinueShortcut,
  OPTION_SHORTCUT_KEYS,
  resolveOptionShortcutIndex,
} from "@/lib/quiz-shortcuts";
import { isSvgStrokePath, type LessonStrokeData } from "@/lib/srs";
import {
  evaluateHandwritingStrokes,
  type StrokeEvaluationResult,
} from "@/lib/stroke-evaluator";
import {
  FSRS_RATING_META,
  type FsrsRatingValue,
  STUDY_MODE_SHORT_LABELS,
} from "@/lib/study-modes";

interface PracticeSparringPanelProps {
  item: PracticeQuestionDTO;
  index: number;
  total: number;
  combo: number;
  totalDamage: number;
  characterHeroId?: HeroId;
  characterGender: CharacterGender;
  characterName: string;
  saving: boolean;
  onRate: (payload: {
    item: PracticeQuestionDTO;
    isCorrect: boolean;
    rating: FsrsRatingValue;
    damage: number;
  }) => Promise<void>;
  onExit: () => void;
}

interface SparringTimerHeaderProps {
  index: number;
  total: number;
  directionLabel: string;
  totalMs: number;
  startedAtRef: React.RefObject<number>;
  active: boolean;
  onTimeout: () => void;
  onExit: () => void;
}

function SparringTimerHeader({
  index,
  total,
  directionLabel,
  totalMs,
  startedAtRef,
  active,
  onTimeout,
  onExit,
}: SparringTimerHeaderProps) {
  const warningPlayedRef = useRef(false);
  const hiddenAtRef = useRef<number | null>(null);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const [remainingMs, setRemainingMs] = useState(totalMs);

  useEffect(() => {
    if (!active) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (hiddenAtRef.current === null) {
          hiddenAtRef.current = Date.now();
          audioEngine.stopSfx("time_warning");
        }
      } else if (hiddenAtRef.current !== null) {
        // Jeda waktu latihan solo selama keluar tab agar pemain tidak kehilangan waktu
        startedAtRef.current += Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const elapsed = Math.max(0, Date.now() - startedAtRef.current);
      const left = Math.max(0, totalMs - elapsed);
      setRemainingMs(left);
      if (left > 0 && left <= 4000 && !warningPlayedRef.current) {
        warningPlayedRef.current = true;
        audioEngine.playSfx("time_warning");
      }
      if (left <= 0) {
        window.clearInterval(timer);
        onTimeoutRef.current();
      }
    }, 100);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [active, totalMs, startedAtRef]);

  const timeRatio = Math.max(0, Math.min(1, remainingMs / totalMs));
  const isCritZone = timeRatio >= 0.7;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-slate-700 bg-night-950 px-3 py-0.5 text-[11px] font-bold text-slate-200">
            {index + 1} / {total}
          </span>
          <span className="rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5 text-[11px] font-semibold text-gold-400">
            {directionLabel}
          </span>
          {active && isCritZone ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-400">
              <Zap className="h-3 w-3" />
              Zona Critical
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1 font-mono text-sm font-bold ${
              timeRatio > 0.35 ? "text-slate-100" : "text-rose-400"
            }`}
          >
            <Clock className="h-4 w-4" />
            {(remainingMs / 1000).toFixed(1)}d
          </span>
          <button
            type="button"
            onClick={onExit}
            className="rounded-lg border border-slate-700 bg-night-950 px-3 py-1 text-xs font-semibold text-slate-300 hover:border-slate-500"
          >
            Keluar
          </button>
        </div>
      </div>

      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-night-950">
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

export function PracticeSparringPanel({
  item,
  index,
  total,
  combo,
  totalDamage,
  characterHeroId,
  characterGender,
  characterName,
  saving,
  onRate,
  onExit,
}: PracticeSparringPanelProps) {
  const timeLimitSec =
    item.category === "kanji" &&
    (item.jlptLevel === "N2" || item.jlptLevel === "N1")
      ? 12
      : 10;
  const totalMs = timeLimitSec * 1000;

  const startedAtRef = useRef(Date.now());
  const resolvedRef = useRef(false);
  const skillCanvasRef = useRef<HTMLCanvasElement>(null);
  const skillDrawingRef = useRef(false);
  const skillActiveStrokeRef = useRef<BrushStroke | null>(null);
  const heroMeta = getHeroProfile(characterHeroId, characterGender);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [result, setResult] = useState<{
    isCorrect: boolean;
    isTimeout: boolean;
    isCrit: boolean;
    damage: number;
    rating: FsrsRatingValue;
  } | null>(null);
  const [hitSeq, setHitSeq] = useState(0);
  const [spiritGauge, setSpiritGauge] = useState(0);
  const [skillOpen, setSkillOpen] = useState(false);
  const [skillStrokes, setSkillStrokes] = useState<BrushStroke[]>([]);
  const [skillGuidePaths, setSkillGuidePaths] = useState<string[]>([]);
  const [skillShowGuide, setSkillShowGuide] = useState(false);
  const [skillLoadingStroke, setSkillLoadingStroke] = useState(false);
  const [skillMode, setSkillMode] = useState<"writing" | "mcq">("writing");
  const [skillMcqResult, setSkillMcqResult] = useState<{
    isCorrect: boolean;
    label: string;
  } | null>(null);
  const [skillEval, setSkillEval] = useState<StrokeEvaluationResult | null>(
    null,
  );
  const [speechFeedback, setSpeechFeedback] = useState<SpeechFeedback>({
    state: "idle",
  });

  useEffect(() => {
    return audioEngine.subscribeSpeechFeedback(setSpeechFeedback);
  }, []);

  const drawSkillCanvas = useCallback(() => {
    const canvas = skillCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = 220;
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    if (
      canvas.width !== Math.round(size * dpr) ||
      canvas.height !== Math.round(size * dpr)
    ) {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    for (const s of skillStrokes) {
      drawBrushStroke(ctx, s);
    }
    if (skillActiveStrokeRef.current) {
      drawBrushStroke(ctx, skillActiveStrokeRef.current);
    }
  }, [skillStrokes]);

  useEffect(() => {
    if (skillOpen) {
      drawSkillCanvas();
    }
  }, [skillOpen, drawSkillCanvas]);

  async function openSkillPractice() {
    setSkillOpen(true);
    setSkillMode("writing");
    setSkillMcqResult(null);
    setSkillStrokes([]);
    setSkillEval(null);
    setSkillShowGuide(false);
    setSkillGuidePaths([]);
    setSkillLoadingStroke(true);
    try {
      const res = await fetch(
        `/api/dojo/lessons/${encodeURIComponent(item.lessonId)}/stroke`,
      );
      if (res.ok) {
        const data = (await res.json()) as { strokePaths?: LessonStrokeData };
        setSkillGuidePaths((data.strokePaths ?? []).filter(isSvgStrokePath));
      }
    } finally {
      setSkillLoadingStroke(false);
    }
  }

  function handleSkillPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    skillDrawingRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = toBrushCanvasPoint(
      e.clientX,
      e.clientY,
      rect,
      220,
      null,
      performance.now(),
    );
    const stroke: BrushStroke = [pt];
    skillActiveStrokeRef.current = stroke;
    const ctx = skillCanvasRef.current?.getContext("2d");
    if (ctx) {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      drawBrushIncrementalSegment(ctx, stroke, 0, dpr);
    }
  }

  function handleSkillPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!skillDrawingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cur = skillActiveStrokeRef.current ?? [];
    const prev = cur[cur.length - 1] ?? null;
    const pt = toBrushCanvasPoint(
      e.clientX,
      e.clientY,
      rect,
      220,
      prev,
      performance.now(),
    );
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.8) return;
    const len = cur.length;
    cur.push(pt);
    skillActiveStrokeRef.current = cur;
    const ctx = skillCanvasRef.current?.getContext("2d");
    if (ctx) {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      drawBrushIncrementalSegment(ctx, cur, len, dpr);
    }
  }

  function finalizeSkillStroke() {
    if (!skillDrawingRef.current) return;
    skillDrawingRef.current = false;
    const cur = skillActiveStrokeRef.current;
    skillActiveStrokeRef.current = null;
    if (cur && cur.length > 0) {
      setSkillStrokes((prev) => [...prev, [...cur]]);
    }
  }

  function evaluateSkillPractice() {
    if (skillStrokes.length === 0 || skillGuidePaths.length === 0) return;
    const norm = toNormalizedUserStrokes(skillStrokes, 220, 220);
    const evalRes = evaluateHandwritingStrokes(norm, skillGuidePaths);
    setSkillEval(evalRes);
    setSpiritGauge(0);
    audioEngine.playSfx(evalRes.grade === "miss" ? "wrong" : "crit");
    setHitSeq((prev) => prev + 1);
  }

  useEffect(() => {
    startedAtRef.current = Date.now();
    resolvedRef.current = false;
    setSelectedKey(null);
    setResult(null);
    if (item.hideSymbolUntilAnswered) {
      audioEngine.speakJapanese(item.speechText, item.audioUrl, { rate: 1 });
    }
    return () => {
      audioEngine.stopSfx("time_warning");
    };
  }, [item]);

  const finishTurn = useCallback(
    (key: string | null, isTimeout: boolean) => {
      if (resolvedRef.current) return;
      resolvedRef.current = true;
      audioEngine.stopSfx("time_warning");

      const elapsed = isTimeout
        ? totalMs
        : Math.min(totalMs, Math.max(0, Date.now() - startedAtRef.current));
      const ratio = Math.max(0, Math.min(1, 1 - elapsed / totalMs));
      const isCorrect = !isTimeout && key === item.answerKey;
      const isCrit = isCorrect && ratio >= 0.7;
      const damage = isCorrect ? (isCrit ? 38 : 24) : 0;
      const rating = gradeFromAdventureAnswer({
        isCorrect,
        isTimeout,
        remainingTimeRatio: ratio,
        usedAssistItem: false,
      });

      setSelectedKey(key);
      setResult({ isCorrect, isTimeout, isCrit, damage, rating });
      setHitSeq((prev) => prev + 1);
      if (isCorrect) {
        const kiGain = calculateSpiritGaugeGain(true, ratio);
        setSpiritGauge((prev) => applySpiritGaugeGain(prev, kiGain));
      }

      if (isCorrect) {
        audioEngine.playSfx(isCrit ? "crit" : "attack");
        audioEngine.playCharacterVoice(heroMeta.id, isCrit ? "crit" : "attack");
      } else {
        audioEngine.playSfx("wrong");
      }
    },
    [item.answerKey, totalMs, heroMeta.id],
  );

  const handleSparringTimeout = useCallback(() => {
    finishTurn(null, true);
  }, [finishTurn]);

  const handleNext = useCallback(() => {
    if (!result || saving) return;
    audioEngine.playSfx("click");
    void onRate({
      item,
      isCorrect: result.isCorrect,
      rating: result.rating,
      damage: result.damage,
    });
  }, [result, saving, onRate, item]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (result) {
        if (isContinueShortcut(event)) {
          event.preventDefault();
          handleNext();
        }
        return;
      }
      const idx = resolveOptionShortcutIndex(event, item.options.length);
      if (idx !== -1 && item.options[idx]) {
        event.preventDefault();
        finishTurn(item.options[idx].key, false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [result, item.options, finishTurn, handleNext]);

  const ratingMeta = result ? FSRS_RATING_META[result.rating] : null;

  return (
    <div className="space-y-4">
      {/* Panggung Sparring Ringan (Framer Motion, bebas konteks WebGL kedua) */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-b from-night-900 via-night-950 to-slate-950 p-5 shadow-xl shadow-black/50">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-0.5 font-bold text-gold-400">
              <Shield className="h-3.5 w-3.5" />
              Sparring Dojo · Tanpa Game Over · Tanpa Koin/EXP
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-0.5 font-bold text-rose-200">
              <Flame className="h-3.5 w-3.5" />
              Kombo {combo}×
            </span>
          </div>
          <span className="font-mono font-bold text-slate-300">
            Total DMG: {totalDamage}
          </span>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="min-w-[180px] flex-1">
            <div className="mb-0.5 flex items-center justify-between text-[11px]">
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  spiritGauge >= 100
                    ? "animate-pulse text-amber-300"
                    : "text-sky-300"
                }`}
              >
                <Zap className="h-3 w-3" />
                Spirit Gauge (Ki)
              </span>
              <span className="font-mono text-slate-200">{spiritGauge}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-night-950">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  spiritGauge >= 100
                    ? "bg-gradient-to-r from-amber-400 via-gold-300 to-amber-500"
                    : "bg-gradient-to-r from-sky-600 to-cyan-400"
                }`}
                style={{ width: `${Math.min(100, spiritGauge)}%` }}
              />
            </div>
          </div>
          {spiritGauge >= 100 ? (
            <button
              type="button"
              onClick={() => void openSkillPractice()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-gold-400 to-amber-500 px-3.5 py-1.5 text-xs font-black text-night-950 shadow-md shadow-amber-500/25 transition hover:brightness-110"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Latih Jurus: {heroMeta.skillName}</span>
            </button>
          ) : null}
        </div>

        <div className="relative flex h-40 items-end justify-between rounded-2xl border border-slate-800/80 bg-[radial-gradient(circle_at_50%_100%,rgba(245,158,11,0.12),transparent_65%)] px-6 pb-4 sm:px-14">
          {/* Karakter Pemain */}
          <motion.div
            key={`player-${hitSeq}`}
            animate={
              result?.isCorrect
                ? { x: [0, 46, 0], scale: [1, 1.06, 1] }
                : result
                  ? { x: [0, -10, 6, 0] }
                  : { x: 0 }
            }
            transition={{ duration: 0.36 }}
            className="flex flex-col items-center gap-1"
          >
            <CharacterAvatar
              heroId={characterHeroId}
              gender={characterGender}
              size="sm"
            />
            <span className="text-[11px] font-bold text-slate-200">
              {characterName}
            </span>
          </motion.div>

          {/* Popup Damage */}
          {result ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
              <motion.div
                key={`dmg-${hitSeq}`}
                initial={{ opacity: 0, scale: 0.72, y: 10 }}
                animate={{ opacity: 1, scale: 1.06, y: 0 }}
                transition={{ duration: 0.35 }}
                className={`text-center font-black tracking-wide drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)] ${
                  result.isCorrect
                    ? result.isCrit
                      ? "text-2xl text-gold-400 sm:text-3xl"
                      : "text-xl text-emerald-300 sm:text-2xl"
                    : "text-xl text-rose-400 sm:text-2xl"
                }`}
              >
                {result.isCorrect
                  ? result.isCrit
                    ? `CRITICAL -${result.damage}!`
                    : `TEBAS -${result.damage}!`
                  : result.isTimeout
                    ? "WAKTU HABIS!"
                    : "MELESET!"}
              </motion.div>
            </div>
          ) : null}

          {/* Boneka Kayu Dojo (木人) */}
          <motion.div
            key={`dummy-${hitSeq}`}
            animate={
              result?.isCorrect
                ? {
                    rotate: result.isCrit ? [0, 18, -14, 8, 0] : [0, 12, -8, 0],
                    x: [0, 14, -8, 0],
                  }
                : { rotate: 0, x: 0 }
            }
            transition={{ duration: 0.42 }}
            className="flex flex-col items-center gap-1"
          >
            <svg
              aria-label="Boneka Kayu Dojo"
              viewBox="0 0 96 112"
              className="h-24 w-20 drop-shadow-[0_6px_12px_rgba(0,0,0,0.6)]"
            >
              <title>Boneka Kayu Dojo</title>
              <rect
                x="26"
                y="98"
                width="44"
                height="10"
                rx="4"
                fill="#5c3a21"
              />
              <rect
                x="41"
                y="26"
                width="14"
                height="74"
                rx="4"
                fill="#925e34"
              />
              <rect
                x="14"
                y="46"
                width="68"
                height="10"
                rx="4"
                fill="#a86d3d"
              />
              <rect x="22" y="64" width="52" height="8" rx="4" fill="#7d4f2b" />
              <circle
                cx="48"
                cy="20"
                r="14"
                fill="#b87b47"
                stroke="#4a2c16"
                strokeWidth="3"
              />
              <circle cx="43" cy="18" r="2" fill="#2b190d" />
              <circle cx="53" cy="18" r="2" fill="#2b190d" />
              <path
                d="M42 25 Q48 28 54 25"
                stroke="#2b190d"
                strokeWidth="2"
                fill="none"
              />
            </svg>
            <span className="font-jp text-[11px] font-bold text-amber-300">
              木人 (Boneka Kayu)
            </span>
          </motion.div>
        </div>
      </div>

      {/* Panel Soal & Timer terisolasi agar Boneka Kayu & pilihan tidak ikut re-render tiap tick */}
      <section className="rounded-3xl border border-slate-800 bg-night-900/95 p-6 shadow-xl">
        <SparringTimerHeader
          key={`${index}-${item.cardKey}`}
          index={index}
          total={total}
          directionLabel={STUDY_MODE_SHORT_LABELS[item.direction]}
          totalMs={totalMs}
          startedAtRef={startedAtRef}
          active={!result}
          onTimeout={handleSparringTimeout}
          onExit={onExit}
        />

        <div className="mt-4 text-center">
          <p className="text-sm text-slate-300">{item.prompt}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-night-950/90 px-4 py-4">
            {item.hideSymbolUntilAnswered && !result ? (
              <div className="flex flex-col items-center gap-2">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.speakJapanese(
                        item.speechText,
                        item.audioUrl,
                        {
                          rate: 1,
                        },
                      )
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-gold-400/50 bg-gold-500/15 px-4 py-2 text-sm font-bold text-gold-300"
                  >
                    <Volume2 className="h-5 w-5" />
                    <span>Putar Audio (1×)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.speakJapanese(
                        item.speechText,
                        item.audioUrl,
                        {
                          rate: 0.7,
                        },
                      )
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 bg-night-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-gold-400/60"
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
              <p className="font-jp text-3xl font-bold text-slate-50 sm:text-4xl">
                {result ? item.symbol : (item.subPrompt ?? item.symbol)}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {item.options.map((opt, idx) => {
            const isPicked = selectedKey === opt.key;
            const isAnswer = opt.key === item.answerKey;
            let cls =
              "border-slate-700/80 bg-night-950/85 text-slate-100 hover:border-gold-400/70";
            if (result) {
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
                disabled={Boolean(result)}
                onClick={() => finishTurn(opt.key, false)}
                className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition ${cls}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/30 bg-black/25 font-mono text-xs font-bold">
                  {OPTION_SHORTCUT_KEYS[idx] ?? String(idx + 1)}
                </span>
                <span className="font-jp flex-1 text-base">{opt.label}</span>
              </button>
            );
          })}
        </div>

        {result && ratingMeta ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-night-950/85 p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${ratingMeta.badgeClass}`}
                >
                  FSRS: {ratingMeta.shortLabel}
                </span>
                <span className="text-xs font-bold text-slate-100">
                  {item.symbol} ({item.reading}) — {item.meaning}
                </span>
              </div>
              <p className="text-xs text-slate-400">{item.mnemonicTrick}</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleNext}
              className="min-h-[42px] rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2 text-sm font-bold text-white hover:from-crimson-500 hover:to-rose-500 disabled:opacity-50"
            >
              {saving
                ? "Menyimpan..."
                : index + 1 >= total
                  ? "Selesai"
                  : "Lanjut"}{" "}
              {!saving ? (
                <span className="ml-1 font-mono text-xs opacity-80">
                  [Enter]
                </span>
              ) : null}
            </button>
          </div>
        ) : (
          <p className="mt-3 text-center text-[11px] text-slate-500">
            Shortcut: Q / W / E / R (atau 1–4) untuk jawab · Enter / Spasi untuk
            lanjut.
          </p>
        )}
      </section>

      <Modal
        open={skillOpen}
        onClose={() => setSkillOpen(false)}
        title={`Latih Jurus: ${heroMeta.skillName}`}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-gold-400 uppercase">
              Latihan Jurus (Tanpa Risiko Game Over)
            </p>
            <h3 className="text-lg font-extrabold text-slate-50">
              {heroMeta.skillName} — {item.symbol} ({item.reading})
            </h3>
            <p className="text-xs text-slate-400">{item.meaning}</p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSkillMode("writing")}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                skillMode === "writing"
                  ? "border-gold-400/70 bg-gold-500/20 text-gold-300"
                  : "border-slate-700 bg-night-950 text-slate-300"
              }`}
            >
              Tulis Huruf
            </button>
            <button
              type="button"
              onClick={() => setSkillMode("mcq")}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                skillMode === "mcq"
                  ? "border-sky-400/70 bg-sky-500/20 text-sky-200"
                  : "border-slate-700 bg-night-950 text-slate-300"
              }`}
            >
              Soal Jurus Cepat
            </button>
          </div>

          {skillMode === "mcq" ? (
            <div className="space-y-2.5">
              <div className="rounded-xl border border-slate-800 bg-night-950/90 p-3 text-center">
                <p className="text-xs text-slate-400">{item.prompt}</p>
                <p className="font-jp mt-1 text-2xl font-bold text-slate-50">
                  {item.subPrompt ?? item.symbol}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {item.options.map((opt) => (
                  <button
                    key={`sp-mcq-${opt.key}`}
                    type="button"
                    disabled={Boolean(skillMcqResult)}
                    onClick={() => {
                      const ok = opt.key === item.answerKey;
                      setSkillMcqResult({
                        isCorrect: ok,
                        label: ok
                          ? "Jurus tepat sasaran ke Boneka Kayu!"
                          : `Belum tepat. Jawaban: ${item.reading} (${item.meaning}).`,
                      });
                      setSpiritGauge(0);
                      audioEngine.playSfx(ok ? "crit" : "wrong");
                      setHitSeq((prev) => prev + 1);
                    }}
                    className="font-jp rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-gold-400/60 disabled:opacity-60"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {skillMcqResult ? (
                <p
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    skillMcqResult.isCorrect
                      ? "border-emerald-400/50 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-400/50 bg-rose-500/10 text-rose-200"
                  }`}
                >
                  {skillMcqResult.label}
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => setSkillOpen(false)}
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200"
              >
                Tutup
              </button>
            </div>
          ) : (
            <>
              <div className="relative mx-auto h-[220px] w-[220px] overflow-hidden rounded-2xl border border-slate-700 bg-[#090d1c]">
                <svg
                  viewBox="0 0 109 109"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {skillShowGuide
                    ? skillGuidePaths.map((d) => (
                        <path
                          key={`sp-g-${d}`}
                          d={d}
                          fill="none"
                          stroke="rgba(226,232,240,0.24)"
                          strokeWidth={6.5}
                          strokeLinecap="round"
                        />
                      ))
                    : null}
                </svg>
                <canvas
                  ref={skillCanvasRef}
                  role="img"
                  aria-label={`Kanvas latihan jurus huruf ${item.symbol}`}
                  style={{ touchAction: "none" }}
                  onPointerDown={handleSkillPointerDown}
                  onPointerMove={handleSkillPointerMove}
                  onPointerUp={finalizeSkillStroke}
                  onPointerCancel={finalizeSkillStroke}
                  className="relative z-10 h-full w-full cursor-crosshair select-none"
                />
              </div>

              {skillLoadingStroke ? (
                <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Memuat data guratan...
                </p>
              ) : null}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={skillStrokes.length === 0}
                  onClick={() => setSkillStrokes((prev) => prev.slice(0, -1))}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-night-950 text-xs font-semibold text-slate-200 disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Undo
                </button>
                <button
                  type="button"
                  disabled={skillStrokes.length === 0}
                  onClick={() => {
                    setSkillStrokes([]);
                    setSkillEval(null);
                  }}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-night-950 text-xs font-semibold text-slate-200 disabled:opacity-40"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  Hapus
                </button>
                <button
                  type="button"
                  disabled={skillGuidePaths.length === 0}
                  onClick={() => setSkillShowGuide((prev) => !prev)}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-night-950 text-xs font-semibold text-slate-200 disabled:opacity-40"
                >
                  {skillShowGuide ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  Siluet
                </button>
              </div>

              {skillEval ? (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-2.5 text-xs text-amber-100">
                  <p className="font-bold">
                    Skor: {skillEval.score}% (
                    {skillEval.grade === "perfect"
                      ? "Sempurna"
                      : skillEval.grade === "good"
                        ? "Cukup Rapi"
                        : "Perlu Latihan"}
                    )
                  </p>
                  {skillEval.tips.map((tip) => (
                    <p key={tip} className="mt-0.5 text-[11px]">
                      • {tip}
                    </p>
                  ))}
                </div>
              ) : null}

              <div className="flex gap-2">
                {skillGuidePaths.length > 0 ? (
                  <button
                    type="button"
                    disabled={skillStrokes.length === 0}
                    onClick={evaluateSkillPractice}
                    className="flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-gold-400 px-3 py-2 text-xs font-black text-night-950 disabled:opacity-45"
                  >
                    Lepaskan Latihan Jurus!
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setSkillOpen(false)}
                  className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200"
                >
                  Tutup
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
