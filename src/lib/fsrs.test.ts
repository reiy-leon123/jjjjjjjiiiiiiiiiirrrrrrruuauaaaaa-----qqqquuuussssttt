import { describe, expect, test } from "bun:test";
import {
  classifyFsrsGrimoireGroup,
  type FsrsCardWithCounts,
  gradeFromAdventureAnswer,
  previewFsrsIntervals,
  scheduleFsrsCard,
  selectSmartCandidate,
} from "./fsrs";

describe("gradeFromAdventureAnswer", () => {
  test("memetakan hasil jawaban, timer, dan item bantu ke 4 rating AnkiDroid", () => {
    expect(
      gradeFromAdventureAnswer({
        isCorrect: false,
        isTimeout: false,
        remainingTimeRatio: 0.9,
        usedAssistItem: false,
      }),
    ).toBe(1);
    expect(
      gradeFromAdventureAnswer({
        isCorrect: true,
        isTimeout: true,
        remainingTimeRatio: 0,
        usedAssistItem: false,
      }),
    ).toBe(1);
    expect(
      gradeFromAdventureAnswer({
        isCorrect: true,
        isTimeout: false,
        remainingTimeRatio: 0.2,
        usedAssistItem: false,
      }),
    ).toBe(2);
    expect(
      gradeFromAdventureAnswer({
        isCorrect: true,
        isTimeout: false,
        remainingTimeRatio: 0.95,
        usedAssistItem: true,
      }),
    ).toBe(2);
    expect(
      gradeFromAdventureAnswer({
        isCorrect: true,
        isTimeout: false,
        remainingTimeRatio: 0.5,
        usedAssistItem: false,
      }),
    ).toBe(3);
    expect(
      gradeFromAdventureAnswer({
        isCorrect: true,
        isTimeout: false,
        remainingTimeRatio: 0.7,
        usedAssistItem: false,
      }),
    ).toBe(4);
  });
});

describe("scheduleFsrsCard & previewFsrsIntervals", () => {
  test("menggerakkan kartu melalui New -> Learning -> Review -> Relearning", () => {
    const t0 = 1_700_000_000_000;
    const step1 = scheduleFsrsCard(null, 3, t0);
    expect(step1.srsState).toBe("learning");
    expect(step1.reps).toBe(1);
    expect(step1.lastRating).toBe(3);
    expect(step1.nextReviewAt).toBeGreaterThan(t0);

    const step2 = scheduleFsrsCard(step1, 3, t0 + 10 * 60_000);
    expect(step2.srsState).toBe("review");
    expect(step2.scheduledDays).toBeGreaterThanOrEqual(1);

    const lapse = scheduleFsrsCard(step2, 1, t0 + 3 * 86_400_000);
    expect(lapse.srsState).toBe("relearning");
    expect(lapse.lapses).toBe(1);
    expect(lapse.lastRating).toBe(1);
  });

  test("previewFsrsIntervals menghasilkan 4 label interval yang tidak kosong", () => {
    const now = 1_700_000_000_000;
    const previews = previewFsrsIntervals(null, now);
    expect(previews[1].length).toBeGreaterThan(0);
    expect(previews[2].length).toBeGreaterThan(0);
    expect(previews[3].length).toBeGreaterThan(0);
    expect(previews[4].length).toBeGreaterThan(0);
    expect(previews[4]).toContain("hari");
  });
});

describe("classifyFsrsGrimoireGroup", () => {
  test("mengelompokkan kartu weak, learning, dan mastered", () => {
    expect(
      classifyFsrsGrimoireGroup({
        srsState: "relearning",
        stability: 1,
        lastRating: 1,
        lapses: 1,
        correctCount: 2,
        wrongCount: 1,
      }),
    ).toBe("weak");
    expect(
      classifyFsrsGrimoireGroup({
        srsState: "review",
        stability: 7.5,
        lastRating: 4,
        lapses: 0,
        correctCount: 3,
        wrongCount: 0,
      }),
    ).toBe("mastered");
    expect(
      classifyFsrsGrimoireGroup({
        srsState: "learning",
        stability: 2,
        lastRating: 3,
        lapses: 0,
        correctCount: 1,
        wrongCount: 0,
      }),
    ).toBe("learning");
  });
});

describe("selectSmartCandidate", () => {
  const nowMs = 1_700_000_000_000;

  test("menghormati sibling burying dan jendela exclude 24 kartu", () => {
    const candidates = [
      { cardKey: "l:kanji-a:jp_to_romaji", lessonId: "kanji-a" },
      { cardKey: "l:kanji-a:jp_to_meaning", lessonId: "kanji-a" },
      { cardKey: "l:kanji-b:jp_to_romaji", lessonId: "kanji-b" },
    ];
    const pick = selectSmartCandidate({
      candidates,
      srsMap: new Map(),
      learningLessonIds: new Set(),
      excludeCardKeys: ["l:kanji-a:jp_to_romaji"],
      excludeLessonIds: ["kanji-a"],
      nowMs,
      rng: () => 0.1,
    });
    expect(pick?.candidate.cardKey).toBe("l:kanji-b:jp_to_romaji");
  });

  test("menahan kartu Again minimal 3 soal terakhir sebelum diulang", () => {
    const srsMap = new Map<string, FsrsCardWithCounts>([
      [
        "c-again",
        {
          srsState: "learning",
          stability: 0.2,
          difficulty: 6,
          elapsedDays: 0,
          scheduledDays: 0,
          reps: 1,
          lapses: 0,
          lastRating: 1,
          nextReviewAt: nowMs - 10_000,
          lastAnsweredAt: nowMs - 20_000,
          correctCount: 0,
          wrongCount: 1,
        },
      ],
    ]);
    const candidates = [
      { cardKey: "c-again", lessonId: null },
      { cardKey: "c-1", lessonId: null },
      { cardKey: "c-2", lessonId: null },
      { cardKey: "c-3", lessonId: null },
    ];
    const blocked = selectSmartCandidate({
      candidates,
      srsMap,
      learningLessonIds: new Set(),
      excludeCardKeys: ["c-again", "c-1"],
      nowMs,
      rng: () => 0,
    });
    expect(blocked?.candidate.cardKey).not.toBe("c-again");

    const allowed = selectSmartCandidate({
      candidates,
      srsMap,
      learningLessonIds: new Set(),
      excludeCardKeys: ["c-3", "c-2", "c-1"],
      nowMs,
      rng: () => 0,
    });
    expect(allowed?.candidate.cardKey).toBe("c-again");
    expect(allowed?.bucket).toBe("again_ready");
  });
});
