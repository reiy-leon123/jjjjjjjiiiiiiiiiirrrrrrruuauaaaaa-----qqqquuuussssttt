import { describe, expect, it } from "bun:test";
import { HIRAGANA_STROKE_DATA } from "@/db/strokes/hiragana";
import { KANJI_N5_STROKE_DATA_A } from "@/db/strokes/kanji-n5-a";
import {
  evaluateHandwritingStrokes,
  getSkillWritingTimeLimitSec,
  normalizeReferenceStrokes,
  parseKanjiVgPathToPolyline,
  type UserStrokeInput,
} from "@/lib/stroke-evaluator";

function transformStrokes(
  strokes: UserStrokeInput[],
  scale: number,
  offsetX: number,
  offsetY: number,
): UserStrokeInput[] {
  return strokes.map((s) =>
    s.map((pt) => ({
      x: Math.max(0, Math.min(100, pt.x * scale + offsetX)),
      y: Math.max(0, Math.min(100, pt.y * scale + offsetY)),
    })),
  );
}

describe("stroke-evaluator", () => {
  it("mengurai path KanjiVG dengan angka negatif menempel dan perintah relatif", () => {
    const aPaths = HIRAGANA_STROKE_DATA["lesson-hira-a"] ?? [];
    expect(aPaths.length).toBe(3);

    const first = parseKanjiVgPathToPolyline(String(aPaths[0]));
    expect(first.length).toBeGreaterThan(10);
    // Semua koordinat berada dekat viewBox 0..109
    for (const pt of first) {
      expect(Number.isFinite(pt.x)).toBe(true);
      expect(Number.isFinite(pt.y)).toBe(true);
      expect(pt.x).toBeGreaterThanOrEqual(0);
      expect(pt.x).toBeLessThanOrEqual(115);
      expect(pt.y).toBeGreaterThanOrEqual(0);
      expect(pt.y).toBeLessThanOrEqual(115);
    }
  });

  it("memberikan grade perfect (>=90) untuk jiplakan persis", () => {
    const ref = HIRAGANA_STROKE_DATA["lesson-hira-a"] ?? [];
    const user = normalizeReferenceStrokes(ref);
    const result = evaluateHandwritingStrokes(user, ref);

    expect(result.sanityRejected).toBe(false);
    expect(result.grade).toBe("perfect");
    expect(result.score).toBeGreaterThanOrEqual(90);
    expect(result.weakRefIndices).toHaveLength(0);
  });

  it("tahan terhadap pergeseran posisi dan perubahan skala (rasio aspek terjaga)", () => {
    const ref = HIRAGANA_STROKE_DATA["lesson-hira-a"] ?? [];
    const user = transformStrokes(normalizeReferenceStrokes(ref), 0.65, 18, 14);
    const result = evaluateHandwritingStrokes(user, ref);

    expect(result.sanityRejected).toBe(false);
    expect(result.grade).toBe("perfect");
    expect(result.score).toBeGreaterThanOrEqual(80);
  });

  it("tetap meluluskan (>=80) bila 1 pasang urutan guratan tertukar pada tulisan rapi", () => {
    const ref = KANJI_N5_STROKE_DATA_A["lesson-kanji-kane"] ?? [];
    const user = normalizeReferenceStrokes(ref);
    expect(user.length).toBe(8);

    // Tukar guratan ke-3 dan ke-4
    const swapped = [...user];
    const s2 = swapped[2];
    const s3 = swapped[3];
    if (s2 && s3) {
      swapped[2] = s3;
      swapped[3] = s2;
    }

    const result = evaluateHandwritingStrokes(swapped, ref);
    expect(result.sanityRejected).toBe(false);
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.grade).toBe("perfect");
  });

  it("memberi penalti moderat dan tips arah Indonesia ketika guratan ditarik terbalik", () => {
    const ref = KANJI_N5_STROKE_DATA_A["lesson-kanji-hi"] ?? [];
    const user = normalizeReferenceStrokes(ref);
    // Balik guratan horizontal ke-3 dan ke-4 (dari kanan ke kiri)
    const reversed = user.map((stroke, idx) =>
      idx === 2 ? [...stroke].reverse() : stroke,
    );

    const result = evaluateHandwritingStrokes(reversed, ref);
    expect(result.sanityRejected).toBe(false);
    expect(result.score).toBeGreaterThan(40);
    expect(result.score).toBeLessThan(98);
    expect(result.matches.some((m) => m.isReversed)).toBe(true);
    expect(result.tips.some((t) => t.includes("idealnya ditarik"))).toBe(true);
  });

  it("toleran terhadap selisih ±1 guratan pada Kanji >= 6 guratan", () => {
    const ref = KANJI_N5_STROKE_DATA_A["lesson-kanji-kane"] ?? [];
    const user = normalizeReferenceStrokes(ref);
    // Hapus 1 guratan terakhir (7/8 guratan)
    const minusOne = user.slice(0, 7);
    const result = evaluateHandwritingStrokes(minusOne, ref);

    expect(result.sanityRejected).toBe(false);
    expect(result.strokeCountExpected).toBe(8);
    expect(result.strokeCountDrawn).toBe(7);
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.tips.some((t) => t.includes("Kurang 1 guratan"))).toBe(true);
  });

  it("menolak kanvas kosong, titik pendek, dan coretan acak (anti-scribble)", () => {
    const ref = HIRAGANA_STROKE_DATA["lesson-hira-a"] ?? [];

    const empty = evaluateHandwritingStrokes([], ref);
    expect(empty.sanityRejected).toBe(true);
    expect(empty.score).toBe(0);

    const dot = evaluateHandwritingStrokes(
      [
        [
          { x: 50, y: 50 },
          { x: 50.5, y: 50.5 },
        ],
      ],
      ref,
    );
    expect(dot.sanityRejected).toBe(true);
    expect(dot.score).toBe(0);

    // Coretan zig-zag panjang melebihi 3.2x panjang referensi
    const scribbleStroke: UserStrokeInput = [];
    for (let i = 0; i < 40; i += 1) {
      scribbleStroke.push({ x: i % 2 === 0 ? 5 : 95, y: (i / 40) * 95 });
    }
    const scribble = evaluateHandwritingStrokes([scribbleStroke], ref);
    expect(scribble.sanityRejected).toBe(true);
    expect(scribble.score).toBe(0);
  });

  it("membatasi timer Tulis Huruf Jurus antara 25 hingga 35 detik", () => {
    expect(getSkillWritingTimeLimitSec(1)).toBe(25);
    expect(getSkillWritingTimeLimitSec(3)).toBe(26);
    expect(getSkillWritingTimeLimitSec(8)).toBe(32);
    expect(getSkillWritingTimeLimitSec(15)).toBe(35);
    expect(getSkillWritingTimeLimitSec(30)).toBe(35);
  });
});
