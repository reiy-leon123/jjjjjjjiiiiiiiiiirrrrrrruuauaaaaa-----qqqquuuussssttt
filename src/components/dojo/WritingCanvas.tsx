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
import { useCallback, useEffect, useRef, useState } from "react";
import type { LessonStrokeData, StrokePath, StrokePoint } from "@/lib/srs";

interface WritingCanvasProps {
  symbol: string;
  strokePaths: LessonStrokeData;
  practiceCount: number;
  isSaving: boolean;
  onCompletePractice: () => void;
}

const STROKE_DURATION_MS = 650;
const STROKE_GAP_MS = 180;
const CANVAS_CSS_SIZE = 260;

export function WritingCanvas({
  symbol,
  strokePaths,
  practiceCount,
  isSaving,
  onCompletePractice,
}: WritingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const drawingRef = useRef(false);

  const [strokes, setStrokes] = useState<StrokePath[]>([]);
  const [activeStroke, setActiveStroke] = useState<StrokePath | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [isPlayingOrder, setIsPlayingOrder] = useState(false);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [animationState, setAnimationState] = useState<{
    completedCount: number;
    currentProgress: number;
  } | null>(null);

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
    setActiveStroke(null);
    setHintMessage(null);
    stopAnimation();
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [symbol, stopAnimation]);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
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

    // Latar gelap + garis bantu kuadran 2x2
    ctx.fillStyle = "#090d1c";
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
    ctx.restore();

    // Watermark huruf tipis sebagai panduan menjiplak
    if (showGuide) {
      ctx.save();
      ctx.fillStyle = "rgba(226, 232, 240, 0.16)";
      ctx.font = `700 ${Math.round(width * 0.72)}px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(symbol, width / 2, height / 2 + 4);
      ctx.restore();
    }

    // Animasi urutan guratan jika aktif
    if (animationState && strokePaths.length > 0) {
      drawStrokeOrderOverlay(ctx, strokePaths, animationState, width, height);
    }

    // Guratan user
    ctx.save();
    ctx.strokeStyle = "#f8fafc";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 8;

    const allUserStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
    for (const stroke of allUserStrokes) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      const first = stroke[0];
      if (!first) continue;
      ctx.moveTo((first[0] / 100) * width, (first[1] / 100) * height);
      if (stroke.length === 1) {
        ctx.lineTo(
          (first[0] / 100) * width + 0.1,
          (first[1] / 100) * height + 0.1,
        );
      } else {
        for (let i = 1; i < stroke.length; i += 1) {
          const pt = stroke[i];
          if (!pt) continue;
          ctx.lineTo((pt[0] / 100) * width, (pt[1] / 100) * height);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }, [activeStroke, animationState, showGuide, strokePaths, strokes, symbol]);

  useEffect(() => {
    drawFrame();
  }, [drawFrame]);

  function getNormalizedPoint(
    event: React.PointerEvent<HTMLCanvasElement>,
  ): StrokePoint {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    return [Math.max(0, Math.min(100, x)), Math.max(0, Math.min(100, y))];
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (isPlayingOrder) stopAnimation();
    setHintMessage(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    setActiveStroke([getNormalizedPoint(event)]);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const point = getNormalizedPoint(event);
    setActiveStroke((prev) => (prev ? [...prev, point] : [point]));
  }

  function finalizeStroke() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setActiveStroke((current) => {
      if (current && current.length > 0) {
        setStrokes((prev) => [...prev, current]);
      }
      return null;
    });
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
      const progress = Math.min(1, inStep / STROKE_DURATION_MS);
      setAnimationState({ completedCount: idx, currentProgress: progress });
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

      <div className="relative aspect-square w-full max-w-[260px] overflow-hidden rounded-2xl border border-slate-700/90 shadow-inner shadow-black/50">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Kanvas latihan menulis huruf ${symbol}`}
          style={{ touchAction: "none" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finalizeStroke}
          onPointerCancel={finalizeStroke}
          className="h-full w-full cursor-crosshair select-none"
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
    </div>
  );
}

function drawPartialStroke(
  ctx: CanvasRenderingContext2D,
  stroke: StrokePath,
  progress: number,
  width: number,
  height: number,
): { endX: number; endY: number; angle: number } | null {
  if (stroke.length < 2) return null;

  const lengths: number[] = [];
  let totalLen = 0;
  for (let i = 1; i < stroke.length; i += 1) {
    const a = stroke[i - 1] as StrokePoint;
    const b = stroke[i] as StrokePoint;
    const dx = ((b[0] - a[0]) / 100) * width;
    const dy = ((b[1] - a[1]) / 100) * height;
    const segLen = Math.hypot(dx, dy);
    lengths.push(segLen);
    totalLen += segLen;
  }
  if (totalLen === 0) return null;

  const targetLen = totalLen * Math.max(0, Math.min(1, progress));
  let walked = 0;
  const start = stroke[0] as StrokePoint;
  let endX = (start[0] / 100) * width;
  let endY = (start[1] / 100) * height;
  let angle = 0;

  ctx.beginPath();
  ctx.moveTo(endX, endY);

  for (let i = 1; i < stroke.length; i += 1) {
    const a = stroke[i - 1] as StrokePoint;
    const b = stroke[i] as StrokePoint;
    const segLen = lengths[i - 1] ?? 0;
    const ax = (a[0] / 100) * width;
    const ay = (a[1] / 100) * height;
    const bx = (b[0] / 100) * width;
    const by = (b[1] / 100) * height;

    if (walked + segLen <= targetLen) {
      ctx.lineTo(bx, by);
      endX = bx;
      endY = by;
      angle = Math.atan2(by - ay, bx - ax);
      walked += segLen;
    } else {
      const remain = targetLen - walked;
      const ratio = segLen > 0 ? remain / segLen : 0;
      endX = ax + (bx - ax) * ratio;
      endY = ay + (by - ay) * ratio;
      angle = Math.atan2(by - ay, bx - ax);
      ctx.lineTo(endX, endY);
      break;
    }
  }

  ctx.stroke();
  return { endX, endY, angle };
}

function drawStrokeOrderOverlay(
  ctx: CanvasRenderingContext2D,
  strokePaths: LessonStrokeData,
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

    const tip = drawPartialStroke(
      ctx,
      stroke,
      isCompleted ? 1 : state.currentProgress,
      width,
      height,
    );

    const startPt = stroke[0];
    if (startPt) {
      const sx = (startPt[0] / 100) * width;
      const sy = (startPt[1] / 100) * height;
      ctx.fillStyle = isCurrent ? "#f59e0b" : "rgba(245, 158, 11, 0.7)";
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0b1022";
      ctx.font = "700 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), sx, sy + 0.5);
    }

    if (isCurrent && tip) {
      ctx.save();
      ctx.translate(tip.endX, tip.endY);
      ctx.rotate(tip.angle);
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-5, -4.5);
      ctx.lineTo(-5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}
