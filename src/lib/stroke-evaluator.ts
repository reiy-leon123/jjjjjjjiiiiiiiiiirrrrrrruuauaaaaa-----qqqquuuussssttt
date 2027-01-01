import type { LessonStrokeData, StrokePath } from "@/lib/srs";

export interface StrokePoint {
  x: number;
  y: number;
}

export type UserStrokeInput = StrokePoint[];

export type StrokeGrade = "perfect" | "good" | "miss";

export interface StrokeMatchDetail {
  refIndex: number;
  userIndex: number;
  similarity: number;
  isReversed: boolean;
}

export interface StrokeEvaluationResult {
  score: number;
  grade: StrokeGrade;
  sanityRejected: boolean;
  reason?: string;
  strokeCountExpected: number;
  strokeCountDrawn: number;
  tips: string[];
  weakRefIndices: number[];
  matches: StrokeMatchDetail[];
}

const RESAMPLE_POINTS = 16;
const MIN_NORM_SPAN = 12;
const BEZIER_STEPS = 12;
const MAX_ALLOWED_STROKES = 32;
const KVG_VIEWBOX = 109;

// Tokenizer SVG path yang menangani angka negatif menempel (mis. "8.62-0.25"),
// desimal tanpa nol depan (".5"), dan notasi ilmiah.
const SVG_TOKEN_RE = /[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g;

function isCommandToken(token: string): boolean {
  return token.length === 1 && /[a-zA-Z]/.test(token);
}

function appendUniquePoint(out: StrokePoint[], x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const last = out[out.length - 1];
  if (!last || Math.hypot(x - last.x, y - last.y) > 0.05) {
    out.push({ x, y });
  }
}

function sampleCubicBezier(
  out: StrokePoint[],
  p0: StrokePoint,
  p1: StrokePoint,
  p2: StrokePoint,
  p3: StrokePoint,
  steps = BEZIER_STEPS,
) {
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const mt = 1 - t;
    const x =
      mt * mt * mt * p0.x +
      3 * mt * mt * t * p1.x +
      3 * mt * t * t * p2.x +
      t * t * t * p3.x;
    const y =
      mt * mt * mt * p0.y +
      3 * mt * mt * t * p1.y +
      3 * mt * t * t * p2.y +
      t * t * t * p3.y;
    appendUniquePoint(out, x, y);
  }
}

function sampleQuadraticBezier(
  out: StrokePoint[],
  p0: StrokePoint,
  p1: StrokePoint,
  p2: StrokePoint,
  steps = BEZIER_STEPS,
) {
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const mt = 1 - t;
    const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
    const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
    appendUniquePoint(out, x, y);
  }
}

/**
 * Mengurai string SVG path KanjiVG (`0 0 109 109`) menjadi polyline titik-titik.
 * Mendukung perintah M/m, L/l, H/h, V/v, C/c, S/s, Q/q, T/t, Z/z serta koordinat implisit berulang.
 */
export function parseKanjiVgPathToPolyline(svgPath: string): StrokePoint[] {
  const tokens = svgPath.match(SVG_TOKEN_RE);
  if (!tokens || tokens.length === 0) return [];

  const points: StrokePoint[] = [];
  let i = 0;
  let cmd = "";
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;
  let lastCubicCtrl: StrokePoint | null = null;
  let lastQuadCtrl: StrokePoint | null = null;

  const readNum = (): number => {
    const raw = tokens[i];
    i += 1;
    return Number.parseFloat(raw ?? "0");
  };

  const hasNum = (): boolean => {
    const t = tokens[i];
    return t !== undefined && !isCommandToken(t);
  };

  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok !== undefined && isCommandToken(tok)) {
      cmd = tok;
      i += 1;
    } else if (!cmd) {
      break;
    }

    switch (cmd) {
      case "M":
      case "m": {
        if (!hasNum()) break;
        const x = readNum() + (cmd === "m" ? curX : 0);
        const y = readNum() + (cmd === "m" ? curY : 0);
        curX = x;
        curY = y;
        startX = x;
        startY = y;
        appendUniquePoint(points, curX, curY);
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        // Koordinat lanjutan setelah M/m diperlakukan sebagai L/l
        cmd = cmd === "m" ? "l" : "L";
        break;
      }
      case "L":
      case "l": {
        if (!hasNum()) break;
        const x = readNum() + (cmd === "l" ? curX : 0);
        const y = readNum() + (cmd === "l" ? curY : 0);
        curX = x;
        curY = y;
        appendUniquePoint(points, curX, curY);
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        break;
      }
      case "H":
      case "h": {
        if (!hasNum()) break;
        const x = readNum() + (cmd === "h" ? curX : 0);
        curX = x;
        appendUniquePoint(points, curX, curY);
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        break;
      }
      case "V":
      case "v": {
        if (!hasNum()) break;
        const y = readNum() + (cmd === "v" ? curY : 0);
        curY = y;
        appendUniquePoint(points, curX, curY);
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        break;
      }
      case "C":
      case "c": {
        if (!hasNum()) break;
        const rel = cmd === "c";
        const x1 = readNum() + (rel ? curX : 0);
        const y1 = readNum() + (rel ? curY : 0);
        const x2 = readNum() + (rel ? curX : 0);
        const y2 = readNum() + (rel ? curY : 0);
        const x = readNum() + (rel ? curX : 0);
        const y = readNum() + (rel ? curY : 0);
        sampleCubicBezier(
          points,
          { x: curX, y: curY },
          { x: x1, y: y1 },
          { x: x2, y: y2 },
          { x, y },
        );
        lastCubicCtrl = { x: x2, y: y2 };
        lastQuadCtrl = null;
        curX = x;
        curY = y;
        break;
      }
      case "S":
      case "s": {
        if (!hasNum()) break;
        const rel = cmd === "s";
        const x1: number = lastCubicCtrl ? 2 * curX - lastCubicCtrl.x : curX;
        const y1: number = lastCubicCtrl ? 2 * curY - lastCubicCtrl.y : curY;
        const x2 = readNum() + (rel ? curX : 0);
        const y2 = readNum() + (rel ? curY : 0);
        const x = readNum() + (rel ? curX : 0);
        const y = readNum() + (rel ? curY : 0);
        sampleCubicBezier(
          points,
          { x: curX, y: curY },
          { x: x1, y: y1 },
          { x: x2, y: y2 },
          { x, y },
        );
        lastCubicCtrl = { x: x2, y: y2 };
        lastQuadCtrl = null;
        curX = x;
        curY = y;
        break;
      }
      case "Q":
      case "q": {
        if (!hasNum()) break;
        const rel = cmd === "q";
        const x1 = readNum() + (rel ? curX : 0);
        const y1 = readNum() + (rel ? curY : 0);
        const x = readNum() + (rel ? curX : 0);
        const y = readNum() + (rel ? curY : 0);
        sampleQuadraticBezier(
          points,
          { x: curX, y: curY },
          { x: x1, y: y1 },
          { x, y },
        );
        lastQuadCtrl = { x: x1, y: y1 };
        lastCubicCtrl = null;
        curX = x;
        curY = y;
        break;
      }
      case "T":
      case "t": {
        if (!hasNum()) break;
        const rel = cmd === "t";
        const x1: number = lastQuadCtrl ? 2 * curX - lastQuadCtrl.x : curX;
        const y1: number = lastQuadCtrl ? 2 * curY - lastQuadCtrl.y : curY;
        const x = readNum() + (rel ? curX : 0);
        const y = readNum() + (rel ? curY : 0);
        sampleQuadraticBezier(
          points,
          { x: curX, y: curY },
          { x: x1, y: y1 },
          { x, y },
        );
        lastQuadCtrl = { x: x1, y: y1 };
        lastCubicCtrl = null;
        curX = x;
        curY = y;
        break;
      }
      case "Z":
      case "z": {
        curX = startX;
        curY = startY;
        appendUniquePoint(points, curX, curY);
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        cmd = "";
        break;
      }
      default: {
        cmd = "";
        break;
      }
    }
  }

  return points;
}

function polylineLength(pts: StrokePoint[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] as StrokePoint;
    const b = pts[i] as StrokePoint;
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

/**
 * Mengambil ulang N titik berjarak seragam sepanjang busur polyline.
 */
export function resampleStroke(
  rawPoints: StrokePoint[],
  count = RESAMPLE_POINTS,
): StrokePoint[] {
  if (rawPoints.length === 0) return [];
  const first = rawPoints[0] as StrokePoint;
  if (rawPoints.length === 1) {
    return Array.from({ length: count }, () => ({ x: first.x, y: first.y }));
  }

  const totalLen = polylineLength(rawPoints);
  if (totalLen <= 1e-6) {
    return Array.from({ length: count }, () => ({ x: first.x, y: first.y }));
  }

  const step = totalLen / (count - 1);
  const resampled: StrokePoint[] = [{ x: first.x, y: first.y }];
  let accum = 0;
  let prev = first;
  let srcIdx = 1;

  while (resampled.length < count - 1 && srcIdx < rawPoints.length) {
    const curr = rawPoints[srcIdx] as StrokePoint;
    const segLen = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    if (accum + segLen >= step && segLen > 1e-9) {
      const ratio = (step - accum) / segLen;
      const nx = prev.x + (curr.x - prev.x) * ratio;
      const ny = prev.y + (curr.y - prev.y) * ratio;
      const nextPt = { x: nx, y: ny };
      resampled.push(nextPt);
      prev = nextPt;
      accum = 0;
    } else {
      accum += segLen;
      prev = curr;
      srcIdx += 1;
    }
  }

  const last = rawPoints[rawPoints.length - 1] as StrokePoint;
  while (resampled.length < count) {
    resampled.push({ x: last.x, y: last.y });
  }
  return resampled;
}

function normalizeStrokesPreservingAspect(
  strokes: StrokePoint[][],
  minSpan = MIN_NORM_SPAN,
): StrokePoint[][] {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const stroke of strokes) {
    for (const pt of stroke) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  if (!Number.isFinite(minX)) return strokes;

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const span = Math.max(spanX, spanY, minSpan);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return strokes.map((stroke) =>
    stroke.map((pt) => ({
      x: 0.5 + (pt.x - cx) / span,
      y: 0.5 + (pt.y - cy) / span,
    })),
  );
}

/**
 * Mengonversi data referensi KanjiVG (SVG path) atau polyline lama `[x, y][]`
 * ke skala `0..100` dan mengembalikan polyline ter-resample.
 */
export function normalizeReferenceStrokes(
  strokes: LessonStrokeData | ReadonlyArray<string | StrokePath>,
): StrokePoint[][] {
  const polylines: StrokePoint[][] = [];
  for (const entry of strokes) {
    if (typeof entry === "string") {
      const parsed = parseKanjiVgPathToPolyline(entry).map((pt) => ({
        x: (pt.x / KVG_VIEWBOX) * 100,
        y: (pt.y / KVG_VIEWBOX) * 100,
      }));
      if (parsed.length > 0) polylines.push(parsed);
    } else if (Array.isArray(entry)) {
      const parsed = entry
        .filter((pair) => Array.isArray(pair) && pair.length >= 2)
        .map((pair) => ({
          x: Number(pair[0]),
          y: Number(pair[1]),
        }))
        .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
      if (parsed.length > 0) polylines.push(parsed);
    }
  }
  return polylines;
}

function strokeDirectionVector(pts: StrokePoint[]): StrokePoint {
  const start = pts[0] as StrokePoint;
  const end = pts[pts.length - 1] as StrokePoint;
  return { x: end.x - start.x, y: end.y - start.y };
}

function cosineSimilarity(a: StrokePoint, b: StrokePoint): number {
  const magA = Math.hypot(a.x, a.y);
  const magB = Math.hypot(b.x, b.y);
  if (magA < 1e-4 || magB < 1e-4) return 1;
  return Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (magA * magB)));
}

function computeOrientedSimilarity(
  refPts: StrokePoint[],
  userPts: StrokePoint[],
): number {
  const n = Math.min(refPts.length, userPts.length);
  if (n === 0) return 0;

  let distSum = 0;
  for (let i = 0; i < n; i += 1) {
    const r = refPts[i] as StrokePoint;
    const u = userPts[i] as StrokePoint;
    distSum += Math.hypot(r.x - u.x, r.y - u.y);
  }
  const avgDist = distSum / n;
  // Kurva peluruhan lembut agar tulisan tangan alami tetap mendapat skor tinggi
  const shapeSim = Math.exp(-avgDist * 2.55);

  // Keselarasan arah vektor menyeluruh & segmen lokal
  const dirGlobal = cosineSimilarity(
    strokeDirectionVector(refPts),
    strokeDirectionVector(userPts),
  );

  let segCosSum = 0;
  let segCount = 0;
  const step = Math.max(1, Math.floor((n - 1) / 4));
  for (let i = 0; i + step < n; i += step) {
    const r0 = refPts[i] as StrokePoint;
    const r1 = refPts[i + step] as StrokePoint;
    const u0 = userPts[i] as StrokePoint;
    const u1 = userPts[i + step] as StrokePoint;
    segCosSum += cosineSimilarity(
      { x: r1.x - r0.x, y: r1.y - r0.y },
      { x: u1.x - u0.x, y: u1.y - u0.y },
    );
    segCount += 1;
  }
  const dirLocal = segCount > 0 ? segCosSum / segCount : dirGlobal;
  const dirSim = Math.max(0, (dirGlobal * 0.5 + dirLocal * 0.5 + 1) / 2);

  return shapeSim * 0.72 + dirSim * 0.28;
}

function describeStrokeDirection(pts: StrokePoint[]): string {
  const start = pts[0] as StrokePoint;
  const end = pts[pts.length - 1] as StrokePoint;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.hypot(dx, dy) < 0.08) {
    return "mengikuti bentuk lengkung panduan";
  }
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angleDeg >= -25 && angleDeg <= 25) return "dari kiri ke kanan";
  if (angleDeg > 25 && angleDeg < 65)
    return "miring dari kiri atas ke kanan bawah";
  if (angleDeg >= 65 && angleDeg <= 115) return "dari atas ke bawah";
  if (angleDeg > 115 && angleDeg < 155)
    return "miring dari kanan atas ke kiri bawah";
  if (angleDeg >= 155 || angleDeg <= -155) return "dari kanan ke kiri";
  if (angleDeg > -155 && angleDeg < -115)
    return "miring dari kanan bawah ke kiri atas";
  if (angleDeg >= -115 && angleDeg <= -65) return "dari bawah ke atas";
  return "miring dari kiri bawah ke kanan atas";
}

function matchOptimalPairs(
  simMatrix: number[][],
  revMatrix: boolean[][],
  refCount: number,
  userCount: number,
): StrokeMatchDetail[] {
  const matchCount = Math.min(refCount, userCount);
  if (matchCount === 0) return [];

  // Inisialisasi greedy berurutan berdasarkan kemiripan tertinggi
  const candidates: Array<{ r: number; u: number; s: number }> = [];
  for (let r = 0; r < refCount; r += 1) {
    for (let u = 0; u < userCount; u += 1) {
      candidates.push({ r, u, s: simMatrix[r]?.[u] ?? 0 });
    }
  }
  candidates.sort((a, b) => b.s - a.s);

  const usedRef = new Set<number>();
  const usedUser = new Set<number>();
  const pairs: Array<{ r: number; u: number }> = [];

  for (const c of candidates) {
    if (usedRef.has(c.r) || usedUser.has(c.u)) continue;
    usedRef.add(c.r);
    usedUser.add(c.u);
    pairs.push({ r: c.r, u: c.u });
    if (pairs.length >= matchCount) break;
  }

  // Perbaikan 2-opt agar pasangan optimal lokal tidak terjebak greedy
  let improved = true;
  let guard = 0;
  while (improved && guard < 12) {
    improved = false;
    guard += 1;
    for (let i = 0; i < pairs.length; i += 1) {
      for (let j = i + 1; j < pairs.length; j += 1) {
        const pi = pairs[i] as { r: number; u: number };
        const pj = pairs[j] as { r: number; u: number };
        const curScore =
          (simMatrix[pi.r]?.[pi.u] ?? 0) + (simMatrix[pj.r]?.[pj.u] ?? 0);
        const swapScore =
          (simMatrix[pi.r]?.[pj.u] ?? 0) + (simMatrix[pj.r]?.[pi.u] ?? 0);
        if (swapScore > curScore + 1e-6) {
          const tmpU = pi.u;
          pi.u = pj.u;
          pj.u = tmpU;
          improved = true;
        }
      }
    }
  }

  return pairs
    .sort((a, b) => a.r - b.r)
    .map((p) => ({
      refIndex: p.r,
      userIndex: p.u,
      similarity: simMatrix[p.r]?.[p.u] ?? 0,
      isReversed: revMatrix[p.r]?.[p.u] ?? false,
    }));
}

function computeOrderScore(matches: StrokeMatchDetail[]): number {
  if (matches.length <= 1) return 1;
  const sorted = [...matches].sort((a, b) => a.refIndex - b.refIndex);
  let totalPairs = 0;
  let concordant = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      totalPairs += 1;
      const a = sorted[i] as StrokeMatchDetail;
      const b = sorted[j] as StrokeMatchDetail;
      if (a.userIndex < b.userIndex) concordant += 1;
    }
  }
  return totalPairs > 0 ? concordant / totalPairs : 1;
}

function scoreToGrade(score: number): StrokeGrade {
  if (score >= 80) return "perfect";
  if (score >= 55) return "good";
  return "miss";
}

/**
 * Menilai goresan tulisan tangan terhadap referensi KanjiVG secara deterministik.
 * - Toleran terhadap posisi/skala (rasio aspek terjaga).
 * - Bobot 75% bentuk & arah + 25% urutan guratan.
 * - Toleransi ±1 guratan untuk Kanji >= 6 guratan.
 * - Sanity guard anti-coret asal.
 */
export function evaluateHandwritingStrokes(
  userStrokes: ReadonlyArray<UserStrokeInput>,
  referenceStrokes: LessonStrokeData | ReadonlyArray<string | StrokePath>,
): StrokeEvaluationResult {
  const refPolylines = normalizeReferenceStrokes(referenceStrokes);
  const refCount = refPolylines.length;
  const cleanUser = userStrokes
    .map((stroke) =>
      stroke.filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y)),
    )
    .filter((stroke) => stroke.length > 0);
  const userCount = cleanUser.length;

  if (refCount === 0) {
    return {
      score: 0,
      grade: "miss",
      sanityRejected: true,
      reason: "Data referensi guratan huruf ini belum tersedia.",
      strokeCountExpected: 0,
      strokeCountDrawn: userCount,
      tips: ["Data guratan belum tersedia untuk huruf ini."],
      weakRefIndices: [],
      matches: [],
    };
  }

  if (userCount === 0) {
    return {
      score: 0,
      grade: "miss",
      sanityRejected: true,
      reason: "Belum ada coretan di kanvas.",
      strokeCountExpected: refCount,
      strokeCountDrawn: 0,
      tips: ["Goreskan huruf mengikuti jumlah guratan yang ditampilkan."],
      weakRefIndices: refPolylines.map((_, idx) => idx),
      matches: [],
    };
  }

  const maxAllowed = Math.min(
    MAX_ALLOWED_STROKES,
    Math.max(2 * refCount + 4, 8),
  );
  if (userCount > maxAllowed) {
    return {
      score: 0,
      grade: "miss",
      sanityRejected: true,
      reason: "Terlalu banyak coretan acak.",
      strokeCountExpected: refCount,
      strokeCountDrawn: userCount,
      tips: [
        `Huruf ini hanya memiliki ${refCount} guratan. Hapus dan coba tulis lebih tenang.`,
      ],
      weakRefIndices: refPolylines.map((_, idx) => idx),
      matches: [],
    };
  }

  const refTotalLen = refPolylines.reduce(
    (sum, s) => sum + polylineLength(s),
    0,
  );
  const userTotalLen = cleanUser.reduce((sum, s) => sum + polylineLength(s), 0);

  if (userTotalLen < 4) {
    return {
      score: 0,
      grade: "miss",
      sanityRejected: true,
      reason: "Goresan terlalu pendek (sekadar titik).",
      strokeCountExpected: refCount,
      strokeCountDrawn: userCount,
      tips: ["Tarik garis kuas dengan lebih jelas agar bentuk huruf terbaca."],
      weakRefIndices: refPolylines.map((_, idx) => idx),
      matches: [],
    };
  }

  if (refTotalLen > 0) {
    if (userTotalLen > refTotalLen * 3.2) {
      return {
        score: 0,
        grade: "miss",
        sanityRejected: true,
        reason: "Coretan terdeteksi acak/berlebihan.",
        strokeCountExpected: refCount,
        strokeCountDrawn: userCount,
        tips: ["Hindari mencoret berulang. Gambar satu garis per guratan."],
        weakRefIndices: refPolylines.map((_, idx) => idx),
        matches: [],
      };
    }
    if (refCount >= 2 && userTotalLen < refTotalLen * 0.22) {
      return {
        score: 0,
        grade: "miss",
        sanityRejected: true,
        reason: "Goresan terlalu kecil atau belum selesai.",
        strokeCountExpected: refCount,
        strokeCountDrawn: userCount,
        tips: [
          `Huruf ini terdiri dari ${refCount} guratan. Lengkapi seluruh bentuk huruf.`,
        ],
        weakRefIndices: refPolylines.map((_, idx) => idx),
        matches: [],
      };
    }
  }

  const normRef = normalizeStrokesPreservingAspect(
    refPolylines.map((s) => resampleStroke(s, RESAMPLE_POINTS)),
  );
  const normUser = normalizeStrokesPreservingAspect(
    cleanUser.map((s) => resampleStroke(s, RESAMPLE_POINTS)),
  );

  const simMatrix: number[][] = [];
  const revMatrix: boolean[][] = [];
  for (let r = 0; r < refCount; r += 1) {
    const rPts = normRef[r] as StrokePoint[];
    const rowSim: number[] = [];
    const rowRev: boolean[] = [];
    for (let u = 0; u < userCount; u += 1) {
      const uPts = normUser[u] as StrokePoint[];
      const uRev = [...uPts].reverse();
      const simFwd = computeOrientedSimilarity(rPts, uPts);
      const simRev = computeOrientedSimilarity(rPts, uRev);
      if (simRev > simFwd * 1.15 && simRev >= 0.45) {
        // Penalti moderat saat arah terbalik (tidak langsung 0)
        rowSim.push(simRev * 0.72);
        rowRev.push(true);
      } else {
        rowSim.push(simFwd);
        rowRev.push(false);
      }
    }
    simMatrix.push(rowSim);
    revMatrix.push(rowRev);
  }

  const matches = matchOptimalPairs(simMatrix, revMatrix, refCount, userCount);
  const matchedSum = matches.reduce((sum, m) => sum + m.similarity, 0);
  const avgShape = matchedSum / Math.max(1, Math.min(refCount, userCount));
  const orderScore = computeOrderScore(matches);

  // 75% bentuk & arah + 25% urutan guratan
  const rawPercent = (avgShape * 0.75 + orderScore * 0.25) * 100;

  const diff = Math.abs(userCount - refCount);
  let countPenalty = 0;
  if (diff > 0) {
    if (refCount >= 6) {
      // Toleransi ±1 guratan untuk Kanji kompleks
      countPenalty = diff === 1 ? 6 : 6 + (diff - 1) * 14;
    } else {
      countPenalty = diff * 18;
    }
  }

  const score = Math.max(
    0,
    Math.min(100, Math.round(rawPercent - countPenalty)),
  );
  const grade = scoreToGrade(score);

  const matchedRefIndices = new Set(matches.map((m) => m.refIndex));
  const weakRefIndices: number[] = [];
  for (let r = 0; r < refCount; r += 1) {
    if (!matchedRefIndices.has(r)) {
      weakRefIndices.push(r);
    }
  }
  for (const m of matches) {
    if (m.isReversed || m.similarity < 0.62) {
      weakRefIndices.push(m.refIndex);
    }
  }
  weakRefIndices.sort((a, b) => a - b);

  const tips: string[] = [];
  const reversedMatch = matches.find((m) => m.isReversed);
  if (reversedMatch) {
    const refPts = normRef[reversedMatch.refIndex] as StrokePoint[];
    tips.push(
      `Guratan ke-${reversedMatch.refIndex + 1} idealnya ditarik ${describeStrokeDirection(refPts)}.`,
    );
  }

  if (userCount < refCount) {
    tips.push(
      `Kurang ${refCount - userCount} guratan (terbaca ${userCount}/${refCount}).`,
    );
  } else if (userCount > refCount) {
    tips.push(
      `Ada ${userCount - refCount} guratan berlebih (ideal ${refCount} guratan).`,
    );
  }

  if (tips.length < 2 && orderScore < 0.85 && matches.length >= 2) {
    tips.push("Coba perhatikan kembali urutan guratan dari awal hingga akhir.");
  }

  if (tips.length === 0) {
    if (grade === "perfect") {
      tips.push("Mantap! Bentuk dan urutan guratan sangat rapi.");
    } else if (grade === "good") {
      tips.push(
        "Cukup rapi! Sedikit lebih dekat ke siluet panduan akan jadi Sempurna.",
      );
    } else {
      tips.push(
        "Bentuk huruf masih meleset. Perhatikan animasi koreksi urutan guratan.",
      );
    }
  }

  return {
    score,
    grade,
    sanityRejected: false,
    strokeCountExpected: refCount,
    strokeCountDrawn: userCount,
    tips: tips.slice(0, 3),
    weakRefIndices,
    matches,
  };
}

/**
 * Menghitung batas waktu menulis huruf untuk pemicu Jurus:
 * 25 detik (Hiragana/Kanji sederhana) hingga 35 detik (Kanji kompleks).
 */
export function getSkillWritingTimeLimitSec(strokeCount: number): number {
  const safeCount = Number.isFinite(strokeCount) ? Math.max(1, strokeCount) : 1;
  return Math.max(25, Math.min(35, Math.round(22 + safeCount * 1.2)));
}
