import {
  type Card,
  createEmptyCard,
  fsrs,
  type Grade,
  Rating,
  State,
} from "ts-fsrs";
import type { SrsCardState } from "@/db/schema";
import type { GrimoireGroup } from "./srs";
import {
  FSRS_RATING_META,
  type FsrsRatingValue,
  formatIntervalId,
} from "./study-modes";

const FSRS_ENGINE = fsrs({
  enable_fuzz: false,
  enable_short_term: true,
  learning_steps: ["1m", "10m"],
  relearning_steps: ["10m"],
});

const AGAIN_MIN_SPACING = 3;
const RECENT_CORRECT_COOLDOWN_MS = 5 * 60_000;

export interface FsrsCardSnapshot {
  srsState: SrsCardState;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  lastRating: number;
  nextReviewAt: number;
  lastAnsweredAt: number;
}

export interface FsrsCardWithCounts extends FsrsCardSnapshot {
  correctCount: number;
  wrongCount: number;
}

export interface ScheduledFsrsResult extends FsrsCardSnapshot {
  intervalLabel: string;
  ratingLabel: string;
}

function stateToEnum(state: SrsCardState): State {
  switch (state) {
    case "learning":
      return State.Learning;
    case "review":
      return State.Review;
    case "relearning":
      return State.Relearning;
    default:
      return State.New;
  }
}

function enumToState(state: State): SrsCardState {
  switch (state) {
    case State.Learning:
      return "learning";
    case State.Review:
      return "review";
    case State.Relearning:
      return "relearning";
    default:
      return "new";
  }
}

function toFsrsCard(existing: FsrsCardSnapshot | null, nowMs: number): Card {
  if (!existing) {
    return createEmptyCard(new Date(nowMs));
  }
  const learningSteps =
    existing.srsState === "learning" &&
    existing.reps > 0 &&
    existing.lastRating >= 3
      ? 1
      : 0;
  return {
    due: new Date(existing.nextReviewAt),
    stability: Math.max(0, existing.stability),
    difficulty: Math.max(0, existing.difficulty),
    scheduled_days: Math.max(0, existing.scheduledDays),
    learning_steps: learningSteps,
    reps: Math.max(0, existing.reps),
    lapses: Math.max(0, existing.lapses),
    state: stateToEnum(existing.srsState),
    last_review:
      existing.lastAnsweredAt > 0
        ? new Date(existing.lastAnsweredAt)
        : undefined,
  };
}

export function gradeFromAdventureAnswer(params: {
  isCorrect: boolean;
  isTimeout: boolean;
  remainingTimeRatio: number;
  usedAssistItem: boolean;
}): FsrsRatingValue {
  if (!params.isCorrect || params.isTimeout) return 1;
  if (params.usedAssistItem || params.remainingTimeRatio < 0.35) return 2;
  if (params.remainingTimeRatio >= 0.7) return 4;
  return 3;
}

export function scheduleFsrsCard(
  existing: FsrsCardSnapshot | null,
  rating: FsrsRatingValue,
  nowMs: number,
): ScheduledFsrsResult {
  const card = toFsrsCard(existing, nowMs);
  const nowDate = new Date(nowMs);
  const grade = rating as Grade;
  const result = FSRS_ENGINE.next(card, nowDate, grade);
  const next = result.card;
  const nextReviewAt = next.due.getTime();
  const elapsedDays =
    existing && existing.lastAnsweredAt > 0
      ? Math.max(0, Math.floor((nowMs - existing.lastAnsweredAt) / 86_400_000))
      : 0;

  return {
    srsState: enumToState(next.state),
    stability: Number(next.stability.toFixed(4)),
    difficulty: Number(next.difficulty.toFixed(4)),
    elapsedDays,
    scheduledDays: Math.max(0, Math.round(next.scheduled_days)),
    reps: next.reps,
    lapses: next.lapses,
    lastRating: rating,
    nextReviewAt,
    lastAnsweredAt: nowMs,
    intervalLabel: formatIntervalId(nextReviewAt - nowMs),
    ratingLabel: FSRS_RATING_META[rating].label,
  };
}

export function previewFsrsIntervals(
  existing: FsrsCardSnapshot | null,
  nowMs: number,
): Record<FsrsRatingValue, string> {
  const card = toFsrsCard(existing, nowMs);
  const preview = FSRS_ENGINE.repeat(card, new Date(nowMs));
  return {
    1: formatIntervalId(preview[Rating.Again].card.due.getTime() - nowMs),
    2: formatIntervalId(preview[Rating.Hard].card.due.getTime() - nowMs),
    3: formatIntervalId(preview[Rating.Good].card.due.getTime() - nowMs),
    4: formatIntervalId(preview[Rating.Easy].card.due.getTime() - nowMs),
  };
}

export function classifyFsrsGrimoireGroup(card: {
  srsState: SrsCardState;
  stability: number;
  lastRating: number;
  lapses: number;
  correctCount: number;
  wrongCount: number;
}): GrimoireGroup {
  if (
    card.lastRating === 1 ||
    (card.lapses > 0 && card.srsState === "relearning") ||
    card.wrongCount > card.correctCount
  ) {
    return "weak";
  }
  if (
    card.srsState === "review" &&
    card.stability >= 5 &&
    card.lastRating >= 3
  ) {
    return "mastered";
  }
  return "learning";
}

export type SmartSelectBucket =
  "again_ready" | "due" | "dojo_learning" | "new" | "review_pool";

export interface SmartCandidate {
  cardKey: string;
  lessonId: string | null;
}

export interface SelectSmartCandidateInput<T extends SmartCandidate> {
  candidates: T[];
  srsMap: ReadonlyMap<string, FsrsCardWithCounts>;
  learningLessonIds: ReadonlySet<string>;
  excludeCardKeys?: readonly string[];
  excludeLessonIds?: readonly string[];
  nowMs: number;
  rng?: () => number;
}

export interface SelectSmartCandidateResult<T extends SmartCandidate> {
  candidate: T;
  bucket: SmartSelectBucket;
}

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

export function selectSmartCandidate<T extends SmartCandidate>({
  candidates,
  srsMap,
  learningLessonIds,
  excludeCardKeys = [],
  excludeLessonIds = [],
  nowMs,
  rng = Math.random,
}: SelectSmartCandidateInput<T>): SelectSmartCandidateResult<T> | null {
  if (candidates.length === 0) return null;

  const recentImmediateSet = new Set(
    excludeCardKeys.slice(0, AGAIN_MIN_SPACING),
  );
  const fullExcludeSet = new Set(excludeCardKeys.slice(0, 24));
  const buriedLessonSet = new Set(excludeLessonIds.slice(0, 6));

  // Layer 1: exclude 24 kartu terakhir DAN sibling burying (6 lessonId terakhir)
  let pool = candidates.filter(
    (item) =>
      !fullExcludeSet.has(item.cardKey) &&
      (item.lessonId === null || !buriedLessonSet.has(item.lessonId)),
  );

  // Layer 2: longgarkan sibling burying bila pool bersih kosong
  if (pool.length === 0) {
    pool = candidates.filter((item) => !fullExcludeSet.has(item.cardKey));
  }

  // Layer 3: longgarkan jendela exclude 24, tetapi tetap tahan jeda minimal 3 soal terakhir
  if (pool.length === 0) {
    pool = candidates.filter((item) => !recentImmediateSet.has(item.cardKey));
  }

  // Layer 4: fallback absolut jika total kandidat <= 3
  if (pool.length === 0) {
    pool = candidates;
  }

  const againReady: T[] = [];
  const due: T[] = [];
  const dojoLearning: T[] = [];
  const unseen: T[] = [];
  const reviewPool: T[] = [];

  for (const item of pool) {
    const srs = srsMap.get(item.cardKey);
    if (!srs) {
      if (item.lessonId !== null && learningLessonIds.has(item.lessonId)) {
        dojoLearning.push(item);
      } else {
        unseen.push(item);
      }
      continue;
    }

    const isRecentlyAnsweredGood =
      srs.lastRating >= 3 &&
      srs.lastAnsweredAt > 0 &&
      nowMs - srs.lastAnsweredAt < RECENT_CORRECT_COOLDOWN_MS;

    if (
      srs.lastRating === 1 &&
      !recentImmediateSet.has(item.cardKey) &&
      srs.nextReviewAt <= nowMs
    ) {
      againReady.push(item);
    } else if (
      !isRecentlyAnsweredGood &&
      (srs.nextReviewAt <= nowMs ||
        srs.lastRating === 1 ||
        srs.wrongCount > srs.correctCount)
    ) {
      due.push(item);
    } else if (
      !isRecentlyAnsweredGood &&
      item.lessonId !== null &&
      learningLessonIds.has(item.lessonId) &&
      srs.stability < 3
    ) {
      dojoLearning.push(item);
    } else {
      reviewPool.push(item);
    }
  }

  const weightedBuckets: Array<{
    bucket: Exclude<SmartSelectBucket, "review_pool">;
    weight: number;
    items: T[];
  }> = [];

  const combinedDue = [...againReady, ...due];
  if (combinedDue.length > 0) {
    const sortedDue = [...combinedDue].sort((a, b) => {
      const aTime = srsMap.get(a.cardKey)?.nextReviewAt ?? 0;
      const bTime = srsMap.get(b.cardKey)?.nextReviewAt ?? 0;
      return aTime - bTime;
    });
    weightedBuckets.push({
      bucket: againReady.length > 0 ? "again_ready" : "due",
      weight: 0.5,
      items: sortedDue.slice(0, Math.min(6, sortedDue.length)),
    });
  }
  if (dojoLearning.length > 0) {
    weightedBuckets.push({
      bucket: "dojo_learning",
      weight: 0.25,
      items: dojoLearning,
    });
  }
  if (unseen.length > 0) {
    weightedBuckets.push({
      bucket: "new",
      weight: 0.25,
      items: unseen,
    });
  }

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
          candidate: pickRandom(entry.items, rng),
          bucket: entry.bucket,
        };
      }
    }

    const last = weightedBuckets[weightedBuckets.length - 1];
    return {
      candidate: pickRandom(last.items, rng),
      bucket: last.bucket,
    };
  }

  const sortedReview = [...reviewPool].sort((a, b) => {
    const sa = srsMap.get(a.cardKey);
    const sb = srsMap.get(b.cardKey);
    const dueDiff = (sa?.nextReviewAt ?? 0) - (sb?.nextReviewAt ?? 0);
    if (Math.abs(dueDiff) > 60_000) return dueDiff;
    return (sa?.lastAnsweredAt ?? 0) - (sb?.lastAnsweredAt ?? 0);
  });
  const topCandidates = sortedReview.slice(0, Math.min(8, sortedReview.length));
  return {
    candidate: pickRandom(topCandidates, rng),
    bucket: "review_pool",
  };
}
