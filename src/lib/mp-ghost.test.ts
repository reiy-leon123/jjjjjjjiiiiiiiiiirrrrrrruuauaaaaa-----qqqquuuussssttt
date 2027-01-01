import { describe, expect, test } from "bun:test";
import { getHeroGender } from "./assets";
import { buildSyntheticGhostProfile } from "./mp-ghost";

describe("mp-ghost (Cold-Start Synthetic NPC)", () => {
  test("menghasilkan 11 timing ronde valid dengan nama sesuai pangkat", () => {
    const minarai = buildSyntheticGhostProfile("N5", 0, 7);
    const aruji = buildSyntheticGhostProfile("N1", 2100, 8);

    expect(minarai.name).toBe("Kage Minarai");
    expect(minarai.isSynthetic).toBe(true);
    expect(minarai.heroId).toBe("onmyouji");
    expect(minarai.gender).toBe(getHeroGender("onmyouji"));
    expect(minarai.roundTimings.length).toBe(11);

    expect(aruji.name).toBe("Kage Aruji");
    expect(aruji.isSynthetic).toBe(true);
    expect(aruji.heroId).toBe("kenji");
    expect(aruji.gender).toBe(getHeroGender("kenji"));
    expect(aruji.roundTimings.length).toBe(11);

    for (const t of [...minarai.roundTimings, ...aruji.roundTimings]) {
      expect(typeof t.correct).toBe("boolean");
      expect(t.answerMs).toBeGreaterThanOrEqual(1200);
      expect(t.answerMs).toBeLessThanOrEqual(9000);
    }
  });

  test("kecepatan rata-rata NPC meningkat (answerMs lebih kecil) di pangkat lebih tinggi", () => {
    const avgMs = (mmr: number) => {
      let sum = 0;
      let count = 0;
      for (let seed = 1; seed <= 25; seed += 1) {
        const profile = buildSyntheticGhostProfile("N3", mmr, seed);
        for (const t of profile.roundTimings) {
          sum += t.answerMs;
          count += 1;
        }
      }
      return sum / count;
    };

    const avgCorrect = (mmr: number) => {
      let correct = 0;
      let total = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        const profile = buildSyntheticGhostProfile("N3", mmr, seed);
        for (const t of profile.roundTimings) {
          if (t.correct) correct += 1;
          total += 1;
        }
      }
      return correct / total;
    };

    expect(avgMs(2100)).toBeLessThan(avgMs(100));
    expect(avgCorrect(2100)).toBeGreaterThan(avgCorrect(100));
  });
});
