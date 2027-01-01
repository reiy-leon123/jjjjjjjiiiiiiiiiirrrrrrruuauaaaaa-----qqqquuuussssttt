"use client";

import {
  CheckCircle2,
  Eraser,
  Eye,
  EyeOff,
  Play,
  Sparkles,
  Square,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type BrushPoint,
  type BrushStroke,
  drawBrushIncrementalSegment,
  drawBrushStroke,
  toBrushCanvasPoint,
  toNormalizedUserStrokes,
} from "@/lib/brush-canvas";
import {
  isSvgStrokePath,
  type LessonStrokeData,
  type StrokePath,
} from "@/lib/srs";
import {
  evaluateHandwritingStrokes,
  type StrokeEvaluationResult,
  type UserStrokeInput,
} from "@/lib/stroke-evaluator";

interface WritingCanvasProps {
  symbol: string;
  strokePaths: LessonStrokeData;
  practiceCount: number;
  bestStrokeScore?: number;
  isSaving: boolean;
  onCompletePractice: (strokes?: UserStrokeInput[]) => void;
}

interface SvgStrokeMetric {
  d: string;
  length: number;
  startX: number;
  startY: number;
}

const STROKE_DURATION_MS = 650;
const STROKE_GAP_MS = 180;
const CANVAS_CSS_SIZE = 260;
const KVG_VIEWBOX = 109;

function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - (-2 * clamped + 2) ** 3 / 2;
}

export function WritingCanvas({
  symbol,
  strokePaths,
  practiceCount,
  bestStrokeScore = 0,
  isSaving,
  onCompletePractice,
}: WritingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const measurePathRefs = useRef<Array<SVGPathElement | null>>([]);
  const rafRef = useRef<number | null>(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef<BrushStroke | null>(null);

  const [strokes, setStrokes] = useState<BrushStroke[]>([]);
  const [showGuide, setShowGuide] = useState(true);
  const [isPlayingOrder, setIsPlayingOrder] = useState(false);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<StrokeEvaluationResult | null>(
    null,
  );
  const [svgMetrics, setSvgMetrics] = useState<SvgStrokeMetric[]>([]);
  const [animationState, setAnimationState] = useState<{
    completedCount: number;
    currentProgress: number;
  } | null>(null);

  const svgPaths = useMemo(
    () => strokePaths.filter(isSvgStrokePath),
    [strokePaths],
  );
  const isKanjiVgMode =
    strokePaths.length > 0 && svgPaths.length === strokePaths.length;

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsPlayingOrder(false);
    setAnimationState(null);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset kanvas saat berpindah huruf
  useEffect(() => {
    setStrokes([]);
    activeStrokeRef.current = null;
    setHintMessage(null);
    setEvaluation(null);
    stopAnimation();
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [symbol, stopAnimation]);

  // Ukur panjang & titik awal tiap path KanjiVG untuk nomor guratan dan panah animasi
  useEffect(() => {
    if (!isKanjiVgMode) {
      setSvgMetrics([]);
      return;
    }
    const raf = requestAnimationFrame(() => {
      const next: SvgStrokeMetric[] = svgPaths.map((d, idx) => {
        const el = measurePathRefs.current[idx];
        if (!el) {
          return { d, length: 0, startX: 0, startY: 0 };
        }
        try {
          const length = el.getTotalLength();
          const start = el.getPointAtLength(0);
          return { d, length, startX: start.x, startY: start.y };
        } catch {
          return { d, length: 0, startX: 0, startY: 0 };
        }
      });
      setSvgMetrics(next);
    });
    return () => cancelAnimationFrame(raf);
  }, [isKanjiVgMode, svgPaths]);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const width = CANVAS_CSS_SIZE;
    const height = CANVAS_CSS_SIZE;

    if (
      canvas.width !== Math.round(width * dpr) ||
      canvas.height !== Math.round(height * dpr)
    ) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Fallback watermark teks & polyline hanya jika data bukan SVG KanjiVG
    if (!isKanjiVgMode) {
      if (showGuide) {
        ctx.save();
        ctx.fillStyle = "rgba(226, 232, 240, 0.16)";
        ctx.font = `700 ${Math.round(width * 0.72)}px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(symbol, width / 2, height / 2 + 4);
        ctx.restore();
      }
      if (animationState && strokePaths.length > 0) {
        const legacyStrokes = strokePaths.filter((entry): entry is StrokePath =>
          Array.isArray(entry),
        );
        drawLegacyStrokeOrderOverlay(
          ctx,
          legacyStrokes,
          animationState,
          width,
          height,
        );
      }
    }

    // Coretan tangan user bergaya kuas halus
    ctx.save();
    for (const stroke of strokes) {
      drawBrushStroke(ctx, stroke);
    }
    if (activeStrokeRef.current && activeStrokeRef.current.length > 0) {
      drawBrushStroke(ctx, activeStrokeRef.current);
    }
    ctx.restore();
  }, [animationState, isKanjiVgMode, showGuide, strokePaths, strokes, symbol]);

  useEffect(() => {
    drawFrame();
  }, [drawFrame]);

  function toCanvasPoint(
    clientX: number,
    clientY: number,
    rect: DOMRect,
    prev: BrushPoint | null,
    now: number,
  ): BrushPoint {
    return toBrushCanvasPoint(
      clientX,
      clientY,
      rect,
      CANVAS_CSS_SIZE,
      prev,
      now,
    );
  }

  const drawIncrementalSegment = useCallback(
    (stroke: BrushStroke, startIndex: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      drawBrushIncrementalSegment(ctx, stroke, startIndex, dpr);
    },
    [],
  );

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (isPlayingOrder) stopAnimation();
    setHintMessage(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const rect = event.currentTarget.getBoundingClientRect();
    const pt = toCanvasPoint(
      event.clientX,
      event.clientY,
      rect,
      null,
      performance.now(),
    );
    const nextStroke: BrushStroke = [pt];
    activeStrokeRef.current = nextStroke;
    drawIncrementalSegment(nextStroke, 0);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const current = activeStrokeRef.current ?? [];
    let prev = current[current.length - 1] ?? null;

    const nativeEvent = event.nativeEvent as PointerEvent & {
      getCoalescedEvents?: () => PointerEvent[];
    };
    const samples =
      typeof nativeEvent.getCoalescedEvents === "function"
        ? nativeEvent.getCoalescedEvents()
        : [nativeEvent];

    const prevLen = current.length;
    const baseTime = performance.now();
    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      if (!s) continue;
      const sampleTime =
        samples.length > 1 ? baseTime - (samples.length - 1 - i) * 4 : baseTime;
      const pt = toCanvasPoint(s.clientX, s.clientY, rect, prev, sampleTime);
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.8) {
        current.push(pt);
        prev = pt;
      }
    }
    if (current.length === prevLen) return;
    activeStrokeRef.current = current;
    drawIncrementalSegment(current, prevLen);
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

  function handlePlayOrder() {
    if (isPlayingOrder) {
      stopAnimation();
      return;
    }
    if (strokePaths.length === 0) return;

    setHintMessage(null);
    setIsPlayingOrder(true);
    const totalStep = STROKE_DURATION_MS + STROKE_GAP_MS;
    const startTime = performance.now();

    function tick(now: number) {
      const elapsed = now - startTime;
      const idx = Math.floor(elapsed / totalStep);
      if (idx >= strokePaths.length) {
        setAnimationState({
          completedCount: strokePaths.length,
          currentProgress: 0,
        });
        setIsPlayingOrder(false);
        rafRef.current = null;
        return;
      }
      const inStep = elapsed - idx * totalStep;
      const rawProgress = Math.min(1, inStep / STROKE_DURATION_MS);
      setAnimationState({
        completedCount: idx,
        currentProgress: easeInOutCubic(rawProgress),
      });
      rafRef.current = requestAnimationFrame(tick);
    }

    rafRef.current = requestAnimationFrame(tick);
  }

  function handleCheckScore() {
    if (strokes.length === 0) {
      setHintMessage("Goreskan huruf di kanvas dulu sebelum mengecek nilai.");
      return;
    }
    if (strokePaths.length === 0) {
      setHintMessage("Data guratan huruf ini belum tersedia untuk dinilai.");
      return;
    }
    setHintMessage(null);
    const normalized = toNormalizedUserStrokes(
      strokes,
      CANVAS_CSS_SIZE,
      CANVAS_CSS_SIZE,
    );
    setEvaluation(evaluateHandwritingStrokes(normalized, strokePaths));
  }

  function handleFinishPractice() {
    if (strokes.length === 0) {
      setHintMessage(
        "Goreskan huruf di kanvas dulu sebelum menyelesaikan latihan.",
      );
      return;
    }
    setHintMessage(null);
    const normalized = toNormalizedUserStrokes(
      strokes,
      CANVAS_CSS_SIZE,
      CANVAS_CSS_SIZE,
    );
    if (strokePaths.length > 0) {
      setEvaluation(evaluateHandwritingStrokes(normalized, strokePaths));
    }
    onCompletePractice(normalized);
  }

  // Hitung posisi & sudut ujung panah untuk guratan aktif KanjiVG
  const activeTip = useMemo(() => {
    if (!isKanjiVgMode || !animationState) return null;
    const idx = animationState.completedCount;
    const metric = svgMetrics[idx];
    const el = measurePathRefs.current[idx];
    if (!metric || !el || metric.length <= 0) return null;
    const dist = Math.max(
      0,
      Math.min(metric.length, metric.length * animationState.currentProgress),
    );
    const prevDist = Math.max(0, dist - 1.2);
    try {
      const tip = el.getPointAtLength(dist);
      const back = el.getPointAtLength(prevDist);
      const angle =
        dist > 0.2
          ? (Math.atan2(tip.y - back.y, tip.x - back.x) * 180) / Math.PI
          : 0;
      return { x: tip.x, y: tip.y, angle };
    } catch {
      return null;
    }
  }, [animationState, isKanjiVgMode, svgMetrics]);

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-night-950/80 p-4">
      <div className="flex w-full items-center justify-between gap-2">
        <p className="text-xs font-bold tracking-wider text-slate-300 uppercase">
          Kanvas Latihan Tulis
        </p>
        <div className="flex items-center gap-1.5">
          {strokePaths.length > 0 ? (
            <span className="rounded-full border border-gold-400/35 bg-gold-500/10 px-2 py-0.5 text-[11px] font-semibold text-gold-300">
              {strokePaths.length} guratan
            </span>
          ) : null}
          <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            Latihan: {practiceCount}×
          </span>
          {bestStrokeScore > 0 ? (
            <span className="rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
              Rekor: {bestStrokeScore}%
            </span>
          ) : null}
        </div>
      </div>

      <div className="relative aspect-square w-full max-w-[260px] overflow-hidden rounded-2xl border border-slate-700/90 bg-[#090d1c] shadow-inner shadow-black/50">
        {/* Garis kuadran & lapisan panduan SVG KanjiVG presisi (100% sejajar animasi) */}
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
            strokeWidth={0.5}
            strokeDasharray="2.5 2.5"
          />
          <line
            x1={0}
            y1={KVG_VIEWBOX / 2}
            x2={KVG_VIEWBOX}
            y2={KVG_VIEWBOX / 2}
            stroke="rgba(148, 163, 184, 0.22)"
            strokeWidth={0.5}
            strokeDasharray="2.5 2.5"
          />

          {/* Path tersembunyi untuk pengukuran panjang & titik panah */}
          {isKanjiVgMode
            ? svgPaths.map((d, idx) => (
                <path
                  key={`measure-${symbol}-${d}`}
                  ref={(node) => {
                    measurePathRefs.current[idx] = node;
                  }}
                  d={d}
                  fill="none"
                  stroke="transparent"
                />
              ))
            : null}

          {/* Siluet panduan kaligrafi KanjiVG (sorot guratan lemah setelah evaluasi) */}
          {isKanjiVgMode && (showGuide || evaluation)
            ? svgPaths.map((d, idx) => {
                const isWeak = evaluation?.weakRefIndices.includes(idx);
                if (!showGuide && !isWeak) return null;
                return (
                  <path
                    key={`guide-${symbol}-${d}`}
                    d={d}
                    fill="none"
                    stroke={
                      isWeak
                        ? "rgba(251, 113, 133, 0.72)"
                        : "rgba(226, 232, 240, 0.22)"
                    }
                    strokeWidth={isWeak ? 5.8 : 6.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })
            : null}

          {/* Animasi urutan guratan KanjiVG */}
          {isKanjiVgMode && animationState
            ? svgPaths.map((d, idx) => {
                const isCompleted = idx < animationState.completedCount;
                const isCurrent = idx === animationState.completedCount;
                if (!isCompleted && !isCurrent) return null;
                const metric = svgMetrics[idx];
                const totalLen = metric?.length ?? 0;
                const dashOffset =
                  isCurrent && totalLen > 0
                    ? totalLen * (1 - animationState.currentProgress)
                    : 0;
                return (
                  <g key={`anim-${symbol}-${d}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke={
                        isCompleted
                          ? "rgba(251, 191, 36, 0.5)"
                          : "rgba(251, 191, 36, 0.98)"
                      }
                      strokeWidth={isCurrent ? 3.8 : 2.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={
                        isCurrent && totalLen > 0 ? totalLen : undefined
                      }
                      strokeDashoffset={
                        isCurrent && totalLen > 0 ? dashOffset : undefined
                      }
                    />
                    {metric && (metric.startX !== 0 || metric.startY !== 0) ? (
                      <g
                        transform={`translate(${metric.startX}, ${metric.startY})`}
                      >
                        <circle
                          r={3.4}
                          fill={
                            isCurrent ? "#f59e0b" : "rgba(245, 158, 11, 0.72)"
                          }
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#0b1022"
                          fontSize={4.2}
                          fontWeight={700}
                        >
                          {idx + 1}
                        </text>
                      </g>
                    ) : null}
                  </g>
                );
              })
            : null}

          {activeTip ? (
            <g
              transform={`translate(${activeTip.x}, ${activeTip.y}) rotate(${activeTip.angle})`}
            >
              <polygon points="2.8,0 -2.1,-2 -2.1,2" fill="#fde68a" />
            </g>
          ) : null}
        </svg>

        {/* Kanvas transparan untuk coretan tangan user bergaya kuas halus */}
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Kanvas latihan menulis huruf ${symbol}`}
          style={{ touchAction: "none" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finalizeStroke}
          onPointerCancel={finalizeStroke}
          className="relative z-10 h-full w-full cursor-crosshair select-none"
        />
      </div>

      {hintMessage ? (
        <p className="w-full rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-center text-xs text-amber-200">
          {hintMessage}
        </p>
      ) : null}

      {evaluation ? (
        <div
          className={`w-full space-y-1 rounded-xl border p-2.5 text-xs ${
            evaluation.grade === "perfect"
              ? "border-emerald-400/50 bg-emerald-500/10 text-emerald-100"
              : evaluation.grade === "good"
                ? "border-amber-400/50 bg-amber-500/10 text-amber-100"
                : "border-rose-400/50 bg-rose-500/10 text-rose-100"
          }`}
        >
          <div className="flex items-center justify-between font-bold">
            <span>
              {evaluation.grade === "perfect"
                ? "Sempurna!"
                : evaluation.grade === "good"
                  ? "Cukup Rapi"
                  : "Perlu Latihan"}
            </span>
            <span className="font-mono">{evaluation.score}%</span>
          </div>
          {evaluation.tips.map((tip) => (
            <p key={tip} className="text-[11px] opacity-90">
              • {tip}
            </p>
          ))}
        </div>
      ) : null}

      <div className="grid w-full grid-cols-2 gap-2">
        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={() => setStrokes((prev) => prev.slice(0, -1))}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-night-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 disabled:opacity-45"
        >
          <Undo2 className="h-3.5 w-3.5" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={() => {
            setStrokes([]);
            setHintMessage(null);
          }}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-night-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-rose-500/50 hover:text-rose-200 disabled:opacity-45"
        >
          <Eraser className="h-3.5 w-3.5" />
          <span>Hapus</span>
        </button>

        <button
          type="button"
          onClick={() => setShowGuide((prev) => !prev)}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-night-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-gold-400/50 hover:text-gold-400"
        >
          {showGuide ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              <span>Sembunyikan Panduan</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              <span>Tampilkan Panduan</span>
            </>
          )}
        </button>

        {strokePaths.length > 0 ? (
          <button
            type="button"
            onClick={handlePlayOrder}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-gold-400/45 bg-gold-500/10 px-3 py-1.5 text-xs font-semibold text-gold-400 transition hover:bg-gold-500/20"
          >
            {isPlayingOrder ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Hentikan Guratan</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Putar Urutan Guratan</span>
              </>
            )}
          </button>
        ) : (
          <div className="flex min-h-[38px] items-center justify-center rounded-xl border border-dashed border-slate-800 px-2 text-[11px] text-slate-500">
            Guratan belum tersedia
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={strokes.length === 0 || strokePaths.length === 0}
        onClick={handleCheckScore}
        className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-45"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>Cek Nilai Tulisan</span>
      </button>

      <button
        type="button"
        disabled={isSaving}
        onClick={handleFinishPractice}
        className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60"
      >
        <CheckCircle2 className="h-4 w-4" />
        <span>{isSaving ? "Menyimpan..." : "Selesai Latihan (+1)"}</span>
      </button>

      {isKanjiVgMode ? (
        <p className="text-center text-xs text-slate-400">
          Data guratan:{" "}
          <a
            href="https://kanjivg.tagaini.net/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-slate-600 underline-offset-2 transition hover:text-gold-400"
          >
            KanjiVG (Ulrich Apel)
          </a>{" "}
          ·{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/3.0/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-slate-600 underline-offset-2 transition hover:text-gold-400"
          >
            CC BY-SA 3.0
          </a>{" "}
          ·{" "}
          <a
            href="/credits"
            className="underline decoration-slate-600 underline-offset-2 transition hover:text-gold-400"
          >
            Lisensi Lengkap
          </a>
        </p>
      ) : null}
    </div>
  );
}

function drawLegacyStrokeOrderOverlay(
  ctx: CanvasRenderingContext2D,
  strokePaths: StrokePath[],
  state: { completedCount: number; currentProgress: number },
  width: number,
  height: number,
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 0; i < strokePaths.length; i += 1) {
    const stroke = strokePaths[i];
    if (!stroke || stroke.length < 2) continue;
    const isCompleted = i < state.completedCount;
    const isCurrent = i === state.completedCount;
    if (!isCompleted && !isCurrent) continue;

    ctx.strokeStyle = isCompleted
      ? "rgba(251, 191, 36, 0.45)"
      : "rgba(251, 191, 36, 0.95)";
    ctx.lineWidth = isCurrent ? 7 : 5;

    ctx.beginPath();
    const first = stroke[0];
    if (!first) continue;
    ctx.moveTo((first[0] / 100) * width, (first[1] / 100) * height);
    for (let j = 1; j < stroke.length; j += 1) {
      const pt = stroke[j];
      if (!pt) continue;
      ctx.lineTo((pt[0] / 100) * width, (pt[1] / 100) * height);
    }
    ctx.stroke();
  }

  ctx.restore();
}
