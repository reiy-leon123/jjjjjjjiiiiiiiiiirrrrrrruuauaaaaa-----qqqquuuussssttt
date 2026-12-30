"use client";

import {
  CheckCircle2,
  Eraser,
  Eye,
  EyeOff,
  Play,
  Square,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  isSvgStrokePath,
  type LessonStrokeData,
  type StrokePath,
} from "@/lib/srs";

interface WritingCanvasProps {
  symbol: string;
  strokePaths: LessonStrokeData;
  practiceCount: number;
  isSaving: boolean;
  onCompletePractice: () => void;
}

interface BrushPoint {
  x: number;
  y: number;
  t: number;
  w: number;
}

type BrushStroke = BrushPoint[];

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
const BASE_BRUSH_WIDTH = 8.4;
const MIN_BRUSH_WIDTH = 5.4;
const MAX_BRUSH_WIDTH = 10.2;

function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - (-2 * clamped + 2) ** 3 / 2;
}

function drawBrushStroke(ctx: CanvasRenderingContext2D, stroke: BrushStroke) {
  if (stroke.length === 0) return;

  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = "#f8fafc";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const first = stroke[0];
  if (!first) return;

  if (stroke.length === 1) {
    ctx.beginPath();
    ctx.arc(first.x, first.y, first.w / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (stroke.length === 2) {
    const second = stroke[1] as BrushPoint;
    ctx.beginPath();
    ctx.lineWidth = (first.w + second.w) / 2;
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(second.x, second.y);
    ctx.stroke();
    return;
  }

  // Gambar tiap segmen memakai kurva kuadratik midpoint agar garis terasa halus seperti kuas
  for (let i = 1; i < stroke.length - 1; i += 1) {
    const p0 = stroke[i - 1] as BrushPoint;
    const p1 = stroke[i] as BrushPoint;
    const p2 = stroke[i + 1] as BrushPoint;

    const startX = i === 1 ? p0.x : (p0.x + p1.x) / 2;
    const startY = i === 1 ? p0.y : (p0.y + p1.y) / 2;
    const endX = (p1.x + p2.x) / 2;
    const endY = (p1.y + p2.y) / 2;

    ctx.beginPath();
    ctx.lineWidth = p1.w;
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(p1.x, p1.y, endX, endY);
    ctx.stroke();
  }

  const prev = stroke[stroke.length - 2] as BrushPoint;
  const last = stroke[stroke.length - 1] as BrushPoint;
  ctx.beginPath();
  ctx.lineWidth = (prev.w + last.w) / 2;
  ctx.moveTo((prev.x + last.x) / 2, (prev.y + last.y) / 2);
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

export function WritingCanvas({
  symbol,
  strokePaths,
  practiceCount,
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
    const x =
      ((clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_CSS_SIZE;
    const y =
      ((clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_CSS_SIZE;
    const clampedX = Math.max(0, Math.min(CANVAS_CSS_SIZE, x));
    const clampedY = Math.max(0, Math.min(CANVAS_CSS_SIZE, y));

    if (!prev) {
      return { x: clampedX, y: clampedY, t: now, w: BASE_BRUSH_WIDTH };
    }
    const dt = Math.max(4, now - prev.t);
    const dist = Math.hypot(clampedX - prev.x, clampedY - prev.y);
    const velocity = dist / dt; // px/ms
    const targetW = Math.max(
      MIN_BRUSH_WIDTH,
      Math.min(MAX_BRUSH_WIDTH, MAX_BRUSH_WIDTH - velocity * 3.1),
    );
    const smoothW = prev.w * 0.65 + targetW * 0.35;
    return { x: clampedX, y: clampedY, t: now, w: smoothW };
  }

  const drawIncrementalSegment = useCallback(
    (stroke: BrushStroke, startIndex: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#f8fafc";
      ctx.strokeStyle = "#f8fafc";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (stroke.length === 1) {
        const pt = stroke[0];
        if (pt) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.w / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      const from = Math.max(1, startIndex);
      for (let i = from; i < stroke.length; i += 1) {
        const prev = stroke[i - 1] as BrushPoint;
        const curr = stroke[i] as BrushPoint;
        ctx.beginPath();
        ctx.lineWidth = (prev.w + curr.w) / 2;
        if (i >= 2) {
          const p0 = stroke[i - 2] as BrushPoint;
          ctx.moveTo((p0.x + prev.x) / 2, (p0.y + prev.y) / 2);
          ctx.quadraticCurveTo(
            prev.x,
            prev.y,
            (prev.x + curr.x) / 2,
            (prev.y + curr.y) / 2,
          );
        } else {
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
        }
        ctx.stroke();
      }
      ctx.restore();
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

  function handleFinishPractice() {
    if (strokes.length === 0) {
      setHintMessage(
        "Goreskan huruf di kanvas dulu sebelum menyelesaikan latihan.",
      );
      return;
    }
    setHintMessage(null);
    onCompletePractice();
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

          {/* Siluet panduan kaligrafi KanjiVG */}
          {isKanjiVgMode && showGuide
            ? svgPaths.map((d) => (
                <path
                  key={`guide-${symbol}-${d}`}
                  d={d}
                  fill="none"
                  stroke="rgba(226, 232, 240, 0.22)"
                  strokeWidth={6.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))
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
