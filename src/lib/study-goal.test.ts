import { describe, expect, test } from "bun:test";
import {
  addDaysWib,
  BULK_MASTERED_SENTINEL,
  buildStudyChartSeries,
  buildTodayQueue,
  calculateStudyGoalMetrics,
  computeNextStreakState,
  diffDaysWib,
  evaluateDailyMissions,
  formatDateWib,
  formatDateWibIndo,
  getStudyIntensityBadge,
  isLessonInStudyGoalScope,
  resolveActiveStreak,
  resolveBulkLessonMasteryTransition,
  resolveLessonMasteryTransition,
} from "./study-goal";

describe("study-goal pure helpers", () => {
  test("formatDateWib & aritmetika tanggal mengikuti batas 00:00 WIB (UTC+7)", () => {
    // 2027-01-01 16:59:59 UTC -> masih 2027-01-01 23:59:59 WIB
    expect(formatDateWib(Date.UTC(2027, 0, 1, 16, 59, 59))).toBe("2027-01-01");
    // 2027-01-01 17:00:00 UTC -> sudah 2027-01-02 00:00:00 WIB
    expect(formatDateWib(Date.UTC(2027, 0, 1, 17, 0, 0))).toBe("2027-01-02");
    expect(addDaysWib("2027-01-30", 3)).toBe("2027-02-02");
    expect(diffDaysWib("2027-01-01", "2027-01-31")).toBe(30);
    expect(formatDateWibIndo("2027-01-29")).toBe("29 Jan 2027");
  });

  test("isLessonInStudyGoalScope memfilter cakupan kurikulum KANA..N2 tanpa N1", () => {
    expect(isLessonInStudyGoalScope("BASIC", "KANA")).toBe(true);
    expect(isLessonInStudyGoalScope("N5", "KANA")).toBe(false);
    expect(isLessonInStudyGoalScope("N5", "N5")).toBe(true);
    expect(isLessonInStudyGoalScope("N4", "N5")).toBe(false);
    expect(isLessonInStudyGoalScope("N2", "N2")).toBe(true);
    expect(isLessonInStudyGoalScope("N1", "N2")).toBe(false);
  });

  test("getStudyIntensityBadge dan calculateStudyGoalMetrics untuk mode deadline & daily_quota", () => {
    expect(getStudyIntensityBadge(3).id).toBe("santai");
    expect(getStudyIntensityBadge(8).id).toBe("ideal");
    expect(getStudyIntensityBadge(20).id).toBe("intensif");
    const superBadge = getStudyIntensityBadge(30);
    expect(superBadge.id).toBe("super_intensif");
    expect(superBadge.advice).not.toBeNull();

    const deadlineRes = calculateStudyGoalMetrics({
      goalMode: "deadline",
      totalInScope: 1115,
      masteredInScope: 15,
      targetDays: 180,
      todayWib: "2027-01-01",
      avgDaily7d: 5,
    });
    expect(deadlineRes.remaining).toBe(1100);
    expect(deadlineRes.dailyTargetCount).toBe(7); // ceil(1100 / 180)
    expect(deadlineRes.intensity.id).toBe("ideal");
    expect(deadlineRes.estimatedDaysAtPace).toBe(220);

    const quotaRes = calculateStudyGoalMetrics({
      goalMode: "daily_quota",
      totalInScope: 195,
      masteredInScope: 95,
      dailyTargetCount: 10,
      todayWib: "2027-01-01",
    });
    expect(quotaRes.remaining).toBe(100);
    expect(quotaRes.estimatedDays).toBe(10);
    expect(quotaRes.estimatedFinishDateWib).toBe("2027-01-11");
  });

  test("buildTodayQueue mengutamakan huruf selesai hari ini lalu learning sebelum new", () => {
    const queue = buildTodayQueue({
      lessonsInScope: [
        {
          id: "l1",
          symbol: "あ",
          reading: "a",
          meaning: "a",
          category: "hiragana",
          jlptLevel: "BASIC",
          orderIndex: 1,
        },
        {
          id: "l2",
          symbol: "い",
          reading: "i",
          meaning: "i",
          category: "hiragana",
          jlptLevel: "BASIC",
          orderIndex: 2,
        },
        {
          id: "l3",
          symbol: "う",
          reading: "u",
          meaning: "u",
          category: "hiragana",
          jlptLevel: "BASIC",
          orderIndex: 3,
        },
        {
          id: "l4",
          symbol: "え",
          reading: "e",
          meaning: "e",
          category: "hiragana",
          jlptLevel: "BASIC",
          orderIndex: 4,
        },
      ],
      progressMap: new Map([
        ["l1", { status: "mastered", firstMasteredDateWib: "2027-01-01" }],
        ["l2", { status: "mastered", firstMasteredDateWib: "2026-12-31" }],
        ["l4", { status: "learning", firstMasteredDateWib: null }],
      ]),
      todayWib: "2027-01-01",
      dailyTargetCount: 3,
    });

    expect(queue.map((q) => q.lessonId)).toEqual(["l1", "l4", "l3"]);
    expect(queue[0]?.completedToday).toBe(true);
    expect(queue[1]?.completedToday).toBe(false);
  });

  test("resolveLessonMasteryTransition mencegah farming dan mengurangi hitungan jujur di hari yang sama", () => {
    // Pertama kali mastered -> +1
    expect(
      resolveLessonMasteryTransition({
        prevStatus: "learning",
        prevFirstMasteredDateWib: null,
        nextStatus: "mastered",
        todayWib: "2027-01-01",
        dailyTargetClaimedToday: false,
      }),
    ).toEqual({ firstMasteredDateWib: "2027-01-01", newMasteredDelta: 1 });

    // Batal di hari sama sebelum klaim -> -1 & reset tanggal
    expect(
      resolveLessonMasteryTransition({
        prevStatus: "mastered",
        prevFirstMasteredDateWib: "2027-01-01",
        nextStatus: "learning",
        todayWib: "2027-01-01",
        dailyTargetClaimedToday: false,
      }),
    ).toEqual({ firstMasteredDateWib: null, newMasteredDelta: -1 });

    // Batal setelah klaim -> -1 namun pertahankan tanggal (anti-farming)
    expect(
      resolveLessonMasteryTransition({
        prevStatus: "mastered",
        prevFirstMasteredDateWib: "2027-01-01",
        nextStatus: "learning",
        todayWib: "2027-01-01",
        dailyTargetClaimedToday: true,
      }),
    ).toEqual({ firstMasteredDateWib: "2027-01-01", newMasteredDelta: -1 });

    // Mastered ulang setelah sebelumnya pernah mastered di tanggal tersimpan -> 0
    expect(
      resolveLessonMasteryTransition({
        prevStatus: "learning",
        prevFirstMasteredDateWib: "2026-12-25",
        nextStatus: "mastered",
        todayWib: "2027-01-01",
        dailyTargetClaimedToday: false,
      }),
    ).toEqual({ firstMasteredDateWib: "2026-12-25", newMasteredDelta: 0 });
  });

  test("streak WIB: lanjutan, putus, dan rollback jujur", () => {
    expect(
      resolveActiveStreak(
        { currentStreak: 4, lastStreakDate: "2026-12-31" },
        "2027-01-01",
      ),
    ).toBe(4);
    expect(
      resolveActiveStreak(
        { currentStreak: 4, lastStreakDate: "2026-12-30" },
        "2027-01-01",
      ),
    ).toBe(0);

    const next = computeNextStreakState({
      currentStreak: 6,
      longestStreak: 6,
      lastStreakDate: "2026-12-31",
      todayWib: "2027-01-01",
      targetMet: true,
      dailyTargetClaimedToday: false,
    });
    expect(next).toEqual({
      currentStreak: 7,
      longestStreak: 7,
      lastStreakDate: "2027-01-01",
    });

    const rolled = computeNextStreakState({
      currentStreak: 7,
      longestStreak: 7,
      lastStreakDate: "2027-01-01",
      todayWib: "2027-01-01",
      targetMet: false,
      dailyTargetClaimedToday: false,
    });
    expect(rolled).toEqual({
      currentStreak: 6,
      longestStreak: 7,
      lastStreakDate: "2026-12-31",
    });
  });

  test("evaluateDailyMissions menilai 5 misi termasuk all_clear dan streak_7", () => {
    const missions = evaluateDailyMissions({
      log: {
        newMasteredCount: 5,
        dojoPracticesCount: 0,
        dojoQuizzesCount: 1,
        questionsCorrectCount: 4,
        skillsCastCount: 1,
        targetSnapshotCount: 5,
      },
      activeStreak: 7,
      claimedKeys: new Set(["dojo_practice"]),
    });
    const byKey = new Map(missions.map((m) => [m.key, m]));
    expect(byKey.get("daily_target")?.canClaim).toBe(true);
    expect(byKey.get("dojo_practice")?.completed).toBe(true);
    expect(byKey.get("dojo_practice")?.claimed).toBe(true);
    expect(byKey.get("dojo_practice")?.canClaim).toBe(false);
    expect(byKey.get("combat_skill")?.canClaim).toBe(true);
    expect(byKey.get("all_clear")?.canClaim).toBe(true);
    expect(byKey.get("streak_7")?.canClaim).toBe(true);
  });

  test("buildStudyChartSeries menyusun 30 hari, 7 hari, rata-rata, dan kurva kumulatif", () => {
    const series = buildStudyChartSeries({
      logs: [
        {
          dateWib: "2027-01-01",
          newMasteredCount: 7,
          targetSnapshotCount: 5,
          targetMet: true,
        },
        {
          dateWib: "2026-12-31",
          newMasteredCount: 7,
          targetSnapshotCount: 5,
          targetMet: true,
        },
      ],
      todayWib: "2027-01-01",
      currentDailyTarget: 5,
      masteredInScope: 20,
      totalInScope: 195,
    });
    expect(series.daily30.length).toBe(30);
    expect(series.daily7.length).toBe(7);
    expect(series.avgDaily7d).toBe(2); // 14 / 7
    expect(series.cumulative30[29]?.actualMastered).toBe(20);
    expect(series.cumulative30[28]?.actualMastered).toBe(13);
    expect(series.cumulative30[27]?.actualMastered).toBe(6);
  });

  test("resolveBulkLessonMasteryTransition menjaga anti-farming dan pengurangan jujur hari sama", () => {
    // Bulk-mark ke mastered -> sentinel "bulk" dan delta 0
    const bulkMastered = resolveBulkLessonMasteryTransition({
      prevStatus: "new",
      prevFirstMasteredDateWib: null,
      nextStatus: "mastered",
      todayWib: "2027-01-01",
      dailyTargetClaimedToday: false,
    });
    expect(bulkMastered).toEqual({
      firstMasteredDateWib: BULK_MASTERED_SENTINEL,
      newMasteredDelta: 0,
    });

    // Huruf hasil bulk tidak masuk sebagai selesai hari ini di buildTodayQueue
    const queue = buildTodayQueue({
      lessonsInScope: [
        {
          id: "l1",
          symbol: "あ",
          reading: "a",
          meaning: "a",
          category: "hiragana",
          jlptLevel: "BASIC",
          orderIndex: 1,
        },
        {
          id: "l2",
          symbol: "い",
          reading: "i",
          meaning: "i",
          category: "hiragana",
          jlptLevel: "BASIC",
          orderIndex: 2,
        },
      ],
      progressMap: new Map([
        ["l1", { status: "mastered", firstMasteredDateWib: "bulk" }],
      ]),
      todayWib: "2027-01-01",
      dailyTargetCount: 2,
    });
    expect(queue.map((q) => q.lessonId)).toEqual(["l2"]);

    // Bulk-demote dari "bulk" lalu single-mark mastered -> tetap delta 0 (anti-farming)
    const demotedBulk = resolveBulkLessonMasteryTransition({
      prevStatus: "mastered",
      prevFirstMasteredDateWib: "bulk",
      nextStatus: "learning",
      todayWib: "2027-01-01",
      dailyTargetClaimedToday: false,
    });
    expect(demotedBulk).toEqual({
      firstMasteredDateWib: "bulk",
      newMasteredDelta: 0,
    });
    expect(
      resolveLessonMasteryTransition({
        prevStatus: "learning",
        prevFirstMasteredDateWib: demotedBulk.firstMasteredDateWib,
        nextStatus: "mastered",
        todayWib: "2027-01-01",
        dailyTargetClaimedToday: false,
      }),
    ).toEqual({ firstMasteredDateWib: "bulk", newMasteredDelta: 0 });

    // Bulk-demote huruf yang baru mastered hari ini -> pengurangan jujur -1
    expect(
      resolveBulkLessonMasteryTransition({
        prevStatus: "mastered",
        prevFirstMasteredDateWib: "2027-01-01",
        nextStatus: "new",
        todayWib: "2027-01-01",
        dailyTargetClaimedToday: false,
      }),
    ).toEqual({ firstMasteredDateWib: null, newMasteredDelta: -1 });
  });
});
