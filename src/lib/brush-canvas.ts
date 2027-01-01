import type { UserStrokeInput } from "@/lib/stroke-evaluator";

export interface BrushPoint {
  x: number;
  y: number;
  t: number;
  w: number;
}

export type BrushStroke = BrushPoint[];

export const BASE_BRUSH_WIDTH = 8.4;
export const MIN_BRUSH_WIDTH = 5.4;
export const MAX_BRUSH_WIDTH = 10.2;

export function toBrushCanvasPoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  canvasSize: number,
  prev: BrushPoint | null,
  now: number,
): BrushPoint {
  const x = ((clientX - rect.left) / Math.max(1, rect.width)) * canvasSize;
  const y = ((clientY - rect.top) / Math.max(1, rect.height)) * canvasSize;
  const clampedX = Math.max(0, Math.min(canvasSize, x));
  const clampedY = Math.max(0, Math.min(canvasSize, y));

  if (!prev) {
    return { x: clampedX, y: clampedY, t: now, w: BASE_BRUSH_WIDTH };
  }
  const dt = Math.max(4, now - prev.t);
  const dist = Math.hypot(clampedX - prev.x, clampedY - prev.y);
  const velocity = dist / dt;
  const targetW = Math.max(
    MIN_BRUSH_WIDTH,
    Math.min(MAX_BRUSH_WIDTH, MAX_BRUSH_WIDTH - velocity * 3.1),
  );
  const smoothW = prev.w * 0.65 + targetW * 0.35;
  return { x: clampedX, y: clampedY, t: now, w: smoothW };
}

export function drawBrushStroke(
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  options?: { color?: string },
) {
  if (stroke.length === 0) return;

  const color = options?.color ?? "#f8fafc";
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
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

export function drawBrushIncrementalSegment(
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  startIndex: number,
  dpr: number,
  color = "#f8fafc",
) {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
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
}

/**
 * Mengonversi coretan kanvas ke koordinat ternormalisasi `0..100`
 * (dibatasi <= 32 guratan dan <= 48 titik per guratan agar hemat payload & lolos Zod).
 */
export function toNormalizedUserStrokes(
  strokes: BrushStroke[],
  canvasWidth: number,
  canvasHeight: number,
  maxStrokes = 32,
  maxPointsPerStroke = 48,
): UserStrokeInput[] {
  const safeW = Math.max(1, canvasWidth);
  const safeH = Math.max(1, canvasHeight);

  return strokes.slice(0, maxStrokes).map((stroke) => {
    const picked =
      stroke.length <= maxPointsPerStroke
        ? stroke
        : Array.from({ length: maxPointsPerStroke }, (_, idx) => {
            const srcIdx = Math.round(
              (idx / (maxPointsPerStroke - 1)) * (stroke.length - 1),
            );
            return stroke[srcIdx] as BrushPoint;
          });

    return picked.map((pt) => ({
      x:
        Math.round(Math.max(0, Math.min(100, (pt.x / safeW) * 100)) * 100) /
        100,
      y:
        Math.round(Math.max(0, Math.min(100, (pt.y / safeH) * 100)) * 100) /
        100,
    }));
  });
}
