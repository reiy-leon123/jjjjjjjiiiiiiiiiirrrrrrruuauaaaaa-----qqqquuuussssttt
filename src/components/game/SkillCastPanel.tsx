"use client";

import {
  CheckCircle2,
  Clock,
  Coins,
  Eraser,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Play,
  Shield,
  Sparkles,
  Undo2,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type { HeroId, JlptLevel } from "@/db/schema";
import type { ActiveSkillBuff } from "@/lib/adventure-encounter";
import { getHeroProfile } from "@/lib/assets";
import {
  type BrushStroke,
  drawBrushIncrementalSegment,
  drawBrushStroke,
  toBrushCanvasPoint,
  toNormalizedUserStrokes,
} from "@/lib/brush-canvas";
import type { NewlyCompletedMissionDTO } from "@/lib/goal-service";
import { isSvgStrokePath, type LessonStrokeData } from "@/lib/srs";
import type { StrokeEvaluationResult } from "@/lib/stroke-evaluator";

const CANVAS_SIZE = 240;
const KVG_VIEWBOX = 109;
const STROKE_DURATION_MS = 560;
const STROKE_GAP_MS = 160;

export interface SkillResolveResponsePayload {
  triggerMode: "writing" | "mcq";
  heroSkill: {
    heroId: HeroId;
    skillName: string;
    skillSummary: string;
  };
  evaluation: StrokeEvaluationResult | null;
  correctionStrokePaths?: LessonStrokeData;
  isMcqCorrect?: boolean;
  correctIndex?: number;
  correctAnswerText?: string;
  explanation?: string;
  damageDealt: number;
  isCritical: boolean;
  healAmount: number;
  counterattackDamage: number;
  isCounterattack: boolean;
  appliedSpecialEffect: boolean;
  effectiveMultiplier: number;
  bonusCoins: number;
  coinsGained: number;
  expGained: number;
  monsterHpAfter: number;
  monsterDefeated: boolean;
  isBossDefeated: boolean;
  isGameOver: boolean;
  leveledUp: boolean;
  levelsGained: number;
  spiritGauge: number;
  activeSkillBuff: ActiveSkillBuff | null;
  updatedCharacter: {
    level: number;
    exp: number;
    maxHp: number;
    atk: number;
    def: number;
    coins: number;
  };
  updatedStageHp: number;
  newlyCompletedMissions?: NewlyCompletedMissionDTO[];
}

interface WritingChallengeState {
  challengeToken: string;
  timeLimitSec: number;
  lessonId: string;
  symbol: string;
  reading: string;
  meaning: string;
  strokeCount: number;
}

interface McqChallengeState {
  challengeToken: string;
  timeLimitSec: number;
  id: string;
  prompt: string;
  subPrompt: string | null;
  options: string[];
  category: string;
}

interface SkillCastPanelProps {
  open: boolean;
  jlptLevel: JlptLevel;
  heroId: HeroId;
  onClose: () => void;
  onResolved: (result: SkillResolveResponsePayload) => void;
}

type PanelStage = "select" | "writing" | "mcq" | "result";

export function SkillCastPanel({
  open,
  jlptLevel,
  heroId,
  onClose,
  onResolved,
}: SkillCastPanelProps) {
  const isSubmittingRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<BrushStroke | null>(null);
  const startedAtRef = useRef(0);
  const timeoutFiredRef = useRef(false);
  const animRafRef = useRef<number | null>(null);
  const measurePathRefs = useRef<Array<SVGPathElement | null>>([]);

  const hero = getHeroProfile(heroId);

  const [stage, setStage] = useState<PanelStage>("select");
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [writingChallenge, setWritingChallenge] =
    useState<WritingChallengeState | null>(null);
  const [mcqChallenge, setMcqChallenge] = useState<McqChallengeState | null>(
    null,
  );
  const [strokes, setStrokes] = useState<BrushStroke[]>([]);
  const [showGuide, setShowGuide] = useState(false);
  const [usedGuide, setUsedGuide] = useState(false);
  const [guidePaths, setGuidePaths] = useState<string[]>([]);
  const [loadingGuide, setLoadingGuide] = useState(false);

  const [remainingMs, setRemainingMs] = useState(0);
  const [result, setResult] = useState<SkillResolveResponsePayload | null>(
    null,
  );
  const [correctionState, setCorrectionState] = useState<{
    completedCount: number;
    currentProgress: number;
  } | null>(null);
  const [pathLengths, setPathLengths] = useState<number[]>([]);

  const stopCorrectionAnim = useCallback(() => {
    if (animRafRef.current !== null) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    setCorrectionState(null);
  }, []);

  const resetAll = useCallback(() => {
    stopCorrectionAnim();
    isSubmittingRef.current = false;
    drawingRef.current = false;
    activeStrokeRef.current = null;
    timeoutFiredRef.current = false;
    setStage("select");
    setLoadingChallenge(false);
    setSubmitting(false);
    setErrorMessage(null);
    setWritingChallenge(null);
    setMcqChallenge(null);
    setStrokes([]);
    setShowGuide(false);
    setUsedGuide(false);
    setGuidePaths([]);
    setLoadingGuide(false);
    setRemainingMs(0);
    setResult(null);
  }, [stopCorrectionAnim]);

  useEffect(() => {
    if (!open) {
      resetAll();
    }
  }, [open, resetAll]);

  useEffect(() => {
    return () => {
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
      }
    };
  }, []);

  const drawCanvasFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    if (
      canvas.width !== Math.round(CANVAS_SIZE * dpr) ||
      canvas.height !== Math.round(CANVAS_SIZE * dpr)
    ) {
      canvas.width = Math.round(CANVAS_SIZE * dpr);
      canvas.height = Math.round(CANVAS_SIZE * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    for (const s of strokes) {
      drawBrushStroke(ctx, s);
    }
    if (activeStrokeRef.current && activeStrokeRef.current.length > 0) {
      drawBrushStroke(ctx, activeStrokeRef.current);
    }
  }, [strokes]);

  useEffect(() => {
    if (stage === "writing") {
      drawCanvasFrame();
    }
  }, [stage, drawCanvasFrame]);

  const submitResolve = useCallback(
    async (payload: {
      triggerMode: "writing" | "mcq";
      challengeToken: string;
      strokes?: BrushStroke[];
      usedGuide?: boolean;
      selectedIndex?: number | null;
      timedOut?: boolean;
    }) => {
      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setSubmitting(true);
      setErrorMessage(null);

      try {
        const res = await fetch("/api/adventure/skill/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jlptLevel,
            challengeToken: payload.challengeToken,
            triggerMode: payload.triggerMode,
            strokes:
              payload.triggerMode === "writing"
                ? toNormalizedUserStrokes(
                    payload.strokes ?? [],
                    CANVAS_SIZE,
                    CANVAS_SIZE,
                  )
                : undefined,
            usedGuide:
              payload.triggerMode === "writing"
                ? Boolean(payload.usedGuide)
                : undefined,
            selectedIndex:
              payload.triggerMode === "mcq"
                ? (payload.selectedIndex ?? null)
                : undefined,
            timedOut: Boolean(payload.timedOut),
          }),
        });
        const data = (await res.json()) as
          | SkillResolveResponsePayload
          | { message?: string };

        if (!res.ok || !("damageDealt" in data)) {
          setErrorMessage(
            "message" in data && data.message
              ? data.message
              : "Gagal melepaskan Jurus. Coba lagi.",
          );
          return;
        }

        setResult(data);
        setStage("result");
        onResolved(data);
      } catch {
        setErrorMessage("Koneksi terputus saat melepaskan Jurus.");
      } finally {
        isSubmittingRef.current = false;
        setSubmitting(false);
      }
    },
    [jlptLevel, onResolved],
  );

  // Timer terisolasi untuk menulis / MCQ Jurus
  useEffect(() => {
    const activeChallenge =
      stage === "writing"
        ? writingChallenge
        : stage === "mcq"
          ? mcqChallenge
          : null;
    if (!activeChallenge || submitting) return;

    const totalMs = activeChallenge.timeLimitSec * 1000;
    const id = window.setInterval(() => {
      const elapsed = Math.max(0, Date.now() - startedAtRef.current);
      const nextRemaining = Math.max(0, totalMs - elapsed);
      setRemainingMs(nextRemaining);
      if (nextRemaining <= 0 && !timeoutFiredRef.current) {
        timeoutFiredRef.current = true;
        if (stage === "writing") {
          void submitResolve({
            triggerMode: "writing",
            challengeToken: activeChallenge.challengeToken,
            strokes,
            usedGuide,
            timedOut: true,
          });
        } else {
          void submitResolve({
            triggerMode: "mcq",
            challengeToken: activeChallenge.challengeToken,
            selectedIndex: null,
            timedOut: true,
          });
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [
    stage,
    writingChallenge,
    mcqChallenge,
    submitting,
    strokes,
    usedGuide,
    submitResolve,
  ]);

  const correctionPaths = useMemo(() => {
    if (!result?.correctionStrokePaths) return [];
    return result.correctionStrokePaths.filter(isSvgStrokePath);
  }, [result]);

  // Putar animasi koreksi KanjiVG otomatis bila grade === "miss"
  useEffect(() => {
    if (stage !== "result" || correctionPaths.length === 0) return;

    const rafMeasure = requestAnimationFrame(() => {
      const lengths = correctionPaths.map((_, idx) => {
        const el = measurePathRefs.current[idx];
        try {
          return el ? el.getTotalLength() : 0;
        } catch {
          return 0;
        }
      });
      setPathLengths(lengths);

      const totalStep = STROKE_DURATION_MS + STROKE_GAP_MS;
      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const idx = Math.floor(elapsed / totalStep);
        if (idx >= correctionPaths.length) {
          setCorrectionState({
            completedCount: correctionPaths.length,
            currentProgress: 0,
          });
          animRafRef.current = null;
          return;
        }
        const inStep = elapsed - idx * totalStep;
        const progress = Math.min(1, inStep / STROKE_DURATION_MS);
        setCorrectionState({
          completedCount: idx,
          currentProgress: progress,
        });
        animRafRef.current = requestAnimationFrame(tick);
      };
      animRafRef.current = requestAnimationFrame(tick);
    });

    return () => {
      cancelAnimationFrame(rafMeasure);
      stopCorrectionAnim();
    };
  }, [stage, correctionPaths, stopCorrectionAnim]);

  async function startChallenge(triggerMode: "writing" | "mcq") {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setLoadingChallenge(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/adventure/skill/challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jlptLevel, triggerMode }),
      });
      const data = (await res.json()) as {
        triggerMode?: "writing" | "mcq";
        challengeToken?: string;
        timeLimitSec?: number;
        writingTarget?: {
          lessonId: string;
          symbol: string;
          reading: string;
          meaning: string;
          strokeCount: number;
        };
        question?: {
          id: string;
          prompt: string;
          subPrompt: string | null;
          options: string[];
          category: string;
        };
        message?: string;
      };

      if (!res.ok || !data.challengeToken || !data.timeLimitSec) {
        setErrorMessage(
          data.message ?? "Tidak dapat memulai tantangan Jurus saat ini.",
        );
        return;
      }

      startedAtRef.current = Date.now();
      timeoutFiredRef.current = false;
      setRemainingMs(data.timeLimitSec * 1000);

      if (triggerMode === "writing" && data.writingTarget) {
        setStrokes([]);
        setShowGuide(false);
        setUsedGuide(false);
        setGuidePaths([]);
        setWritingChallenge({
          challengeToken: data.challengeToken,
          timeLimitSec: data.timeLimitSec,
          ...data.writingTarget,
        });
        setStage("writing");
      } else if (triggerMode === "mcq" && data.question) {
        setMcqChallenge({
          challengeToken: data.challengeToken,
          timeLimitSec: data.timeLimitSec,
          ...data.question,
        });
        setStage("mcq");
      }
    } catch {
      setErrorMessage("Koneksi terputus saat memuat tantangan Jurus.");
    } finally {
      isSubmittingRef.current = false;
      setLoadingChallenge(false);
    }
  }

  async function handleToggleGuide() {
    if (!writingChallenge) return;
    if (showGuide) {
      setShowGuide(false);
      return;
    }
    setUsedGuide(true);
    if (guidePaths.length > 0) {
      setShowGuide(true);
      return;
    }
    setLoadingGuide(true);
    try {
      const res = await fetch(
        `/api/dojo/lessons/${encodeURIComponent(writingChallenge.lessonId)}/stroke`,
      );
      if (res.ok) {
        const data = (await res.json()) as { strokePaths?: LessonStrokeData };
        const svgOnly = (data.strokePaths ?? []).filter(isSvgStrokePath);
        setGuidePaths(svgOnly);
        setShowGuide(true);
      }
    } catch {
      setErrorMessage("Gagal memuat siluet panduan guratan.");
    } finally {
      setLoadingGuide(false);
    }
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (submitting) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const rect = event.currentTarget.getBoundingClientRect();
    const pt = toBrushCanvasPoint(
      event.clientX,
      event.clientY,
      rect,
      CANVAS_SIZE,
      null,
      performance.now(),
    );
    const nextStroke: BrushStroke = [pt];
    activeStrokeRef.current = nextStroke;
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      drawBrushIncrementalSegment(ctx, nextStroke, 0, dpr);
    }
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const current = activeStrokeRef.current ?? [];
    const prev = current[current.length - 1] ?? null;
    const pt = toBrushCanvasPoint(
      event.clientX,
      event.clientY,
      rect,
      CANVAS_SIZE,
      prev,
      performance.now(),
    );
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.8) return;
    const prevLen = current.length;
    current.push(pt);
    activeStrokeRef.current = current;
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) {
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      drawBrushIncrementalSegment(ctx, current, prevLen, dpr);
    }
  }

  function finalizeStroke() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const current = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (current && current.length > 0) {
      setStrokes((prev) => [...prev, [...current]]);
    }
  }

  const gradeBadgeStyle =
    result?.evaluation?.grade === "perfect"
      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
      : result?.evaluation?.grade === "good"
        ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
        : "border-rose-400/60 bg-rose-500/20 text-rose-200";

  const gradeLabel =
    result?.evaluation?.grade === "perfect"
      ? "Sempurna!"
      : result?.evaluation?.grade === "good"
        ? "Cukup Rapi"
        : "Meleset";

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!submitting}
      title={`Jurus Khas: ${hero.skillName}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-gold-400 uppercase">
              <Zap className="h-3.5 w-3.5" />
              Jurus Khas {hero.codeName}
            </p>
            <h2 className="mt-0.5 text-lg font-extrabold text-slate-50">
              {hero.skillName}
            </h2>
            <p className="text-xs text-slate-400">{hero.skillSummary}</p>
          </div>
          {stage === "writing" || stage === "mcq" ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-200">
              <Clock className="h-3.5 w-3.5" />
              {(remainingMs / 1000).toFixed(1)}d
            </span>
          ) : null}
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
          >
            {errorMessage}
          </p>
        ) : null}

        {stage === "select" ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-300">
              Spirit Gauge (Ki) penuh! Pilih cara memicu Jurus:
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={loadingChallenge}
                onClick={() => void startChallenge("writing")}
                className="flex flex-col items-start gap-1.5 rounded-2xl border border-gold-400/50 bg-gold-500/10 p-3.5 text-left transition hover:bg-gold-500/20 disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-gold-300">
                  <Sparkles className="h-4 w-4" />
                  Tulis Huruf
                </span>
                <span className="text-[11px] leading-relaxed text-slate-300">
                  Tulis 1 huruf di kanvas (25–35d). Sempurna tanpa panduan:
                  <strong className="text-emerald-300">
                    {" "}
                    1.15× DMG &amp; +5 Koin
                  </strong>
                  .
                </span>
              </button>

              <button
                type="button"
                disabled={loadingChallenge}
                onClick={() => void startChallenge("mcq")}
                className="flex flex-col items-start gap-1.5 rounded-2xl border border-sky-400/40 bg-sky-500/10 p-3.5 text-left transition hover:bg-sky-500/20 disabled:opacity-50"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-sky-300">
                  <Zap className="h-4 w-4" />
                  Soal Jurus (MCQ)
                </span>
                <span className="text-[11px] leading-relaxed text-slate-300">
                  Jawab 1 soal pilihan ganda cepat. Benar:
                  <strong className="text-sky-200">
                    {" "}
                    1.0× DMG + efek spesial
                  </strong>
                  .
                </span>
              </button>
            </div>

            {loadingChallenge ? (
              <p className="flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Menyiapkan tantangan Jurus...
              </p>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500"
            >
              Simpan Ki untuk Nanti
            </button>
          </div>
        ) : null}

        {stage === "writing" && writingChallenge ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-night-950/90 px-3 py-2">
              <div>
                <p className="text-[11px] text-slate-400">
                  Tulis huruf berikut:
                </p>
                <p className="text-sm font-bold text-slate-100">
                  {writingChallenge.reading} —{" "}
                  <span className="font-normal text-slate-300">
                    {writingChallenge.meaning}
                  </span>
                </p>
              </div>
              <span className="font-jp text-3xl font-black text-gold-300">
                {writingChallenge.symbol}
              </span>
            </div>

            <div className="relative h-[240px] w-[240px] overflow-hidden rounded-2xl border border-slate-700 bg-[#090d1c] shadow-inner shadow-black/50">
              <svg
                viewBox={`0 0 ${KVG_VIEWBOX} ${KVG_VIEWBOX}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <line
                  x1={KVG_VIEWBOX / 2}
                  y1={0}
                  x2={KVG_VIEWBOX / 2}
                  y2={KVG_VIEWBOX}
                  stroke="rgba(148, 163, 184, 0.22)"
                  strokeWidth={0.6}
                  strokeDasharray="2.5 2.5"
                />
                <line
                  x1={0}
                  y1={KVG_VIEWBOX / 2}
                  x2={KVG_VIEWBOX}
                  y2={KVG_VIEWBOX / 2}
                  stroke="rgba(148, 163, 184, 0.22)"
                  strokeWidth={0.6}
                  strokeDasharray="2.5 2.5"
                />
                {showGuide
                  ? guidePaths.map((d) => (
                      <path
                        key={`skill-guide-${d}`}
                        d={d}
                        fill="none"
                        stroke="rgba(226, 232, 240, 0.24)"
                        strokeWidth={6.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))
                  : null}
              </svg>
              <canvas
                ref={canvasRef}
                role="img"
                aria-label={`Kanvas tulis Jurus untuk huruf ${writingChallenge.symbol}`}
                style={{ touchAction: "none" }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finalizeStroke}
                onPointerCancel={finalizeStroke}
                className="relative z-10 h-full w-full cursor-crosshair select-none"
              />
            </div>

            <p className="text-[11px] text-slate-400">
              Target: {writingChallenge.strokeCount} guratan · Terbaca:{" "}
              {strokes.length}
              {usedGuide ? (
                <span className="ml-2 text-amber-300">
                  (Siluet Panduan dipakai: multiplier 0.80×)
                </span>
              ) : null}
            </p>

            <div className="grid w-full grid-cols-3 gap-2">
              <button
                type="button"
                disabled={strokes.length === 0 || submitting}
                onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-night-950 px-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                disabled={strokes.length === 0 || submitting}
                onClick={() => setStrokes([])}
                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-night-950 px-2.5 text-xs font-semibold text-slate-200 hover:border-rose-500/50 disabled:opacity-40"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Hapus</span>
              </button>
              <button
                type="button"
                disabled={loadingGuide || submitting}
                onClick={() => void handleToggleGuide()}
                className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition disabled:opacity-40 ${
                  showGuide
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                    : "border-slate-700 bg-night-950 text-slate-200 hover:border-gold-400/50"
                }`}
              >
                {loadingGuide ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : showGuide ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span>Siluet</span>
              </button>
            </div>

            <button
              type="button"
              disabled={strokes.length === 0 || submitting}
              onClick={() =>
                void submitResolve({
                  triggerMode: "writing",
                  challengeToken: writingChallenge.challengeToken,
                  strokes,
                  usedGuide,
                })
              }
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-gold-400 to-amber-500 px-4 py-2 text-sm font-black text-night-950 shadow-lg shadow-amber-500/25 transition hover:brightness-110 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menilai Guratan...</span>
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  <span>Lepaskan Jurus!</span>
                </>
              )}
            </button>
          </div>
        ) : null}

        {stage === "mcq" && mcqChallenge ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-800 bg-night-950/90 p-3 text-center">
              <p className="text-xs text-slate-400">{mcqChallenge.prompt}</p>
              {mcqChallenge.subPrompt ? (
                <p className="font-jp mt-1 text-2xl font-bold text-slate-50">
                  {mcqChallenge.subPrompt}
                </p>
              ) : null}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {mcqChallenge.options.map((opt, idx) => (
                <button
                  key={`${mcqChallenge.id}-${opt}`}
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    void submitResolve({
                      triggerMode: "mcq",
                      challengeToken: mcqChallenge.challengeToken,
                      selectedIndex: idx,
                    })
                  }
                  className="min-h-[46px] rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-left text-sm font-semibold text-slate-100 transition hover:border-gold-400/70 hover:text-gold-200 disabled:opacity-50"
                >
                  {idx + 1}. {opt}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {stage === "result" && result ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-night-950/90 p-3">
              <div>
                <p className="text-xs font-semibold text-slate-400">
                  Hasil Jurus {result.heroSkill.skillName}
                </p>
                <p className="text-lg font-black text-slate-50">
                  {result.damageDealt > 0
                    ? `${result.damageDealt} DMG`
                    : "Serangan Meluput"}
                  {result.isCritical ? (
                    <span className="ml-2 text-xs font-bold text-gold-400">
                      CRITICAL!
                    </span>
                  ) : null}
                </p>
              </div>
              {result.evaluation ? (
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-extrabold ${gradeBadgeStyle}`}
                >
                  {gradeLabel} · {result.evaluation.score}%
                </span>
              ) : (
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-extrabold ${
                    result.isMcqCorrect
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                      : "border-rose-400/60 bg-rose-500/20 text-rose-200"
                  }`}
                >
                  {result.isMcqCorrect ? "Benar!" : "Salah"}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {result.healAmount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-200">
                  <Heart className="h-3.5 w-3.5" />+{result.healAmount} HP
                </span>
              ) : null}
              {result.activeSkillBuff?.type === "yuki_extra_time" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-semibold text-sky-200">
                  <Clock className="h-3.5 w-3.5" />
                  Giliran Berikut +4d Waktu
                </span>
              ) : null}
              {result.activeSkillBuff?.type === "fist_guard_break" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-200">
                  <Shield className="h-3.5 w-3.5" />
                  Guard Break (-50% DMG masuk)
                </span>
              ) : null}
              {result.bonusCoins > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-gold-400/50 bg-gold-500/15 px-2.5 py-1 font-semibold text-gold-300">
                  <Coins className="h-3.5 w-3.5" />+{result.bonusCoins} Koin
                  Bonus
                </span>
              ) : null}
              {result.counterattackDamage > 0 ? (
                <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 font-semibold text-rose-200">
                  Serangan Balik: -{result.counterattackDamage} HP
                </span>
              ) : null}
            </div>

            {result.evaluation?.tips && result.evaluation.tips.length > 0 ? (
              <ul className="space-y-1 rounded-xl border border-slate-800 bg-night-950/70 p-2.5 text-xs text-slate-300">
                {result.evaluation.tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-400" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            {result.explanation ? (
              <p className="rounded-xl border border-slate-800 bg-night-950/70 p-2.5 text-xs text-slate-300">
                {result.explanation}
              </p>
            ) : null}

            {correctionPaths.length > 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3">
                <p className="inline-flex items-center gap-1 text-xs font-bold text-amber-200">
                  <Play className="h-3 w-3 fill-current" />
                  Koreksi Urutan Guratan KanjiVG
                </p>
                <div className="h-36 w-36 rounded-xl border border-slate-700 bg-[#090d1c]">
                  <svg
                    viewBox={`0 0 ${KVG_VIEWBOX} ${KVG_VIEWBOX}`}
                    aria-hidden="true"
                    className="h-full w-full"
                  >
                    {correctionPaths.map((d, idx) => (
                      <path
                        key={`corr-m-${d}`}
                        ref={(el) => {
                          measurePathRefs.current[idx] = el;
                        }}
                        d={d}
                        fill="none"
                        stroke="rgba(226, 232, 240, 0.16)"
                        strokeWidth={4}
                        strokeLinecap="round"
                      />
                    ))}
                    {correctionState
                      ? correctionPaths.map((d, idx) => {
                          const done = idx < correctionState.completedCount;
                          const curr = idx === correctionState.completedCount;
                          if (!done && !curr) return null;
                          const len = pathLengths[idx] ?? 0;
                          return (
                            <path
                              key={`corr-a-${d}`}
                              d={d}
                              fill="none"
                              stroke={
                                done ? "rgba(251,191,36,0.65)" : "#fbbf24"
                              }
                              strokeWidth={curr ? 4.2 : 3}
                              strokeLinecap="round"
                              strokeDasharray={
                                curr && len > 0 ? len : undefined
                              }
                              strokeDashoffset={
                                curr && len > 0
                                  ? len * (1 - correctionState.currentProgress)
                                  : undefined
                              }
                            />
                          );
                        })
                      : null}
                  </svg>
                </div>
              </div>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-2 text-sm font-bold text-white transition hover:brightness-110"
            >
              Lanjutkan Pertarungan
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
