import { describe, expect, test } from "bun:test";
import {
  type PreparedAdventureCandidate,
  pickStagePrioritizedCandidates,
} from "./question-engine";
import {
  type CurriculumLessonInput,
  computeStageCurriculum,
} from "./stage-curriculum";

function makeLessons(
  count: number,
  category: CurriculumLessonInput["category"],
  jlptLevel: CurriculumLessonInput["jlptLevel"],
  startOrder: number,
  prefix: string,
): CurriculumLessonInput[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-${idx + 1}`,
    category,
    jlptLevel,
    symbol: `${prefix[0] ?? "X"}${idx + 1}`,
    reading: `r${idx + 1}`,
    meaning: `arti ${idx + 1}`,
    mnemonicTrick: `trik ${idx + 1}`,
    orderIndex: startOrder + idx,
  }));
}

describe("computeStageCurriculum", () => {
  test("N5 membagi Hiragana di Bab 1 (Stage 1-5), Katakana di Bab 2 (Stage 6-10), dan Kanji di Bab 3-4", () => {
    const n5Lessons = [
      ...makeLessons(46, "hiragana", "BASIC", 1, "hira"),
      ...makeLessons(46, "katakana", "BASIC", 101, "kata"),
      ...makeLessons(103, "kanji", "N5", 201, "kn5"),
    ];

    const s1 = computeStageCurriculum("N5", 1, n5Lessons);
    expect(s1.isBossExamStage).toBe(false);
    expect(s1.targetLessons.length).toBeGreaterThanOrEqual(11);
    expect(s1.targetLessons.every((l) => l.category === "hiragana")).toBe(true);
    expect(s1.reviewLessons.length).toBe(0);

    const s5 = computeStageCurriculum("N5", 5, n5Lessons);
    expect(s5.isBossExamStage).toBe(true);
    expect(s5.targetLessons.length).toBe(46);
    expect(s5.targetLessons.every((l) => l.category === "hiragana")).toBe(true);

    const s6 = computeStageCurriculum("N5", 6, n5Lessons);
    expect(s6.isBossExamStage).toBe(false);
    expect(s6.targetLessons.every((l) => l.category === "katakana")).toBe(true);
    expect(s6.reviewLessons.length).toBe(46);

    const s10 = computeStageCurriculum("N5", 10, n5Lessons);
    expect(s10.isBossExamStage).toBe(true);
    expect(s10.targetLessons.length).toBe(46);
    expect(s10.targetLessons.every((l) => l.category === "katakana")).toBe(
      true,
    );

    const s11 = computeStageCurriculum("N5", 11, n5Lessons);
    expect(s11.targetLessons.every((l) => l.category === "kanji")).toBe(true);
    expect(s11.reviewLessons.length).toBe(92);

    const s21 = computeStageCurriculum("N5", 21, n5Lessons);
    expect(s21.isReviewMasterStage).toBe(true);
  });

  test("N4 Stage 10 menampilkan seluruh 50 Kanji ujian Bab 2 dan review Bab 1", () => {
    const n4Lessons = makeLessons(200, "kanji", "N4", 401, "kn4");
    const s10 = computeStageCurriculum("N4", 10, n4Lessons);
    expect(s10.isBossExamStage).toBe(true);
    expect(s10.targetLessons.length).toBe(50);
    expect(s10.targetLessons[0]?.id).toBe("kn4-51");
    expect(s10.reviewLessons.length).toBe(50);
  });

  test("N3 memetakan 8 tema Kanji masing-masing 45 huruf ke siklus 5 Stage", () => {
    const n3Lessons = makeLessons(360, "kanji", "N3", 1001, "kn3");
    const s1 = computeStageCurriculum("N3", 1, n3Lessons);
    const s5 = computeStageCurriculum("N3", 5, n3Lessons);
    expect(s1.targetLessons.length).toBeGreaterThanOrEqual(11);
    expect(s5.isBossExamStage).toBe(true);
    expect(s5.targetLessons.length).toBe(45);
  });
});

describe("pickStagePrioritizedCandidates (75% target / 25% review)", () => {
  const makeCand = (
    id: string,
    lessonId: string | null,
    category: PreparedAdventureCandidate["category"],
  ): PreparedAdventureCandidate => ({
    cardKey: `q:${id}`,
    id,
    jlptLevel: "N5",
    category,
    difficulty: "normal",
    questionFormat: "mcq",
    direction: "jp_to_romaji",
    prompt: "Tes",
    subPrompt: "あ",
    options: ["a", "i", "u", "e"],
    lessonId,
    audioUrl: null,
    isBossRage: false,
    timeLimitSec: 10,
    sealedAnswer: "sealed",
  });

  test("memilih target stage saat roll < 0.75 dan review saat roll >= 0.75", () => {
    const candidates = [
      makeCand("t1", "l-target-1", "hiragana"),
      makeCand("r1", "l-review-1", "hiragana"),
    ];
    const targets = new Set(["l-target-1"]);
    const reviews = new Set(["l-review-1"]);
    const cats = new Set<PreparedAdventureCandidate["category"]>(["hiragana"]);

    const pickedTarget = pickStagePrioritizedCandidates({
      candidates,
      targetLessonIds: targets,
      reviewLessonIds: reviews,
      preferredCategories: cats,
      rng: () => 0.2,
    });
    expect(pickedTarget.map((c) => c.id)).toEqual(["t1"]);

    const pickedReview = pickStagePrioritizedCandidates({
      candidates,
      targetLessonIds: targets,
      reviewLessonIds: reviews,
      preferredCategories: cats,
      rng: () => 0.85,
    });
    expect(pickedReview.map((c) => c.id)).toEqual(["r1"]);
  });
});
