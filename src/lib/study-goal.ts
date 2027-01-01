import type {
  DailyMissionKey,
  GoalMode,
  LessonCategory,
  LessonJlptLevel,
  LessonStatus,
  StudyGoalTargetJlpt,
} from "@/db/schema";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const INDO_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

export const STUDY_GOAL_TARGET_META: Record<
  StudyGoalTargetJlpt,
  { label: string; shortLabel: string; description: string }
> = {
  KANA: {
    label: "Kana Dasar (Hiragana & Katakana)",
    shortLabel: "Kana",
    description: "Fondasi 92 huruf Hiragana dan Katakana.",
  },
  N5: {
    label: "JLPT N5 Lengkap",
    shortLabel: "N5",
    description: "Hiragana, Katakana, dan seluruh Kanji N5.",
  },
  N4: {
    label: "JLPT N4 Lengkap",
    shortLabel: "N4",
    description: "Kana, Kanji N5, dan seluruh Kanji N4.",
  },
  N3: {
    label: "JLPT N3 Lengkap",
    shortLabel: "N3",
    description: "Kana serta Kanji N5 hingga N3.",
  },
  N2: {
    label: "JLPT N2 Lengkap",
    shortLabel: "N2",
    description: "Kana serta Kanji N5 hingga N2.",
  },
};

export const DEADLINE_PRESET_DAYS = [30, 90, 180, 365] as const;
export const DAILY_QUOTA_PRESETS = [3, 5, 10, 15, 20] as const;

export type StudyIntensityId =
  "santai" | "ideal" | "intensif" | "super_intensif";

export interface StudyIntensityBadge {
  id: StudyIntensityId;
  label: string;
  badgeClass: string;
  advice: string | null;
}

export interface StudyGoalMetricsInput {
  goalMode: GoalMode;
  totalInScope: number;
  masteredInScope: number;
  dailyTargetCount?: number;
  targetDays?: number | null;
  targetDeadlineDate?: string | null;
  todayWib?: string;
  avgDaily7d?: number;
}

export interface StudyGoalMetrics {
  totalInScope: number;
  masteredInScope: number;
  remaining: number;
  completionPercent: number;
  dailyTargetCount: number;
  targetDays: number | null;
  targetDeadlineDate: string | null;
  daysLeft: number | null;
  estimatedDays: number;
  estimatedFinishDateWib: string;
  avgDaily7d: number;
  estimatedDaysAtPace: number | null;
  estimatedFinishDateAtPaceWib: string | null;
  intensity: StudyIntensityBadge;
}

export interface QueueLessonInput {
  id: string;
  symbol: string;
  reading: string;
  meaning: string;
  category: LessonCategory;
  jlptLevel: LessonJlptLevel;
  orderIndex: number;
}

export interface QueueProgressInput {
  status: LessonStatus;
  firstMasteredDateWib: string | null;
}

export interface TodayQueueItem {
  lessonId: string;
  symbol: string;
  reading: string;
  meaning: string;
  category: LessonCategory;
  jlptLevel: LessonJlptLevel;
  status: LessonStatus;
  completedToday: boolean;
}

export interface DailyMissionMeta {
  key: DailyMissionKey;
  title: string;
  description: string;
  rewardCoins: number;
}

export const DAILY_MISSIONS_META: Record<DailyMissionKey, DailyMissionMeta> = {
  daily_target: {
    key: "daily_target",
    title: "Target Huruf Harian",
    description: "Kuasai huruf baru sesuai target harianmu hari ini.",
    rewardCoins: 50,
  },
  dojo_practice: {
    key: "dojo_practice",
    title: "Latihan Kaligrafi / Dojo",
    description:
      "Selesaikan 3× latihan tulis ber-skor (≥55%) atau 1× Kuis Dojo.",
    rewardCoins: 25,
  },
  combat_skill: {
    key: "combat_skill",
    title: "Aksi Pendekar",
    description:
      "Jawab benar 10 soal (Adventure/Practice) atau lepaskan 1× Jurus.",
    rewardCoins: 30,
  },
  all_clear: {
    key: "all_clear",
    title: "Peti All-Clear Harian",
    description: "Tuntaskan ketiga misi harian di atas pada hari yang sama.",
    rewardCoins: 50,
  },
  streak_7: {
    key: "streak_7",
    title: "Bonus Streak 7 Hari",
    description: "Capai kelipatan 7 hari Streak berturut-turut (7, 14, ...).",
    rewardCoins: 150,
  },
};

export interface DailyLogSnapshot {
  newMasteredCount: number;
  dojoPracticesCount: number;
  dojoQuizzesCount: number;
  questionsCorrectCount: number;
  skillsCastCount: number;
  targetSnapshotCount: number;
}

export interface EvaluatedDailyMission extends DailyMissionMeta {
  completed: boolean;
  claimed: boolean;
  canClaim: boolean;
  progressCurrent: number;
  progressTarget: number;
  progressLabel: string;
}

export interface DailyChartPoint {
  dateWib: string;
  shortLabel: string;
  newMasteredCount: number;
  targetCount: number;
  targetMet: boolean;
}

export interface CumulativeChartPoint {
  dateWib: string;
  shortLabel: string;
  actualMastered: number;
  projectedMastered: number;
}

export interface StudyChartSeries {
  daily7: DailyChartPoint[];
  daily30: DailyChartPoint[];
  cumulative30: CumulativeChartPoint[];
  avgDaily7d: number;
}

export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function formatDateWib(nowMs = Date.now()): string {
  return new Date(nowMs + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

function parseDateWibUtcMs(dateWib: string): number {
  const parts = dateWib.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
    return Date.UTC(2027, 0, 1);
  }
  return Date.UTC(year, month - 1, day);
}

export function addDaysWib(dateWib: string, deltaDays: number): string {
  const ms = parseDateWibUtcMs(dateWib) + Math.trunc(deltaDays) * DAY_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

export function diffDaysWib(fromDateWib: string, toDateWib: string): number {
  return Math.round(
    (parseDateWibUtcMs(toDateWib) - parseDateWibUtcMs(fromDateWib)) / DAY_MS,
  );
}

export function formatDateWibIndo(dateWib: string): string {
  const parts = dateWib.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const monthName = INDO_MONTHS_SHORT[month - 1] ?? "";
  if (!Number.isFinite(year) || !Number.isFinite(day) || !monthName) {
    return dateWib;
  }
  return `${day} ${monthName} ${year}`;
}

export function formatShortDayLabel(dateWib: string): string {
  const parts = dateWib.split("-");
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const monthName = INDO_MONTHS_SHORT[month - 1] ?? "";
  if (!Number.isFinite(day) || !monthName) return dateWib.slice(5);
  return `${day} ${monthName}`;
}

export function isLessonInStudyGoalScope(
  lessonJlptLevel: LessonJlptLevel,
  targetJlpt: StudyGoalTargetJlpt,
): boolean {
  if (targetJlpt === "KANA") {
    return lessonJlptLevel === "BASIC";
  }
  if (targetJlpt === "N5") {
    return lessonJlptLevel === "BASIC" || lessonJlptLevel === "N5";
  }
  if (targetJlpt === "N4") {
    return (
      lessonJlptLevel === "BASIC" ||
      lessonJlptLevel === "N5" ||
      lessonJlptLevel === "N4"
    );
  }
  if (targetJlpt === "N3") {
    return (
      lessonJlptLevel === "BASIC" ||
      lessonJlptLevel === "N5" ||
      lessonJlptLevel === "N4" ||
      lessonJlptLevel === "N3"
    );
  }
  return (
    lessonJlptLevel === "BASIC" ||
    lessonJlptLevel === "N5" ||
    lessonJlptLevel === "N4" ||
    lessonJlptLevel === "N3" ||
    lessonJlptLevel === "N2"
  );
}

export function getStudyIntensityBadge(
  dailyTargetCount: number,
): StudyIntensityBadge {
  const n = Math.max(1, Math.round(dailyTargetCount));
  if (n <= 5) {
    return {
      id: "santai",
      label: "Santai",
      badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
      advice: null,
    };
  }
  if (n <= 12) {
    return {
      id: "ideal",
      label: "Ideal",
      badgeClass: "border-sky-500/40 bg-sky-500/15 text-sky-300",
      advice: null,
    };
  }
  if (n <= 25) {
    return {
      id: "intensif",
      label: "Intensif",
      badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
      advice: "Ritme cukup padat. Pastikan meluangkan waktu rutin setiap hari.",
    };
  }
  return {
    id: "super_intensif",
    label: "Super Intensif",
    badgeClass: "border-rose-500/45 bg-rose-500/15 text-rose-200",
    advice:
      "Target sangat tinggi (>25 huruf/hari). Pertimbangkan memperpanjang durasi agar tidak kewalahan.",
  };
}

export function calculateStudyGoalMetrics(
  input: StudyGoalMetricsInput,
): StudyGoalMetrics {
  const todayWib = input.todayWib ?? formatDateWib();
  const totalInScope = Math.max(0, Math.round(input.totalInScope));
  const masteredInScope = Math.max(
    0,
    Math.min(totalInScope, Math.round(input.masteredInScope)),
  );
  const remaining = Math.max(0, totalInScope - masteredInScope);
  const completionPercent =
    totalInScope > 0 ? Math.round((masteredInScope / totalInScope) * 100) : 0;

  let dailyTargetCount = clampInt(input.dailyTargetCount ?? 5, 1, 50);
  let targetDays: number | null = null;
  let targetDeadlineDate: string | null = null;
  let daysLeft: number | null = null;

  if (input.goalMode === "deadline") {
    if (input.targetDeadlineDate) {
      targetDeadlineDate = input.targetDeadlineDate;
      daysLeft = Math.max(1, diffDaysWib(todayWib, input.targetDeadlineDate));
      targetDays =
        input.targetDays !== null && input.targetDays !== undefined
          ? clampInt(input.targetDays, 7, 730)
          : clampInt(daysLeft, 7, 730);
    } else {
      targetDays = clampInt(input.targetDays ?? 90, 7, 730);
      targetDeadlineDate = addDaysWib(todayWib, targetDays);
      daysLeft = targetDays;
    }

    if (remaining > 0) {
      dailyTargetCount = clampInt(Math.ceil(remaining / daysLeft), 1, 50);
    }
  }

  const estimatedDays =
    remaining === 0 ? 0 : Math.ceil(remaining / dailyTargetCount);
  const estimatedFinishDateWib = addDaysWib(todayWib, estimatedDays);

  const avgDaily7d =
    typeof input.avgDaily7d === "number" && Number.isFinite(input.avgDaily7d)
      ? Math.max(0, input.avgDaily7d)
      : 0;
  const estimatedDaysAtPace =
    remaining === 0
      ? 0
      : avgDaily7d > 0
        ? Math.ceil(remaining / avgDaily7d)
        : null;
  const estimatedFinishDateAtPaceWib =
    estimatedDaysAtPace !== null
      ? addDaysWib(todayWib, estimatedDaysAtPace)
      : null;

  return {
    totalInScope,
    masteredInScope,
    remaining,
    completionPercent,
    dailyTargetCount,
    targetDays,
    targetDeadlineDate,
    daysLeft,
    estimatedDays,
    estimatedFinishDateWib,
    avgDaily7d: Math.round(avgDaily7d * 10) / 10,
    estimatedDaysAtPace,
    estimatedFinishDateAtPaceWib,
    intensity: getStudyIntensityBadge(dailyTargetCount),
  };
}

export function buildTodayQueue(params: {
  lessonsInScope: readonly QueueLessonInput[];
  progressMap: ReadonlyMap<string, QueueProgressInput>;
  todayWib: string;
  dailyTargetCount: number;
}): TodayQueueItem[] {
  const limit = clampInt(params.dailyTargetCount, 1, 50);
  const sorted = [...params.lessonsInScope].sort(
    (a, b) => a.orderIndex - b.orderIndex,
  );

  const completedToday: TodayQueueItem[] = [];
  const learningPool: TodayQueueItem[] = [];
  const newPool: TodayQueueItem[] = [];

  for (const lesson of sorted) {
    const prog = params.progressMap.get(lesson.id);
    const status: LessonStatus = prog?.status ?? "new";

    if (status === "mastered") {
      if (prog?.firstMasteredDateWib === params.todayWib) {
        completedToday.push({
          lessonId: lesson.id,
          symbol: lesson.symbol,
          reading: lesson.reading,
          meaning: lesson.meaning,
          category: lesson.category,
          jlptLevel: lesson.jlptLevel,
          status,
          completedToday: true,
        });
      }
      continue;
    }

    const item: TodayQueueItem = {
      lessonId: lesson.id,
      symbol: lesson.symbol,
      reading: lesson.reading,
      meaning: lesson.meaning,
      category: lesson.category,
      jlptLevel: lesson.jlptLevel,
      status,
      completedToday: false,
    };

    if (status === "learning") {
      learningPool.push(item);
    } else {
      newPool.push(item);
    }
  }

  const remainingNeeded = Math.max(0, limit - completedToday.length);
  const nextPending = [...learningPool, ...newPool].slice(0, remainingNeeded);
  return [...completedToday.slice(0, limit), ...nextPending];
}

export function resolveActiveStreak(
  state: { currentStreak: number; lastStreakDate: string | null },
  todayWib: string,
): number {
  if (!state.lastStreakDate || state.currentStreak <= 0) return 0;
  const yesterdayWib = addDaysWib(todayWib, -1);
  if (
    state.lastStreakDate === todayWib ||
    state.lastStreakDate === yesterdayWib
  ) {
    return state.currentStreak;
  }
  return 0;
}

export function computeNextStreakState(params: {
  currentStreak: number;
  longestStreak: number;
  lastStreakDate: string | null;
  todayWib: string;
  targetMet: boolean;
  dailyTargetClaimedToday: boolean;
}): {
  currentStreak: number;
  longestStreak: number;
  lastStreakDate: string | null;
} {
  const yesterdayWib = addDaysWib(params.todayWib, -1);
  const alreadyCountedToday = params.lastStreakDate === params.todayWib;

  if (params.targetMet) {
    if (alreadyCountedToday) {
      return {
        currentStreak: Math.max(1, params.currentStreak),
        longestStreak: Math.max(params.longestStreak, params.currentStreak, 1),
        lastStreakDate: params.todayWib,
      };
    }
    const nextStreak =
      params.lastStreakDate === yesterdayWib
        ? Math.max(0, params.currentStreak) + 1
        : 1;
    return {
      currentStreak: nextStreak,
      longestStreak: Math.max(params.longestStreak, nextStreak),
      lastStreakDate: params.todayWib,
    };
  }

  // Jika target batal tercapai hari ini sebelum misi diklaim, rollback streak hari ini secara jujur
  if (alreadyCountedToday && !params.dailyTargetClaimedToday) {
    const rolledBack = Math.max(0, params.currentStreak - 1);
    return {
      currentStreak: rolledBack,
      longestStreak: params.longestStreak,
      lastStreakDate: rolledBack > 0 ? yesterdayWib : null,
    };
  }

  return {
    currentStreak: params.currentStreak,
    longestStreak: params.longestStreak,
    lastStreakDate: params.lastStreakDate,
  };
}

export function resolveLessonMasteryTransition(params: {
  prevStatus: LessonStatus | null;
  prevFirstMasteredDateWib: string | null;
  nextStatus: LessonStatus;
  todayWib: string;
  dailyTargetClaimedToday: boolean;
}): {
  firstMasteredDateWib: string | null;
  newMasteredDelta: number;
} {
  const prevStatus = params.prevStatus ?? "new";

  if (prevStatus !== "mastered" && params.nextStatus === "mastered") {
    if (!params.prevFirstMasteredDateWib) {
      return {
        firstMasteredDateWib: params.todayWib,
        newMasteredDelta: 1,
      };
    }
    return {
      firstMasteredDateWib: params.prevFirstMasteredDateWib,
      newMasteredDelta: 0,
    };
  }

  if (prevStatus === "mastered" && params.nextStatus !== "mastered") {
    if (params.prevFirstMasteredDateWib === params.todayWib) {
      return {
        firstMasteredDateWib: params.dailyTargetClaimedToday
          ? params.todayWib
          : null,
        newMasteredDelta: -1,
      };
    }
    return {
      firstMasteredDateWib: params.prevFirstMasteredDateWib,
      newMasteredDelta: 0,
    };
  }

  return {
    firstMasteredDateWib: params.prevFirstMasteredDateWib,
    newMasteredDelta: 0,
  };
}

export const BULK_MASTERED_SENTINEL = "bulk";

export function resolveBulkLessonMasteryTransition(params: {
  prevStatus: LessonStatus | null;
  prevFirstMasteredDateWib: string | null;
  nextStatus: LessonStatus;
  todayWib: string;
  dailyTargetClaimedToday: boolean;
}): {
  firstMasteredDateWib: string | null;
  newMasteredDelta: number;
} {
  const prevStatus = params.prevStatus ?? "new";

  if (params.nextStatus === "mastered") {
    return {
      firstMasteredDateWib:
        params.prevFirstMasteredDateWib ?? BULK_MASTERED_SENTINEL,
      newMasteredDelta: 0,
    };
  }

  if (prevStatus === "mastered") {
    if (params.prevFirstMasteredDateWib === params.todayWib) {
      return {
        firstMasteredDateWib: params.dailyTargetClaimedToday
          ? params.todayWib
          : null,
        newMasteredDelta: -1,
      };
    }
    return {
      firstMasteredDateWib: params.prevFirstMasteredDateWib,
      newMasteredDelta: 0,
    };
  }

  return {
    firstMasteredDateWib: params.prevFirstMasteredDateWib,
    newMasteredDelta: 0,
  };
}

export function evaluateDailyMissions(params: {
  log: DailyLogSnapshot;
  activeStreak: number;
  claimedKeys: ReadonlySet<DailyMissionKey>;
}): EvaluatedDailyMission[] {
  const targetCount = Math.max(1, params.log.targetSnapshotCount);
  const dailyTargetCompleted = params.log.newMasteredCount >= targetCount;
  const dojoPracticeCompleted =
    params.log.dojoPracticesCount >= 3 || params.log.dojoQuizzesCount >= 1;
  const combatSkillCompleted =
    params.log.questionsCorrectCount >= 10 || params.log.skillsCastCount >= 1;
  const allClearCompleted =
    dailyTargetCompleted && dojoPracticeCompleted && combatSkillCompleted;
  const streak7Completed =
    dailyTargetCompleted &&
    params.activeStreak > 0 &&
    params.activeStreak % 7 === 0;

  const coreDoneCount = [
    dailyTargetCompleted,
    dojoPracticeCompleted,
    combatSkillCompleted,
  ].filter(Boolean).length;

  const entries: Array<{
    key: DailyMissionKey;
    completed: boolean;
    progressCurrent: number;
    progressTarget: number;
    progressLabel: string;
  }> = [
    {
      key: "daily_target",
      completed: dailyTargetCompleted,
      progressCurrent: Math.min(params.log.newMasteredCount, targetCount),
      progressTarget: targetCount,
      progressLabel: `${params.log.newMasteredCount}/${targetCount} huruf`,
    },
    {
      key: "dojo_practice",
      completed: dojoPracticeCompleted,
      progressCurrent: dojoPracticeCompleted
        ? 3
        : Math.min(3, params.log.dojoPracticesCount),
      progressTarget: 3,
      progressLabel:
        params.log.dojoQuizzesCount >= 1
          ? `${params.log.dojoQuizzesCount}× Kuis Dojo`
          : `${params.log.dojoPracticesCount}/3 tulis · ${params.log.dojoQuizzesCount}/1 kuis`,
    },
    {
      key: "combat_skill",
      completed: combatSkillCompleted,
      progressCurrent: combatSkillCompleted
        ? 10
        : Math.min(10, params.log.questionsCorrectCount),
      progressTarget: 10,
      progressLabel:
        params.log.skillsCastCount >= 1
          ? `${params.log.skillsCastCount}× Jurus dilepaskan`
          : `${params.log.questionsCorrectCount}/10 soal · ${params.log.skillsCastCount}/1 jurus`,
    },
    {
      key: "all_clear",
      completed: allClearCompleted,
      progressCurrent: coreDoneCount,
      progressTarget: 3,
      progressLabel: `${coreDoneCount}/3 misi utama`,
    },
    {
      key: "streak_7",
      completed: streak7Completed,
      progressCurrent:
        streak7Completed || params.activeStreak % 7 === 0
          ? params.activeStreak > 0
            ? 7
            : 0
          : params.activeStreak % 7,
      progressTarget: 7,
      progressLabel: streak7Completed
        ? `Streak ${params.activeStreak} hari!`
        : `${params.activeStreak % 7}/7 hari menuju bonus`,
    },
  ];

  return entries.map((item) => {
    const meta = DAILY_MISSIONS_META[item.key];
    const claimed = params.claimedKeys.has(item.key);
    return {
      ...meta,
      completed: item.completed,
      claimed,
      canClaim: item.completed && !claimed,
      progressCurrent: item.progressCurrent,
      progressTarget: item.progressTarget,
      progressLabel: item.progressLabel,
    };
  });
}

export function buildStudyChartSeries(params: {
  logs: ReadonlyArray<{
    dateWib: string;
    newMasteredCount: number;
    targetSnapshotCount: number;
    targetMet: boolean;
  }>;
  todayWib: string;
  currentDailyTarget: number;
  masteredInScope: number;
  totalInScope: number;
}): StudyChartSeries {
  const logMap = new Map(params.logs.map((row) => [row.dateWib, row]));
  const daily30: DailyChartPoint[] = [];

  for (let offset = -29; offset <= 0; offset += 1) {
    const dateWib = addDaysWib(params.todayWib, offset);
    const row = logMap.get(dateWib);
    const targetCount = Math.max(
      1,
      row?.targetSnapshotCount ?? params.currentDailyTarget,
    );
    const newMasteredCount = Math.max(0, row?.newMasteredCount ?? 0);
    daily30.push({
      dateWib,
      shortLabel: formatShortDayLabel(dateWib),
      newMasteredCount,
      targetCount,
      targetMet: Boolean(row?.targetMet ?? newMasteredCount >= targetCount),
    });
  }

  const daily7 = daily30.slice(-7);
  const sum7 = daily7.reduce((acc, item) => acc + item.newMasteredCount, 0);
  const avgDaily7d = Math.round((sum7 / 7) * 10) / 10;

  // Rekonstruksi kurva kumulatif mundur dari total mastered hari ini
  const runningAfter: number[] = new Array(daily30.length).fill(0);
  let cursor = Math.max(
    0,
    Math.min(params.totalInScope, params.masteredInScope),
  );
  for (let i = daily30.length - 1; i >= 0; i -= 1) {
    runningAfter[i] = cursor;
    cursor = Math.max(0, cursor - (daily30[i]?.newMasteredCount ?? 0));
  }

  const baseStart = runningAfter[0] ?? 0;
  const cumulative30: CumulativeChartPoint[] = daily30.map((point, index) => ({
    dateWib: point.dateWib,
    shortLabel: point.shortLabel,
    actualMastered: runningAfter[index] ?? 0,
    projectedMastered: Math.min(
      params.totalInScope,
      baseStart + index * params.currentDailyTarget,
    ),
  }));

  return { daily7, daily30, cumulative30, avgDaily7d };
}
