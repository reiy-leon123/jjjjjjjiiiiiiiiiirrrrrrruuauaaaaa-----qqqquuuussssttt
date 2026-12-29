export type StrokePoint = [number, number];
export type StrokePath = StrokePoint[];
/** String = SVG path KanjiVG (viewBox 0..109), StrokePath = polyline lama (0..100). */
export type StrokeEntry = string | StrokePath;
export type LessonStrokeData = StrokeEntry[];

export function isSvgStrokePath(entry: StrokeEntry): entry is string {
  return typeof entry === "string";
}

export type SrsBucket = "weak_due" | "dojo_learning" | "unseen" | "review_pool";

export type GrimoireGroup = "weak" | "learning" | "mastered";

export interface SrsQuestionCandidate {
  id: string;
  lessonId: string | null;
}

export interface SrsHistoryRecord {
  questionId: string;
  correctCount: number;
  wrongCount: number;
  masteryScore: number;
  nextReviewAt: number;
}

export const SRS_BUCKET_WEIGHTS = {
  weak_due: 0.5,
  dojo_learning: 0.3,
  unseen: 0.2,
} as const;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(0.999999, value));
}

function pickRandom<T>(items: T[], rng: () => number): T {
  const index = Math.min(
    items.length - 1,
    Math.floor(clamp01(rng()) * items.length),
  );
  return items[index] as T;
}

export interface SelectWeightedQuestionInput<T extends SrsQuestionCandidate> {
  candidates: T[];
  historyMap: ReadonlyMap<string, SrsHistoryRecord>;
  learningLessonIds: ReadonlySet<string>;
  excludeIds?: ReadonlySet<string>;
  nowMs: number;
  rng?: () => number;
}

export interface SelectWeightedQuestionResult<T extends SrsQuestionCandidate> {
  question: T;
  bucket: SrsBucket;
}

export function selectWeightedQuestion<T extends SrsQuestionCandidate>({
  candidates,
  historyMap,
  learningLessonIds,
  excludeIds,
  nowMs,
  rng = Math.random,
}: SelectWeightedQuestionInput<T>): SelectWeightedQuestionResult<T> | null {
  if (candidates.length === 0) return null;

  const nonExcluded =
    excludeIds && excludeIds.size > 0
      ? candidates.filter((q) => !excludeIds.has(q.id))
      : candidates;
  const pool = nonExcluded.length > 0 ? nonExcluded : candidates;

  const weakDue: T[] = [];
  const dojoLearning: T[] = [];
  const unseen: T[] = [];
  const reviewPool: T[] = [];

  for (const question of pool) {
    const history = historyMap.get(question.id);
    if (
      history !== undefined &&
      (history.wrongCount > history.correctCount ||
        history.nextReviewAt <= nowMs)
    ) {
      weakDue.push(question);
    } else if (
      question.lessonId !== null &&
      learningLessonIds.has(question.lessonId)
    ) {
      dojoLearning.push(question);
    } else if (history === undefined) {
      unseen.push(question);
    } else {
      reviewPool.push(question);
    }
  }

  const weightedBuckets: Array<{
    bucket: Exclude<SrsBucket, "review_pool">;
    weight: number;
    items: T[];
  }> = (
    [
      {
        bucket: "weak_due",
        weight: SRS_BUCKET_WEIGHTS.weak_due,
        items: weakDue,
      },
      {
        bucket: "dojo_learning",
        weight: SRS_BUCKET_WEIGHTS.dojo_learning,
        items: dojoLearning,
      },
      { bucket: "unseen", weight: SRS_BUCKET_WEIGHTS.unseen, items: unseen },
    ] as const
  ).filter((entry) => entry.items.length > 0);

  if (weightedBuckets.length > 0) {
    const totalWeight = weightedBuckets.reduce(
      (sum, entry) => sum + entry.weight,
      0,
    );
    const roll = clamp01(rng()) * totalWeight;
    let cursor = 0;

    for (const entry of weightedBuckets) {
      cursor += entry.weight;
      if (roll < cursor) {
        return {
          question: pickRandom(entry.items, rng),
          bucket: entry.bucket,
        };
      }
    }

    const last = weightedBuckets[weightedBuckets.length - 1];
    return {
      question: pickRandom(last.items, rng),
      bucket: last.bucket,
    };
  }

  const sortedReview = [...reviewPool].sort((a, b) => {
    const aNext = historyMap.get(a.id)?.nextReviewAt ?? 0;
    const bNext = historyMap.get(b.id)?.nextReviewAt ?? 0;
    return aNext - bNext;
  });
  const topCandidates = sortedReview.slice(0, 3);
  return {
    question: pickRandom(topCandidates, rng),
    bucket: "review_pool",
  };
}

export function classifyGrimoireStatus(entry: {
  correctCount: number;
  wrongCount: number;
  masteryScore: number;
}): GrimoireGroup {
  if (
    entry.wrongCount > entry.correctCount ||
    (entry.wrongCount > 0 && entry.masteryScore <= 1)
  ) {
    return "weak";
  }
  if (entry.masteryScore >= 4 && entry.correctCount > entry.wrongCount) {
    return "mastered";
  }
  return "learning";
}

function isValidCoord(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseStrokeDataJson(raw: string | null): LessonStrokeData {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const strokes: LessonStrokeData = [];
    for (const rawStroke of parsed) {
      if (typeof rawStroke === "string") {
        const trimmed = rawStroke.trim();
        if (trimmed.length >= 3 && /^[Mm]/.test(trimmed)) {
          strokes.push(trimmed);
        }
        continue;
      }
      if (!Array.isArray(rawStroke)) continue;
      const points: StrokePath = [];
      for (const rawPoint of rawStroke) {
        if (
          Array.isArray(rawPoint) &&
          rawPoint.length >= 2 &&
          isValidCoord(rawPoint[0]) &&
          isValidCoord(rawPoint[1])
        ) {
          points.push([
            Math.max(0, Math.min(100, rawPoint[0])),
            Math.max(0, Math.min(100, rawPoint[1])),
          ]);
        }
      }
      if (points.length >= 2) {
        strokes.push(points);
      }
    }
    return strokes;
  } catch {
    return [];
  }
}
