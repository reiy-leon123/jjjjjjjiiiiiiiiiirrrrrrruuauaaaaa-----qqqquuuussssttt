import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import {
  adventureLogs,
  characters,
  dailyMissionClaims,
  dailyStudyLogs,
  db,
  lessonProgress,
  studyGoals,
} from "@/db";
import type {
  DailyMissionKey,
  GoalMode,
  StudyGoalTargetJlpt,
} from "@/db/schema";
import { getCachedLessonsLight } from "./static-catalog-cache";
import {
  addDaysWib,
  buildStudyChartSeries,
  buildTodayQueue,
  calculateStudyGoalMetrics,
  clampInt,
  computeNextStreakState,
  DAILY_MISSIONS_META,
  type EvaluatedDailyMission,
  evaluateDailyMissions,
  formatDateWib,
  isLessonInStudyGoalScope,
  resolveActiveStreak,
  type StudyChartSeries,
  type StudyGoalMetrics,
  type TodayQueueItem,
} from "./study-goal";

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface NewlyCompletedMissionDTO {
  key: DailyMissionKey;
  title: string;
  rewardCoins: number;
}

export interface StudyGoalConfigDTO {
  goalMode: GoalMode;
  targetJlpt: StudyGoalTargetJlpt;
  targetDays: number | null;
  targetDeadlineDate: string | null;
  dailyTargetCount: number;
  currentStreak: number;
  longestStreak: number;
  lastStreakDate: string | null;
  isConfigured: boolean;
}

export interface StudyGoalDashboardDTO {
  todayWib: string;
  goal: StudyGoalConfigDTO;
  metrics: StudyGoalMetrics;
  todayQueue: TodayQueueItem[];
  todayCompletedCount: number;
  todayTargetCount: number;
  todayLog: {
    newMasteredCount: number;
    dojoPracticesCount: number;
    dojoQuizzesCount: number;
    questionsCorrectCount: number;
    skillsCastCount: number;
    targetSnapshotCount: number;
    targetMet: boolean;
  };
  missions: EvaluatedDailyMission[];
  charts: StudyChartSeries;
  countsByTarget: Record<StudyGoalTargetJlpt, number>;
  masteredByTarget: Record<StudyGoalTargetJlpt, number>;
}

const DEFAULT_GOAL_CONFIG = {
  goalMode: "daily_quota" as GoalMode,
  targetJlpt: "N5" as StudyGoalTargetJlpt,
  targetDays: null as number | null,
  targetDeadlineDate: null as string | null,
  dailyTargetCount: 5,
  currentStreak: 0,
  longestStreak: 0,
  lastStreakDate: null as string | null,
};

function isUniqueConstraintError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return /UNIQUE constraint failed|SQLITE_CONSTRAINT/i.test(err.message);
}

export async function hasCharacterActivity(
  characterId: string,
): Promise<boolean> {
  const [logs, progress] = await Promise.all([
    db
      .select({ id: adventureLogs.id })
      .from(adventureLogs)
      .where(eq(adventureLogs.characterId, characterId))
      .limit(1),
    db
      .select({ id: lessonProgress.id })
      .from(lessonProgress)
      .where(eq(lessonProgress.characterId, characterId))
      .limit(1),
  ]);
  return logs.length > 0 || progress.length > 0;
}

export async function isDailyTargetClaimedTodayInTx(
  tx: DbTx,
  characterId: string,
  todayWib: string,
): Promise<boolean> {
  const [row] = await tx
    .select({ id: dailyMissionClaims.id })
    .from(dailyMissionClaims)
    .where(
      and(
        eq(dailyMissionClaims.characterId, characterId),
        eq(dailyMissionClaims.dateWib, todayWib),
        eq(dailyMissionClaims.missionKey, "daily_target"),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function getGoalDashboardData(
  characterId: string,
  nowMs = Date.now(),
): Promise<StudyGoalDashboardDTO> {
  const todayWib = formatDateWib(nowMs);
  const minLogDate = addDaysWib(todayWib, -34);

  const [allLessons, goalRows, progressRows, logRows, claimRows] =
    await Promise.all([
      getCachedLessonsLight(nowMs),
      db
        .select()
        .from(studyGoals)
        .where(eq(studyGoals.characterId, characterId))
        .limit(1),
      db
        .select({
          lessonId: lessonProgress.lessonId,
          status: lessonProgress.status,
          firstMasteredDateWib: lessonProgress.firstMasteredDateWib,
        })
        .from(lessonProgress)
        .where(eq(lessonProgress.characterId, characterId))
        .limit(2000),
      db
        .select({
          dateWib: dailyStudyLogs.dateWib,
          newMasteredCount: dailyStudyLogs.newMasteredCount,
          dojoPracticesCount: dailyStudyLogs.dojoPracticesCount,
          dojoQuizzesCount: dailyStudyLogs.dojoQuizzesCount,
          questionsCorrectCount: dailyStudyLogs.questionsCorrectCount,
          skillsCastCount: dailyStudyLogs.skillsCastCount,
          targetSnapshotCount: dailyStudyLogs.targetSnapshotCount,
          targetMet: dailyStudyLogs.targetMet,
        })
        .from(dailyStudyLogs)
        .where(
          and(
            eq(dailyStudyLogs.characterId, characterId),
            gte(dailyStudyLogs.dateWib, minLogDate),
          ),
        )
        .orderBy(desc(dailyStudyLogs.dateWib))
        .limit(35),
      db
        .select({
          missionKey: dailyMissionClaims.missionKey,
        })
        .from(dailyMissionClaims)
        .where(
          and(
            eq(dailyMissionClaims.characterId, characterId),
            eq(dailyMissionClaims.dateWib, todayWib),
          ),
        )
        .limit(10),
    ]);

  const goalRow = goalRows[0] ?? null;
  const progressMap = new Map(progressRows.map((row) => [row.lessonId, row]));

  const targets: StudyGoalTargetJlpt[] = ["KANA", "N5", "N4", "N3", "N2"];
  const countsByTarget: Record<StudyGoalTargetJlpt, number> = {
    KANA: 0,
    N5: 0,
    N4: 0,
    N3: 0,
    N2: 0,
  };
  const masteredByTarget: Record<StudyGoalTargetJlpt, number> = {
    KANA: 0,
    N5: 0,
    N4: 0,
    N3: 0,
    N2: 0,
  };

  for (const lesson of allLessons) {
    const isMastered = progressMap.get(lesson.id)?.status === "mastered";
    for (const target of targets) {
      if (isLessonInStudyGoalScope(lesson.jlptLevel, target)) {
        countsByTarget[target] += 1;
        if (isMastered) masteredByTarget[target] += 1;
      }
    }
  }

  const targetJlpt: StudyGoalTargetJlpt =
    goalRow?.targetJlpt ?? DEFAULT_GOAL_CONFIG.targetJlpt;
  const goalMode: GoalMode = goalRow?.goalMode ?? DEFAULT_GOAL_CONFIG.goalMode;
  const totalInScope = countsByTarget[targetJlpt];
  const masteredInScope = masteredByTarget[targetJlpt];

  const tempDailyTarget =
    goalRow?.dailyTargetCount ?? DEFAULT_GOAL_CONFIG.dailyTargetCount;
  const prelimCharts = buildStudyChartSeries({
    logs: logRows,
    todayWib,
    currentDailyTarget: tempDailyTarget,
    masteredInScope,
    totalInScope,
  });

  const metrics = calculateStudyGoalMetrics({
    goalMode,
    totalInScope,
    masteredInScope,
    dailyTargetCount: tempDailyTarget,
    targetDays: goalRow?.targetDays ?? null,
    targetDeadlineDate: goalRow?.targetDeadlineDate ?? null,
    todayWib,
    avgDaily7d: prelimCharts.avgDaily7d,
  });

  const effectiveDailyTarget =
    goalMode === "deadline" ? metrics.dailyTargetCount : tempDailyTarget;

  const charts =
    effectiveDailyTarget !== tempDailyTarget
      ? buildStudyChartSeries({
          logs: logRows,
          todayWib,
          currentDailyTarget: effectiveDailyTarget,
          masteredInScope,
          totalInScope,
        })
      : prelimCharts;

  const lessonsInScope = allLessons.filter((lesson) =>
    isLessonInStudyGoalScope(lesson.jlptLevel, targetJlpt),
  );

  const todayQueue = buildTodayQueue({
    lessonsInScope,
    progressMap,
    todayWib,
    dailyTargetCount: effectiveDailyTarget,
  });

  const todayRow = logRows.find((row) => row.dateWib === todayWib) ?? null;
  const todayLog = {
    newMasteredCount: todayRow?.newMasteredCount ?? 0,
    dojoPracticesCount: todayRow?.dojoPracticesCount ?? 0,
    dojoQuizzesCount: todayRow?.dojoQuizzesCount ?? 0,
    questionsCorrectCount: todayRow?.questionsCorrectCount ?? 0,
    skillsCastCount: todayRow?.skillsCastCount ?? 0,
    targetSnapshotCount: todayRow?.targetSnapshotCount ?? effectiveDailyTarget,
    targetMet: Boolean(
      todayRow?.targetMet ??
        (todayRow?.newMasteredCount ?? 0) >= effectiveDailyTarget,
    ),
  };

  const activeStreak = resolveActiveStreak(
    {
      currentStreak: goalRow?.currentStreak ?? 0,
      lastStreakDate: goalRow?.lastStreakDate ?? null,
    },
    todayWib,
  );

  const claimedKeys = new Set<DailyMissionKey>(
    claimRows.map((row) => row.missionKey),
  );
  const missions = evaluateDailyMissions({
    log: todayLog,
    activeStreak,
    claimedKeys,
  });

  const todayCompletedCount = Math.max(
    todayLog.newMasteredCount,
    todayQueue.filter((item) => item.completedToday).length,
  );

  return {
    todayWib,
    goal: {
      goalMode,
      targetJlpt,
      targetDays: metrics.targetDays,
      targetDeadlineDate: metrics.targetDeadlineDate,
      dailyTargetCount: effectiveDailyTarget,
      currentStreak: activeStreak,
      longestStreak: goalRow?.longestStreak ?? 0,
      lastStreakDate: goalRow?.lastStreakDate ?? null,
      isConfigured: Boolean(goalRow),
    },
    metrics,
    todayQueue,
    todayCompletedCount,
    todayTargetCount: todayLog.targetSnapshotCount,
    todayLog,
    missions,
    charts,
    countsByTarget,
    masteredByTarget,
  };
}

export async function getTodayQueueLessonIds(
  characterId: string,
  nowMs = Date.now(),
): Promise<string[]> {
  const todayWib = formatDateWib(nowMs);
  const [allLessons, goalRows, progressRows] = await Promise.all([
    getCachedLessonsLight(nowMs),
    db
      .select({
        goalMode: studyGoals.goalMode,
        targetJlpt: studyGoals.targetJlpt,
        targetDays: studyGoals.targetDays,
        targetDeadlineDate: studyGoals.targetDeadlineDate,
        dailyTargetCount: studyGoals.dailyTargetCount,
      })
      .from(studyGoals)
      .where(eq(studyGoals.characterId, characterId))
      .limit(1),
    db
      .select({
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
        firstMasteredDateWib: lessonProgress.firstMasteredDateWib,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.characterId, characterId))
      .limit(2000),
  ]);

  const goalRow = goalRows[0] ?? null;
  const targetJlpt: StudyGoalTargetJlpt = goalRow?.targetJlpt ?? "N5";
  const lessonsInScope = allLessons.filter((l) =>
    isLessonInStudyGoalScope(l.jlptLevel, targetJlpt),
  );
  const progressMap = new Map(progressRows.map((row) => [row.lessonId, row]));

  let dailyTargetCount = goalRow?.dailyTargetCount ?? 5;
  if (goalRow?.goalMode === "deadline") {
    const masteredInScope = lessonsInScope.filter(
      (l) => progressMap.get(l.id)?.status === "mastered",
    ).length;
    const m = calculateStudyGoalMetrics({
      goalMode: "deadline",
      totalInScope: lessonsInScope.length,
      masteredInScope,
      dailyTargetCount,
      targetDays: goalRow.targetDays,
      targetDeadlineDate: goalRow.targetDeadlineDate,
      todayWib,
    });
    dailyTargetCount = m.dailyTargetCount;
  }

  return buildTodayQueue({
    lessonsInScope,
    progressMap,
    todayWib,
    dailyTargetCount,
  }).map((item) => item.lessonId);
}

export async function upsertStudyGoal(
  characterId: string,
  input: {
    goalMode: GoalMode;
    targetJlpt: StudyGoalTargetJlpt;
    targetDays?: number | null;
    dailyTargetCount?: number;
  },
  nowMs = Date.now(),
): Promise<StudyGoalDashboardDTO> {
  const todayWib = formatDateWib(nowMs);
  const [allLessons, progressRows] = await Promise.all([
    getCachedLessonsLight(nowMs),
    db
      .select({
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
      })
      .from(lessonProgress)
      .where(eq(lessonProgress.characterId, characterId))
      .limit(2000),
  ]);

  const progressMap = new Map(
    progressRows.map((row) => [row.lessonId, row.status]),
  );
  let totalInScope = 0;
  let masteredInScope = 0;
  for (const lesson of allLessons) {
    if (isLessonInStudyGoalScope(lesson.jlptLevel, input.targetJlpt)) {
      totalInScope += 1;
      if (progressMap.get(lesson.id) === "mastered") masteredInScope += 1;
    }
  }

  const metrics = calculateStudyGoalMetrics({
    goalMode: input.goalMode,
    totalInScope,
    masteredInScope,
    targetDays: input.goalMode === "deadline" ? (input.targetDays ?? 90) : null,
    dailyTargetCount:
      input.goalMode === "daily_quota" ? (input.dailyTargetCount ?? 5) : 5,
    todayWib,
  });

  await db.transaction(async (tx) => {
    const [existingGoal] = await tx
      .select()
      .from(studyGoals)
      .where(eq(studyGoals.characterId, characterId))
      .limit(1);

    if (existingGoal) {
      await tx
        .update(studyGoals)
        .set({
          goalMode: input.goalMode,
          targetJlpt: input.targetJlpt,
          targetDays: metrics.targetDays,
          targetDeadlineDate: metrics.targetDeadlineDate,
          dailyTargetCount: metrics.dailyTargetCount,
          updatedAt: nowMs,
        })
        .where(eq(studyGoals.characterId, characterId));
    } else {
      await tx.insert(studyGoals).values({
        characterId,
        goalMode: input.goalMode,
        targetJlpt: input.targetJlpt,
        targetDays: metrics.targetDays,
        targetDeadlineDate: metrics.targetDeadlineDate,
        dailyTargetCount: metrics.dailyTargetCount,
        currentStreak: 0,
        longestStreak: 0,
        lastStreakDate: null,
        updatedAt: nowMs,
      });
    }

    const [todayLog] = await tx
      .select()
      .from(dailyStudyLogs)
      .where(
        and(
          eq(dailyStudyLogs.characterId, characterId),
          eq(dailyStudyLogs.dateWib, todayWib),
        ),
      )
      .limit(1);

    if (todayLog) {
      const nextTargetMet =
        todayLog.newMasteredCount >= metrics.dailyTargetCount;
      const dailyTargetClaimedToday = await isDailyTargetClaimedTodayInTx(
        tx,
        characterId,
        todayWib,
      );
      await tx
        .update(dailyStudyLogs)
        .set({
          targetSnapshotCount: metrics.dailyTargetCount,
          targetMet: nextTargetMet,
          updatedAt: nowMs,
        })
        .where(eq(dailyStudyLogs.id, todayLog.id));

      const nextStreak = computeNextStreakState({
        currentStreak: existingGoal?.currentStreak ?? 0,
        longestStreak: existingGoal?.longestStreak ?? 0,
        lastStreakDate: existingGoal?.lastStreakDate ?? null,
        todayWib,
        targetMet: nextTargetMet,
        dailyTargetClaimedToday,
      });

      await tx
        .update(studyGoals)
        .set({
          currentStreak: nextStreak.currentStreak,
          longestStreak: nextStreak.longestStreak,
          lastStreakDate: nextStreak.lastStreakDate,
          updatedAt: nowMs,
        })
        .where(eq(studyGoals.characterId, characterId));
    }

    await tx
      .update(characters)
      .set({
        onboardingGoalDone: true,
        updatedAt: nowMs,
      })
      .where(eq(characters.id, characterId));
  });

  return getGoalDashboardData(characterId, nowMs);
}

export async function recordDailyStudyProgressInTx(
  tx: DbTx,
  params: {
    characterId: string;
    nowMs: number;
    newMasteredDelta?: number;
    dojoPracticesDelta?: number;
    dojoQuizzesDelta?: number;
    questionsCorrectDelta?: number;
    skillsCastDelta?: number;
  },
): Promise<NewlyCompletedMissionDTO[]> {
  const newMasteredDelta = Math.trunc(params.newMasteredDelta ?? 0);
  const dojoPracticesDelta = Math.trunc(params.dojoPracticesDelta ?? 0);
  const dojoQuizzesDelta = Math.trunc(params.dojoQuizzesDelta ?? 0);
  const questionsCorrectDelta = Math.trunc(params.questionsCorrectDelta ?? 0);
  const skillsCastDelta = Math.trunc(params.skillsCastDelta ?? 0);

  if (
    newMasteredDelta === 0 &&
    dojoPracticesDelta === 0 &&
    dojoQuizzesDelta === 0 &&
    questionsCorrectDelta === 0 &&
    skillsCastDelta === 0
  ) {
    return [];
  }

  const todayWib = formatDateWib(params.nowMs);
  const [goalRows, existingLogRows, claimRows] = await Promise.all([
    tx
      .select()
      .from(studyGoals)
      .where(eq(studyGoals.characterId, params.characterId))
      .limit(1),
    tx
      .select()
      .from(dailyStudyLogs)
      .where(
        and(
          eq(dailyStudyLogs.characterId, params.characterId),
          eq(dailyStudyLogs.dateWib, todayWib),
        ),
      )
      .limit(1),
    tx
      .select({ missionKey: dailyMissionClaims.missionKey })
      .from(dailyMissionClaims)
      .where(
        and(
          eq(dailyMissionClaims.characterId, params.characterId),
          eq(dailyMissionClaims.dateWib, todayWib),
        ),
      )
      .limit(10),
  ]);

  const goalRow = goalRows[0] ?? null;
  const existingLog = existingLogRows[0] ?? null;
  const claimedKeys = new Set<DailyMissionKey>(
    claimRows.map((row) => row.missionKey),
  );
  const targetSnapshotCount = clampInt(
    existingLog?.targetSnapshotCount ?? goalRow?.dailyTargetCount ?? 5,
    1,
    50,
  );

  const prevLog = {
    newMasteredCount: existingLog?.newMasteredCount ?? 0,
    dojoPracticesCount: existingLog?.dojoPracticesCount ?? 0,
    dojoQuizzesCount: existingLog?.dojoQuizzesCount ?? 0,
    questionsCorrectCount: existingLog?.questionsCorrectCount ?? 0,
    skillsCastCount: existingLog?.skillsCastCount ?? 0,
    targetSnapshotCount,
  };
  const prevActiveStreak = resolveActiveStreak(
    {
      currentStreak: goalRow?.currentStreak ?? 0,
      lastStreakDate: goalRow?.lastStreakDate ?? null,
    },
    todayWib,
  );
  const prevMissions = evaluateDailyMissions({
    log: prevLog,
    activeStreak: prevActiveStreak,
    claimedKeys,
  });
  const prevCompletedKeys = new Set(
    prevMissions.filter((m) => m.completed).map((m) => m.key),
  );

  const nextLog = {
    newMasteredCount: Math.max(0, prevLog.newMasteredCount + newMasteredDelta),
    dojoPracticesCount: Math.max(
      0,
      prevLog.dojoPracticesCount + dojoPracticesDelta,
    ),
    dojoQuizzesCount: Math.max(0, prevLog.dojoQuizzesCount + dojoQuizzesDelta),
    questionsCorrectCount: Math.max(
      0,
      prevLog.questionsCorrectCount + questionsCorrectDelta,
    ),
    skillsCastCount: Math.max(0, prevLog.skillsCastCount + skillsCastDelta),
    targetSnapshotCount,
  };
  const nextTargetMet = nextLog.newMasteredCount >= targetSnapshotCount;

  if (existingLog) {
    await tx
      .update(dailyStudyLogs)
      .set({
        ...nextLog,
        targetMet: nextTargetMet,
        updatedAt: params.nowMs,
      })
      .where(eq(dailyStudyLogs.id, existingLog.id));
  } else {
    await tx.insert(dailyStudyLogs).values({
      id: `dsl-${randomUUID()}`,
      characterId: params.characterId,
      dateWib: todayWib,
      ...nextLog,
      targetMet: nextTargetMet,
      updatedAt: params.nowMs,
    });
  }

  const nextStreakState = computeNextStreakState({
    currentStreak: goalRow?.currentStreak ?? 0,
    longestStreak: goalRow?.longestStreak ?? 0,
    lastStreakDate: goalRow?.lastStreakDate ?? null,
    todayWib,
    targetMet: nextTargetMet,
    dailyTargetClaimedToday: claimedKeys.has("daily_target"),
  });

  if (goalRow) {
    if (
      nextStreakState.currentStreak !== goalRow.currentStreak ||
      nextStreakState.longestStreak !== goalRow.longestStreak ||
      nextStreakState.lastStreakDate !== goalRow.lastStreakDate
    ) {
      await tx
        .update(studyGoals)
        .set({
          currentStreak: nextStreakState.currentStreak,
          longestStreak: nextStreakState.longestStreak,
          lastStreakDate: nextStreakState.lastStreakDate,
          updatedAt: params.nowMs,
        })
        .where(eq(studyGoals.characterId, params.characterId));
    }
  } else if (nextTargetMet) {
    await tx.insert(studyGoals).values({
      characterId: params.characterId,
      goalMode: DEFAULT_GOAL_CONFIG.goalMode,
      targetJlpt: DEFAULT_GOAL_CONFIG.targetJlpt,
      targetDays: null,
      targetDeadlineDate: null,
      dailyTargetCount: targetSnapshotCount,
      currentStreak: nextStreakState.currentStreak,
      longestStreak: nextStreakState.longestStreak,
      lastStreakDate: nextStreakState.lastStreakDate,
      updatedAt: params.nowMs,
    });
  }

  const nextActiveStreak = resolveActiveStreak(nextStreakState, todayWib);
  const nextMissions = evaluateDailyMissions({
    log: nextLog,
    activeStreak: nextActiveStreak,
    claimedKeys,
  });

  return nextMissions
    .filter((m) => m.completed && !m.claimed && !prevCompletedKeys.has(m.key))
    .map((m) => ({
      key: m.key,
      title: m.title,
      rewardCoins: m.rewardCoins,
    }));
}

export type ClaimMissionResult =
  | {
      ok: true;
      missionKey: DailyMissionKey;
      rewardCoins: number;
      coins: number;
      dashboard: StudyGoalDashboardDTO;
    }
  | { ok: false; code: "ALREADY_CLAIMED" | "NOT_COMPLETED"; message: string };

export async function claimDailyMission(
  characterId: string,
  missionKey: DailyMissionKey,
  nowMs = Date.now(),
): Promise<ClaimMissionResult> {
  const todayWib = formatDateWib(nowMs);
  const rewardCoins = DAILY_MISSIONS_META[missionKey].rewardCoins;

  try {
    const txRes = await db.transaction(async (tx) => {
      const [goalRows, logRows, claimRows] = await Promise.all([
        tx
          .select()
          .from(studyGoals)
          .where(eq(studyGoals.characterId, characterId))
          .limit(1),
        tx
          .select()
          .from(dailyStudyLogs)
          .where(
            and(
              eq(dailyStudyLogs.characterId, characterId),
              eq(dailyStudyLogs.dateWib, todayWib),
            ),
          )
          .limit(1),
        tx
          .select({ missionKey: dailyMissionClaims.missionKey })
          .from(dailyMissionClaims)
          .where(
            and(
              eq(dailyMissionClaims.characterId, characterId),
              eq(dailyMissionClaims.dateWib, todayWib),
            ),
          )
          .limit(10),
      ]);

      const claimedKeys = new Set<DailyMissionKey>(
        claimRows.map((row) => row.missionKey),
      );
      if (claimedKeys.has(missionKey)) {
        return {
          ok: false as const,
          code: "ALREADY_CLAIMED" as const,
          message: "Hadiah misi ini sudah diklaim hari ini.",
        };
      }

      const goalRow = goalRows[0] ?? null;
      const logRow = logRows[0] ?? null;
      const activeStreak = resolveActiveStreak(
        {
          currentStreak: goalRow?.currentStreak ?? 0,
          lastStreakDate: goalRow?.lastStreakDate ?? null,
        },
        todayWib,
      );
      const evaluated = evaluateDailyMissions({
        log: {
          newMasteredCount: logRow?.newMasteredCount ?? 0,
          dojoPracticesCount: logRow?.dojoPracticesCount ?? 0,
          dojoQuizzesCount: logRow?.dojoQuizzesCount ?? 0,
          questionsCorrectCount: logRow?.questionsCorrectCount ?? 0,
          skillsCastCount: logRow?.skillsCastCount ?? 0,
          targetSnapshotCount:
            logRow?.targetSnapshotCount ?? goalRow?.dailyTargetCount ?? 5,
        },
        activeStreak,
        claimedKeys,
      });

      const targetMission = evaluated.find((m) => m.key === missionKey);
      if (!targetMission?.completed) {
        return {
          ok: false as const,
          code: "NOT_COMPLETED" as const,
          message: "Syarat misi ini belum terpenuhi hari ini.",
        };
      }

      await tx.insert(dailyMissionClaims).values({
        id: `dmc-${randomUUID()}`,
        characterId,
        dateWib: todayWib,
        missionKey,
        rewardCoins,
        claimedAt: nowMs,
      });

      const [updatedChar] = await tx
        .update(characters)
        .set({
          coins: sql`${characters.coins} + ${rewardCoins}`,
          updatedAt: nowMs,
        })
        .where(eq(characters.id, characterId))
        .returning({ coins: characters.coins });

      return {
        ok: true as const,
        coins: updatedChar?.coins ?? 0,
      };
    });

    if (!txRes.ok) {
      return txRes;
    }

    const dashboard = await getGoalDashboardData(characterId, nowMs);
    return {
      ok: true,
      missionKey,
      rewardCoins,
      coins: txRes.coins,
      dashboard,
    };
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return {
        ok: false,
        code: "ALREADY_CLAIMED",
        message: "Hadiah misi ini sudah diklaim hari ini.",
      };
    }
    throw err;
  }
}
