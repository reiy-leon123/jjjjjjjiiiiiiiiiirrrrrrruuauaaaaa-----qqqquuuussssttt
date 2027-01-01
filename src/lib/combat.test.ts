import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { JLPT_LEVELS } from "@/db/schema";
import {
  getMvBattlerMotionRects,
  isAnimatedBattlerSheet,
  isCompactBattlerSheet,
  isMvBattlerSheet,
  KENJI_SPRITE_FRAMES,
  YUKI_SPRITE_FRAMES,
} from "./assets";
import {
  applyGuardBreakToMonsterDamage,
  applySpiritGaugeGain,
  calculateBossRageFailure,
  calculateBossRagePlayerDamage,
  calculateBossRagePlayerHeal,
  calculateCheckpointHeal,
  calculateCoinReward,
  calculateExpAndLevelUp,
  calculateHeroSkillOutcome,
  calculateMonsterDamage,
  calculatePlayerDamage,
  calculateSpiritGaugeGain,
  calculateSrsNextReview,
  getBossForStage,
  getBossRageTimeLimitSec,
  getHighestUnlockedStage,
  getMonsterForEncounter,
  getQuestionTimeLimitSec,
  getShortcutAmbushMiniBoss,
  getStageDifficultyProfile,
  getStageEnderForStage,
  getStageEnderTier,
  isBossCheckpointSegment,
  shouldTriggerBossRage,
} from "./combat";
import { resolveAdventureAssetManifest } from "./sprite-manifest";

describe("calculatePlayerDamage", () => {
  test("menghitung damage normal dan batas Critical Hit >= 0.70", () => {
    expect(calculatePlayerDamage(15, 0.69)).toEqual({
      damage: 15,
      isCritical: false,
    });
    expect(calculatePlayerDamage(15, 0.7)).toEqual({
      damage: 23,
      isCritical: true,
    });
    expect(calculatePlayerDamage(15, 1.0)).toEqual({
      damage: 23,
      isCritical: true,
    });
    expect(calculatePlayerDamage(15, 0.8, 5)).toEqual({
      damage: 30,
      isCritical: true,
    });
    expect(calculatePlayerDamage(15, Number.NaN)).toEqual({
      damage: 15,
      isCritical: false,
    });
  });
});

describe("calculateMonsterDamage", () => {
  test("menjaga damage minimum 2 dan diskon shortcut 0.7x", () => {
    expect(calculateMonsterDamage(14, 5)).toBe(9);
    expect(calculateMonsterDamage(4, 10)).toBe(2);
    expect(calculateMonsterDamage(14, 5, { isShortcutFail: true })).toBe(4);
    expect(calculateMonsterDamage(10, 5, { isShortcutFail: true })).toBe(2);
    expect(calculateMonsterDamage(20, 5, { armorBonus: 3 })).toBe(12);
  });
});

describe("calculateExpAndLevelUp", () => {
  test("menaikkan level ganda bila EXP berlebih dan memulihkan HP penuh", () => {
    const res = calculateExpAndLevelUp(
      { level: 1, exp: 40, maxHp: 100, atk: 15, def: 5 },
      22,
      120,
    );
    // Lv1 butuh 50 (sisa 110) -> Lv2 butuh 100 (sisa 10) -> Lv3
    expect(res.level).toBe(3);
    expect(res.exp).toBe(10);
    expect(res.maxHp).toBe(120);
    expect(res.atk).toBe(21);
    expect(res.def).toBe(7);
    expect(res.currentHp).toBe(120);
    expect(res.leveledUp).toBe(true);
    expect(res.levelsGained).toBe(2);
    expect(res.expToNextLevel).toBe(150);
  });

  test("tidak mengubah HP jika belum naik level", () => {
    const res = calculateExpAndLevelUp(
      { level: 1, exp: 10, maxHp: 100, atk: 15, def: 5 },
      65,
      15,
    );
    expect(res.level).toBe(1);
    expect(res.exp).toBe(25);
    expect(res.currentHp).toBe(65);
    expect(res.leveledUp).toBe(false);
  });
});

describe("calculateCheckpointHeal & timers & SRS", () => {
  test("memulihkan 50% maxHp dan tidak melebihi maxHp", () => {
    expect(calculateCheckpointHeal(20, 100)).toBe(70);
    expect(calculateCheckpointHeal(80, 100)).toBe(100);
  });

  test("memberi batas timer sesuai PRD", () => {
    expect(getQuestionTimeLimitSec("N5", "hiragana", "normal")).toBe(10);
    expect(getQuestionTimeLimitSec("N5", "vocab", "shortcut")).toBe(8);
    expect(getQuestionTimeLimitSec("N3", "kanji", "boss")).toBe(12);
    expect(getQuestionTimeLimitSec("N2", "kanji", "normal")).toBe(12);
    expect(getQuestionTimeLimitSec("N1", "kanji", "normal")).toBe(12);
    expect(getQuestionTimeLimitSec("N1", "vocab", "normal")).toBe(10);
  });

  test("menghitung jadwal review SRS ringan sesuai PRD Fase 3", () => {
    const now = 1_000_000;
    const hourMs = 60 * 60 * 1000;
    expect(calculateSrsNextReview(now, 2, false)).toEqual({
      masteryScore: 1,
      nextReviewAt: now + 10 * 60 * 1000,
    });
    expect(calculateSrsNextReview(now, 0, false)).toEqual({
      masteryScore: 0,
      nextReviewAt: now + 10 * 60 * 1000,
    });
    expect(calculateSrsNextReview(now, 0, true)).toEqual({
      masteryScore: 1,
      nextReviewAt: now + 12 * hourMs,
    });
    expect(calculateSrsNextReview(now, 4, true)).toEqual({
      masteryScore: 5,
      nextReviewAt: now + 60 * hourMs,
    });
    expect(calculateSrsNextReview(now, 5, true)).toEqual({
      masteryScore: 5,
      nextReviewAt: now + 60 * hourMs,
    });
  });
});

describe("getMonsterForEncounter", () => {
  const bounds: Record<
    (typeof JLPT_LEVELS)[number],
    [number, number, number, number]
  > = {
    N5: [30, 45, 12, 16],
    N4: [45, 60, 18, 22],
    N3: [60, 80, 24, 30],
    N2: [80, 100, 32, 38],
    N1: [100, 130, 40, 50],
  };

  test("menskalakan HP bertahap antar Stage sementara ATK tetap dalam batas aman zona N5–N1", () => {
    for (const jlpt of JLPT_LEVELS) {
      const [minHp, , minAtk, maxAtk] = bounds[jlpt];
      for (const stage of [1, 3, 5, 10]) {
        for (const cp of [0, 1, 2]) {
          for (const idx of [0, 1, 2]) {
            const m = getMonsterForEncounter(jlpt, stage, cp, idx);
            expect(m.maxHp).toBeGreaterThanOrEqual(minHp);
            expect(m.atk).toBeGreaterThanOrEqual(minAtk);
            expect(m.atk).toBeLessThanOrEqual(maxAtk);
            expect(m.isBoss).toBe(false);
            expect(m.tier).toBe("normal");
          }
        }
      }
      const s1 = getMonsterForEncounter(jlpt, 1, 2, 2);
      const s5 = getMonsterForEncounter(jlpt, 5, 2, 2);
      const s10 = getMonsterForEncounter(jlpt, 10, 2, 2);
      expect(s5.maxHp).toBeGreaterThan(s1.maxHp);
      expect(s10.maxHp).toBeGreaterThan(s5.maxHp);
      expect(s10.atk).toBeLessThanOrEqual(maxAtk);
    }
  });
});

describe("Siklus 5-Stage (Mini-Boss, Captain, Mega Boss), Ambush & Difficulty", () => {
  test("isBossCheckpointSegment aktif tepat di akhir setiap 3 checkpoint", () => {
    expect(isBossCheckpointSegment(0)).toBe(false);
    expect(isBossCheckpointSegment(1)).toBe(false);
    expect(isBossCheckpointSegment(2)).toBe(true);
    expect(isBossCheckpointSegment(3)).toBe(false);
    expect(isBossCheckpointSegment(4)).toBe(false);
    expect(isBossCheckpointSegment(5)).toBe(true);
  });

  test("siklus 5-Stage menetapkan Stage 1-3 Mini-Boss, Stage 4 Captain, Stage 5 Mega Boss", () => {
    expect(getStageEnderTier(1)).toBe("mini_boss");
    expect(getStageEnderTier(2)).toBe("mini_boss");
    expect(getStageEnderTier(3)).toBe("mini_boss");
    expect(getStageEnderTier(4)).toBe("captain");
    expect(getStageEnderTier(5)).toBe("mega_boss");
    expect(getStageEnderTier(6)).toBe("mini_boss");
    expect(getStageEnderTier(8)).toBe("mini_boss");
    expect(getStageEnderTier(9)).toBe("captain");
    expect(getStageEnderTier(10)).toBe("mega_boss");
    expect(getHighestUnlockedStage(0)).toBe(1);
    expect(getHighestUnlockedStage(14)).toBe(5);
    expect(getHighestUnlockedStage(15)).toBe(6);
  });

  test("hierarki HP: Captain < Mini-Boss < Mega Boss, sementara ATK Mega Boss tetap stabil", () => {
    for (const jlpt of JLPT_LEVELS) {
      const mini1 = getStageEnderForStage(jlpt, 1);
      const captain4 = getStageEnderForStage(jlpt, 4);
      const mega5 = getStageEnderForStage(jlpt, 5);
      const mega10 = getStageEnderForStage(jlpt, 10);
      const ambush = getShortcutAmbushMiniBoss(jlpt, 2, 3);

      expect(mini1.tier).toBe("mini_boss");
      expect(mini1.isBoss).toBe(true);
      expect(mini1.canRage).toBe(false);
      expect(getBossForStage(jlpt, 1).id).toBe(mini1.id);

      expect(captain4.tier).toBe("captain");
      expect(captain4.isBoss).toBe(true);
      expect(captain4.canRage).toBe(false);

      expect(mega5.tier).toBe("mega_boss");
      expect(mega5.isBoss).toBe(true);
      expect(mega5.canRage).toBe(true);
      expect(mega5.maxHp).toBeGreaterThan(mini1.maxHp * 2);
      expect(mega10.maxHp).toBeGreaterThan(mega5.maxHp);
      // ATK Mega Boss Stage 10 tetap sama dengan Stage 5 (darah tebal, damage tetap)
      expect(mega10.atk).toBe(mega5.atk);
      expect(mega10.slug).not.toBe(mega5.slug);

      expect(ambush.tier).toBe("mini_boss");
      expect(ambush.isBoss).toBe(false);
      expect(ambush.isAmbush).toBe(true);
      expect(ambush.canRage).toBe(false);
    }
  });

  test("timer Difficulty bertahap lembut sesuai Stage", () => {
    expect(getStageDifficultyProfile(1).timerDeltaSec).toBe(2);
    expect(getStageDifficultyProfile(4).timerDeltaSec).toBe(0);
    expect(getStageDifficultyProfile(8).timerDeltaSec).toBe(-1);
    expect(getStageDifficultyProfile(12).timerDeltaSec).toBe(-2);
    expect(
      getQuestionTimeLimitSec("N5", "hiragana", "normal", { stage: 1 }),
    ).toBe(12);
    expect(
      getQuestionTimeLimitSec("N5", "hiragana", "normal", { stage: 4 }),
    ).toBe(10);
    expect(
      getQuestionTimeLimitSec("N5", "hiragana", "normal", { stage: 8 }),
    ).toBe(9);
    expect(
      getQuestionTimeLimitSec("N5", "hiragana", "normal", { stage: 12 }),
    ).toBe(8);
    expect(
      getQuestionTimeLimitSec("N5", "vocab", "shortcut", { stage: 12 }),
    ).toBe(8);
  });

  test("calculateCoinReward memberi hadiah proporsional per tier musuh", () => {
    expect(calculateCoinReward("normal", false, false)).toBe(0);
    expect(calculateCoinReward("normal", true, false)).toBe(0);
    expect(calculateCoinReward("normal", true, true)).toBe(10);
    expect(calculateCoinReward("shortcut", true, false)).toBe(25);
    expect(
      calculateCoinReward("normal", true, true, {
        monsterTier: "mini_boss",
        isAmbush: true,
      }),
    ).toBe(50);
    expect(
      calculateCoinReward("boss", true, true, { monsterTier: "captain" }),
    ).toBe(60);
    expect(
      calculateCoinReward("boss", true, true, { monsterTier: "mini_boss" }),
    ).toBe(80);
    expect(calculateCoinReward("boss", true, false)).toBe(0);
    expect(
      calculateCoinReward("boss", true, true, { monsterTier: "mega_boss" }),
    ).toBe(150);
    expect(calculateCoinReward("boss_rage", true, false)).toBe(25);
    expect(calculateCoinReward("boss_rage", true, true)).toBe(175);
  });

  test("Boss Rage Mode mematuhi batas trigger, timer 20-35d, dan rumus high-risk high-reward", () => {
    expect(
      shouldTriggerBossRage({
        isBoss: false,
        monsterHp: 10,
        monsterMaxHp: 100,
        rageCountUsed: 0,
        turnsSinceLastRage: 5,
      }),
    ).toBe(false);
    expect(
      shouldTriggerBossRage({
        isBoss: true,
        monsterHp: 51,
        monsterMaxHp: 100,
        rageCountUsed: 0,
        turnsSinceLastRage: 0,
      }),
    ).toBe(false);
    expect(
      shouldTriggerBossRage({
        isBoss: true,
        monsterHp: 50,
        monsterMaxHp: 100,
        rageCountUsed: 0,
        turnsSinceLastRage: 0,
      }),
    ).toBe(true);
    expect(
      shouldTriggerBossRage({
        isBoss: true,
        monsterHp: 40,
        monsterMaxHp: 100,
        rageCountUsed: 1,
        turnsSinceLastRage: 1,
      }),
    ).toBe(false);
    expect(
      shouldTriggerBossRage({
        isBoss: true,
        monsterHp: 40,
        monsterMaxHp: 100,
        rageCountUsed: 1,
        turnsSinceLastRage: 2,
      }),
    ).toBe(true);
    expect(
      shouldTriggerBossRage({
        isBoss: true,
        monsterHp: 20,
        monsterMaxHp: 100,
        rageCountUsed: 2,
        turnsSinceLastRage: 5,
      }),
    ).toBe(false);

    expect(getBossRageTimeLimitSec("N5", 20, "mcq")).toBe(20);
    expect(getBossRageTimeLimitSec("N1", 120, "sentence_builder")).toBe(35);

    expect(calculateBossRagePlayerDamage(20, 0.5)).toEqual({
      damage: 40,
      isCritical: false,
    });
    expect(calculateBossRagePlayerDamage(20, 0.75)).toEqual({
      damage: 50,
      isCritical: true,
    });
    expect(calculateBossRagePlayerHeal(60, 100)).toEqual({
      healedAmount: 25,
      nextHp: 85,
    });
    expect(calculateBossRagePlayerHeal(90, 100)).toEqual({
      healedAmount: 10,
      nextHp: 100,
    });

    const fail = calculateBossRageFailure({
      monsterAtk: 40,
      bossCurrentHp: 100,
      bossMaxHp: 200,
      playerDef: 10,
      playerMaxHp: 100,
    });
    expect(fail.bossHealedAmount).toBe(30);
    expect(fail.bossHpAfter).toBe(130);
    expect(fail.damageTaken).toBeLessThanOrEqual(40);

    const cappedFail = calculateBossRageFailure({
      monsterAtk: 200,
      bossCurrentHp: 145,
      bossMaxHp: 200,
      playerDef: 0,
      playerMaxHp: 100,
    });
    expect(cappedFail.bossHpAfter).toBe(150);
    expect(cappedFail.damageTaken).toBe(40);
  });
});

describe("Animated Monster Sheet (3x4 & 9x6) & Manifest", () => {
  test("isCompactBattlerSheet dan isMvBattlerSheet mendeteksi grid valid dan menolak tekstur non-grid", () => {
    expect(isCompactBattlerSheet(384, 512)).toBe(true);
    expect(isCompactBattlerSheet(768, 1024)).toBe(true);
    expect(isCompactBattlerSheet(512, 512)).toBe(false);
    expect(isMvBattlerSheet(1152, 768)).toBe(true);
    expect(isMvBattlerSheet(2304, 1536)).toBe(true);
    expect(isMvBattlerSheet(4608, 3072)).toBe(true);
    expect(isMvBattlerSheet(128, 132)).toBe(false);
    expect(isAnimatedBattlerSheet(768, 1024)).toBe(true);
    expect(isAnimatedBattlerSheet(2304, 1536)).toBe(true);
    expect(isAnimatedBattlerSheet(512, 512)).toBe(false);
  });

  test("getMvBattlerMotionRects memotong idle, attack, hurt, dead untuk sheet 3x4 dan 9x6", () => {
    const compact = getMvBattlerMotionRects(768, 1024);
    expect(compact.idle).toEqual([
      { x: 0, y: 0, width: 256, height: 256 },
      { x: 256, y: 0, width: 256, height: 256 },
      { x: 512, y: 0, width: 256, height: 256 },
    ]);
    expect(compact.attack[0]).toEqual({
      x: 0,
      y: 256,
      width: 256,
      height: 256,
    });
    expect(compact.hurt[0]).toEqual({
      x: 0,
      y: 512,
      width: 256,
      height: 256,
    });
    expect(compact.dead[2]).toEqual({
      x: 512,
      y: 768,
      width: 256,
      height: 256,
    });

    const fullMv = getMvBattlerMotionRects(2304, 1536);
    expect(fullMv.attack[0]).toEqual({
      x: 768,
      y: 0,
      width: 256,
      height: 256,
    });
    expect(fullMv.hurt[0]).toEqual({
      x: 0,
      y: 1024,
      width: 256,
      height: 256,
    });
    expect(fullMv.dead[2]).toEqual({
      x: 2048,
      y: 1280,
      width: 256,
      height: 256,
    });
  });

  test("resolveAdventureAssetManifest memuat 3 monster, 3 mini-boss, 1 captain, dan 2 boss WebP di setiap zona N5-N1", () => {
    const publicDir = path.join(process.cwd(), "public");
    for (const jlpt of JLPT_LEVELS) {
      const manifest = resolveAdventureAssetManifest("male", jlpt);
      expect(manifest.monsters.length).toBe(3);
      expect(manifest.miniBosses.length).toBe(3);
      expect(manifest.captain).toBeTruthy();
      expect(manifest.boss).toBeTruthy();
      expect(manifest.bosses.length).toBe(2);

      for (let i = 0; i < manifest.monsters.length; i++) {
        const rel = manifest.monsters[i];
        expect(rel).toMatch(
          new RegExp(`^/monsters/${jlpt.toLowerCase()}/0${i + 1}-.+\\.webp$`),
        );
        expect(fs.existsSync(path.join(publicDir, rel ?? ""))).toBe(true);
      }

      for (let i = 0; i < manifest.miniBosses.length; i++) {
        const rel = manifest.miniBosses[i];
        expect(rel).toMatch(
          new RegExp(
            `^/monsters/${jlpt.toLowerCase()}/miniboss-0${i + 1}-.+\\.webp$`,
          ),
        );
        expect(fs.existsSync(path.join(publicDir, rel ?? ""))).toBe(true);
      }

      expect(manifest.captain).toMatch(
        new RegExp(`^/monsters/${jlpt.toLowerCase()}/captain-.+\\.webp$`),
      );
      expect(fs.existsSync(path.join(publicDir, manifest.captain ?? ""))).toBe(
        true,
      );

      expect(manifest.boss).toMatch(
        new RegExp(`^/monsters/${jlpt.toLowerCase()}/boss-.+\\.webp$`),
      );
      for (const bossRel of manifest.bosses) {
        expect(fs.existsSync(path.join(publicDir, bossRel))).toBe(true);
      }
    }
  });

  test("resolveAdventureAssetManifest memuat seluruh frame Kenji dan Yuki sesuai assets.ts", () => {
    const publicDir = path.join(process.cwd(), "public");
    const pairs = [
      ["male", KENJI_SPRITE_FRAMES] as const,
      ["female", YUKI_SPRITE_FRAMES] as const,
    ];

    for (const [gender, expected] of pairs) {
      const manifest = resolveAdventureAssetManifest(gender, "N5");
      expect(manifest.character.portrait).toBe(
        `/character/${gender}/${gender}.webp`,
      );
      expect(manifest.character.idle).toEqual([...expected.idle]);
      expect(manifest.character.run).toEqual([...expected.run]);
      expect(manifest.character.attack).toEqual([...expected.attack]);
      expect(manifest.character.hurt).toEqual([...expected.hurt]);
      expect(manifest.character.jump).toEqual([...expected.jump]);

      const allPaths = [
        manifest.character.portrait ?? "",
        ...manifest.character.idle,
        ...manifest.character.run,
        ...manifest.character.attack,
        ...manifest.character.hurt,
        ...manifest.character.jump,
      ];
      for (const rel of allPaths) {
        expect(fs.existsSync(path.join(publicDir, rel))).toBe(true);
      }
    }
  });

  test("resolveAdventureAssetManifest memuat far, mid, ground WebP di setiap zona N5-N1", () => {
    const publicDir = path.join(process.cwd(), "public");
    for (const jlpt of JLPT_LEVELS) {
      const slug = jlpt.toLowerCase();
      const manifest = resolveAdventureAssetManifest("male", jlpt);
      expect(manifest.backgrounds.far).toBe(`/backgrounds/${slug}/far.webp`);
      expect(manifest.backgrounds.mid).toBe(`/backgrounds/${slug}/mid.webp`);
      expect(manifest.backgrounds.ground).toBe(
        `/backgrounds/${slug}/ground.webp`,
      );

      for (const layer of ["far", "mid", "ground"] as const) {
        const rel = manifest.backgrounds[layer] ?? "";
        expect(fs.existsSync(path.join(publicDir, rel))).toBe(true);
      }
    }
  });
});

describe("Spirit Gauge (Ki) & 4 Jurus Khas Hero (Fase 8B)", () => {
  test("calculateSpiritGaugeGain dan applySpiritGaugeGain mematuhi rentang 15-20 / 25-45 / cap 100", () => {
    expect(calculateSpiritGaugeGain(false, 1)).toBe(0);
    expect(calculateSpiritGaugeGain(true, 0)).toBe(15);
    expect(calculateSpiritGaugeGain(true, 0.69)).toBe(20);
    expect(calculateSpiritGaugeGain(true, 0.7)).toBe(25);
    expect(calculateSpiritGaugeGain(true, 1.0)).toBe(45);
    expect(applySpiritGaugeGain(85, 30)).toBe(100);
    expect(applySpiritGaugeGain(10, 18)).toBe(28);
  });

  test("applyGuardBreakToMonsterDamage memotong 50% damage masuk minimal 1", () => {
    expect(applyGuardBreakToMonsterDamage(18, false)).toBe(18);
    expect(applyGuardBreakToMonsterDamage(18, true)).toBe(9);
    expect(applyGuardBreakToMonsterDamage(1, true)).toBe(1);
  });

  test("calculateHeroSkillOutcome menghitung ke-4 Hero, Tulis Huruf, Siluet Panduan, dan MCQ", () => {
    const kenjiPerfect = calculateHeroSkillOutcome({
      heroId: "kenji",
      triggerMode: "writing",
      writingGrade: "perfect",
      usedGuide: false,
      atk: 20,
      def: 5,
      playerCurrentHp: 80,
      playerMaxHp: 100,
      monsterAtk: 14,
    });
    expect(kenjiPerfect.damage).toBe(51); // 20 * 2.2 * 1.15 = 50.6 -> 51
    expect(kenjiPerfect.isCritical).toBe(true);
    expect(kenjiPerfect.bonusCoins).toBe(5);
    expect(kenjiPerfect.counterattackDamage).toBe(0);

    const kenjiGuided = calculateHeroSkillOutcome({
      heroId: "kenji",
      triggerMode: "writing",
      writingGrade: "perfect",
      usedGuide: true,
      atk: 20,
      def: 5,
      playerCurrentHp: 80,
      playerMaxHp: 100,
      monsterAtk: 14,
    });
    expect(kenjiGuided.damage).toBe(35); // 20 * 2.2 * 0.8 = 35.2 -> 35
    expect(kenjiGuided.isCritical).toBe(false);
    expect(kenjiGuided.bonusCoins).toBe(0);

    const yukiGood = calculateHeroSkillOutcome({
      heroId: "yuki",
      triggerMode: "writing",
      writingGrade: "good",
      usedGuide: false,
      atk: 20,
      def: 5,
      playerCurrentHp: 80,
      playerMaxHp: 100,
      monsterAtk: 14,
    });
    expect(yukiGood.damage).toBe(27); // 20 * 1.8 * 0.75 = 27
    expect(yukiGood.buffToApply?.type).toBe("yuki_extra_time");
    if (yukiGood.buffToApply?.type === "yuki_extra_time") {
      expect(yukiGood.buffToApply.extraTimeSec).toBe(4);
    }

    const fistGuidedGood = calculateHeroSkillOutcome({
      heroId: "fist",
      triggerMode: "writing",
      writingGrade: "good",
      usedGuide: true,
      atk: 20,
      def: 5,
      playerCurrentHp: 80,
      playerMaxHp: 100,
      monsterAtk: 14,
    });
    expect(fistGuidedGood.damage).toBe(23); // 20 * 1.9 * 0.6 = 22.8 -> 23
    expect(fistGuidedGood.buffToApply?.type).toBe("fist_guard_break");

    const hanaMcq = calculateHeroSkillOutcome({
      heroId: "onmyouji",
      triggerMode: "mcq",
      isMcqCorrect: true,
      atk: 20,
      def: 5,
      playerCurrentHp: 60,
      playerMaxHp: 100,
      monsterAtk: 14,
    });
    expect(hanaMcq.damage).toBe(35); // 20 * 1.75
    expect(hanaMcq.healAmount).toBe(20);
    expect(hanaMcq.nextPlayerHp).toBe(80);

    const missWrite = calculateHeroSkillOutcome({
      heroId: "onmyouji",
      triggerMode: "writing",
      writingGrade: "miss",
      atk: 20,
      def: 5,
      playerCurrentHp: 80,
      playerMaxHp: 100,
      monsterAtk: 14,
    });
    expect(missWrite.damage).toBe(11); // 20 * 1.75 * 0.3 = 10.5 -> 11
    expect(missWrite.healAmount).toBe(0);
    expect(missWrite.isCounterattack).toBe(true);
    expect(missWrite.counterattackDamage).toBe(4); // floor(14 * 0.7) - 5 = 4

    const wrongMcq = calculateHeroSkillOutcome({
      heroId: "kenji",
      triggerMode: "mcq",
      isMcqCorrect: false,
      atk: 20,
      def: 5,
      playerCurrentHp: 80,
      playerMaxHp: 100,
      monsterAtk: 14,
    });
    expect(wrongMcq.damage).toBe(0);
    expect(wrongMcq.isCounterattack).toBe(true);
    expect(wrongMcq.counterattackDamage).toBe(9);
  });
});
