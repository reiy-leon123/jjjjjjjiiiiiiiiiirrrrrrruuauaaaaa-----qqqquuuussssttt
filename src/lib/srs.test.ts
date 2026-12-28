import { describe, expect, test } from "bun:test";
import {
  classifyGrimoireStatus,
  parseStrokeDataJson,
  type SrsHistoryRecord,
  type SrsQuestionCandidate,
  selectWeightedQuestion,
} from "./srs";

function fixedRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const val = values[index] ?? 0;
    index += 1;
    return val;
  };
}

describe("selectWeightedQuestion", () => {
  const nowMs = 1_000_000;
  const candidates: SrsQuestionCandidate[] = [
    { id: "q-weak", lessonId: null },
    { id: "q-dojo", lessonId: "lesson-a" },
    { id: "q-unseen", lessonId: "lesson-b" },
    { id: "q-review", lessonId: null },
  ];

  const baseHistory = new Map<string, SrsHistoryRecord>([
    [
      "q-weak",
      {
        questionId: "q-weak",
        correctCount: 1,
        wrongCount: 2,
        masteryScore: 0,
        nextReviewAt: nowMs + 60_000,
      },
    ],
    [
      "q-review",
      {
        questionId: "q-review",
        correctCount: 5,
        wrongCount: 0,
        masteryScore: 5,
        nextReviewAt: nowMs + 100_000_000,
      },
    ],
  ]);

  const learningLessons = new Set(["lesson-a"]);

  test("mengembalikan null saat tidak ada kandidat", () => {
    const result = selectWeightedQuestion({
      candidates: [],
      historyMap: baseHistory,
      learningLessonIds: learningLessons,
      nowMs,
    });
    expect(result).toBeNull();
  });

  test("memilih bucket sesuai bobot 50% weak_due, 30% dojo_learning, 20% unseen", () => {
    const weakPick = selectWeightedQuestion({
      candidates,
      historyMap: baseHistory,
      learningLessonIds: learningLessons,
      nowMs,
      rng: fixedRng([0.1, 0]),
    });
    expect(weakPick).toEqual({
      question: { id: "q-weak", lessonId: null },
      bucket: "weak_due",
    });

    const dojoPick = selectWeightedQuestion({
      candidates,
      historyMap: baseHistory,
      learningLessonIds: learningLessons,
      nowMs,
      rng: fixedRng([0.55, 0]),
    });
    expect(dojoPick).toEqual({
      question: { id: "q-dojo", lessonId: "lesson-a" },
      bucket: "dojo_learning",
    });

    const unseenPick = selectWeightedQuestion({
      candidates,
      historyMap: baseHistory,
      learningLessonIds: learningLessons,
      nowMs,
      rng: fixedRng([0.85, 0]),
    });
    expect(unseenPick).toEqual({
      question: { id: "q-unseen", lessonId: "lesson-b" },
      bucket: "unseen",
    });
  });

  test("menormalisasi bobot saat bucket dojo_learning kosong", () => {
    const onlyWeakAndUnseen = candidates.filter((q) => q.id !== "q-dojo");
    // totalWeight = 0.5 + 0.2 = 0.7 -> 0.5/0.7 ~= 0.714
    const pickWeak = selectWeightedQuestion({
      candidates: onlyWeakAndUnseen,
      historyMap: baseHistory,
      learningLessonIds: new Set(),
      nowMs,
      rng: fixedRng([0.7, 0]),
    });
    expect(pickWeak?.bucket).toBe("weak_due");

    const pickUnseen = selectWeightedQuestion({
      candidates: onlyWeakAndUnseen,
      historyMap: baseHistory,
      learningLessonIds: new Set(),
      nowMs,
      rng: fixedRng([0.75, 0]),
    });
    expect(pickUnseen?.bucket).toBe("unseen");
  });

  test("memasukkan soal yang sudah jatuh tempo (nextReviewAt <= nowMs) ke weak_due", () => {
    const dueHistory = new Map<string, SrsHistoryRecord>([
      [
        "q-due",
        {
          questionId: "q-due",
          correctCount: 5,
          wrongCount: 0,
          masteryScore: 4,
          nextReviewAt: nowMs - 1,
        },
      ],
    ]);
    const pick = selectWeightedQuestion({
      candidates: [{ id: "q-due", lessonId: null }],
      historyMap: dueHistory,
      learningLessonIds: new Set(),
      nowMs,
      rng: fixedRng([0.1, 0]),
    });
    expect(pick?.bucket).toBe("weak_due");
    expect(pick?.question.id).toBe("q-due");
  });

  test("fallback ke review_pool saat seluruh soal sudah dikuasai dan belum jatuh tempo", () => {
    const pool: SrsQuestionCandidate[] = [
      { id: "q-late", lessonId: null },
      { id: "q-soon", lessonId: null },
    ];
    const history = new Map<string, SrsHistoryRecord>([
      [
        "q-late",
        {
          questionId: "q-late",
          correctCount: 5,
          wrongCount: 0,
          masteryScore: 5,
          nextReviewAt: nowMs + 900_000,
        },
      ],
      [
        "q-soon",
        {
          questionId: "q-soon",
          correctCount: 4,
          wrongCount: 0,
          masteryScore: 4,
          nextReviewAt: nowMs + 100_000,
        },
      ],
    ]);
    const pick = selectWeightedQuestion({
      candidates: pool,
      historyMap: history,
      learningLessonIds: new Set(),
      nowMs,
      rng: fixedRng([0]),
    });
    expect(pick?.bucket).toBe("review_pool");
    expect(pick?.question.id).toBe("q-soon");
  });

  test("menghormati excludeIds bila masih ada kandidat lain dan fallback bila semua ter-exclude", () => {
    const small: SrsQuestionCandidate[] = [
      { id: "q-1", lessonId: null },
      { id: "q-2", lessonId: null },
    ];
    const pick = selectWeightedQuestion({
      candidates: small,
      historyMap: new Map(),
      learningLessonIds: new Set(),
      excludeIds: new Set(["q-1"]),
      nowMs,
      rng: fixedRng([0, 0]),
    });
    expect(pick?.question.id).toBe("q-2");

    const fallback = selectWeightedQuestion({
      candidates: [{ id: "q-1", lessonId: null }],
      historyMap: new Map(),
      learningLessonIds: new Set(),
      excludeIds: new Set(["q-1"]),
      nowMs,
      rng: fixedRng([0, 0]),
    });
    expect(fallback?.question.id).toBe("q-1");
  });
});

describe("classifyGrimoireStatus", () => {
  test("mengelompokkan soal lemah, sedang dipelajari, dan dikuasai secara tepat", () => {
    expect(
      classifyGrimoireStatus({
        correctCount: 1,
        wrongCount: 2,
        masteryScore: 0,
      }),
    ).toBe("weak");
    expect(
      classifyGrimoireStatus({
        correctCount: 1,
        wrongCount: 1,
        masteryScore: 1,
      }),
    ).toBe("weak");
    expect(
      classifyGrimoireStatus({
        correctCount: 1,
        wrongCount: 0,
        masteryScore: 1,
      }),
    ).toBe("learning");
    expect(
      classifyGrimoireStatus({
        correctCount: 3,
        wrongCount: 1,
        masteryScore: 3,
      }),
    ).toBe("learning");
    expect(
      classifyGrimoireStatus({
        correctCount: 4,
        wrongCount: 0,
        masteryScore: 4,
      }),
    ).toBe("mastered");
  });
});

describe("parseStrokeDataJson", () => {
  test("mem-parse data guratan valid dan menolak null/corrupt/stroke 1 titik", () => {
    expect(parseStrokeDataJson(null)).toEqual([]);
    expect(parseStrokeDataJson("not-json")).toEqual([]);
    expect(parseStrokeDataJson("{}")).toEqual([]);
    expect(
      parseStrokeDataJson(
        JSON.stringify([
          [[10, 20]], // hanya 1 titik -> ditolak
          [
            [-5, 25],
            [120, 80],
          ], // di-clamp ke 0..100
          "invalid",
        ]),
      ),
    ).toEqual([
      [
        [0, 25],
        [100, 80],
      ],
    ]);
  });
});
