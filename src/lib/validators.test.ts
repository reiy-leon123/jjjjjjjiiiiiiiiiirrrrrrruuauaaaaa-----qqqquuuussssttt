import { describe, expect, test } from "bun:test";
import {
  buyShopItemSchema,
  checkpointActionSchema,
  createCharacterSchema,
  createSaveSchema,
  dojoLessonsQuerySchema,
  equipShopItemSchema,
  expToNextLevel,
  parseJlptLevelParam,
  skillChallengeRequestSchema,
  skillResolveRequestSchema,
  submitAnswerSchema,
  updateCharacterPreferencesSchema,
  updateDojoProgressSchema,
  useConsumableSchema,
  userStrokesSchema,
} from "./validators";

describe("createCharacterSchema", () => {
  test("menerima input karakter valid dan melakukan trim", () => {
    const result = createCharacterSchema.safeParse({
      name: "  Kenji 01  ",
      gender: "male",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Kenji 01");
      expect(result.data.gender).toBe("male");
    }
  });

  test("menolak nama terlalu pendek, terlalu panjang, atau berkarakter ilegal", () => {
    expect(
      createCharacterSchema.safeParse({ name: "A", gender: "female" }).success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({
        name: "NamaKarakterYangTerlaluPanjangSekali",
        gender: "female",
      }).success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({ name: "Kenji<script>", gender: "male" })
        .success,
    ).toBe(false);
  });

  test("menerima heroId baru dari 4 Hero dan menolak nilai tidak valid", () => {
    for (const heroId of ["kenji", "yuki", "fist", "onmyouji"] as const) {
      expect(
        createCharacterSchema.safeParse({ name: "Test Hero", heroId }).success,
      ).toBe(true);
      expect(
        updateCharacterPreferencesSchema.safeParse({ heroId }).success,
      ).toBe(true);
    }
    expect(
      createCharacterSchema.safeParse({ name: "Test Hero", heroId: "ninja" })
        .success,
    ).toBe(false);
    expect(createCharacterSchema.safeParse({ name: "Test Hero" }).success).toBe(
      false,
    );
  });

  test("menolak gender tidak valid dan field ekstra (.strict())", () => {
    expect(
      createCharacterSchema.safeParse({ name: "Yuki", gender: "other" })
        .success,
    ).toBe(false);
    expect(
      createCharacterSchema.safeParse({
        name: "Yuki",
        gender: "female",
        coins: 999999,
      }).success,
    ).toBe(false);
  });
});

describe("updateCharacterPreferencesSchema", () => {
  test("menerima pembaruan gender, nama+gender, atau preferredStudyMode", () => {
    expect(
      updateCharacterPreferencesSchema.safeParse({ gender: "female" }).success,
    ).toBe(true);
    const nameAndGender = updateCharacterPreferencesSchema.safeParse({
      name: "  Yuki 02  ",
      gender: "female",
    });
    expect(nameAndGender.success).toBe(true);
    if (nameAndGender.success) {
      expect(nameAndGender.data.name).toBe("Yuki 02");
      expect(nameAndGender.data.gender).toBe("female");
    }
    expect(
      updateCharacterPreferencesSchema.safeParse({
        preferredStudyMode: "jp_to_meaning",
      }).success,
    ).toBe(true);
  });

  test("menolak objek kosong, gender/nama ilegal, dan field cheat (.strict())", () => {
    expect(updateCharacterPreferencesSchema.safeParse({}).success).toBe(false);
    expect(
      updateCharacterPreferencesSchema.safeParse({ gender: "other" }).success,
    ).toBe(false);
    expect(
      updateCharacterPreferencesSchema.safeParse({ name: "A" }).success,
    ).toBe(false);
    expect(
      updateCharacterPreferencesSchema.safeParse({ name: "Kenji<script>" })
        .success,
    ).toBe(false);
    expect(
      updateCharacterPreferencesSchema.safeParse({
        gender: "male",
        level: 99,
        coins: 9999,
        userId: "attacker",
      }).success,
    ).toBe(false);
  });
});

describe("expToNextLevel & parseJlptLevelParam", () => {
  test("menghitung target EXP per level sesuai rumus PRD (level * 50)", () => {
    expect(expToNextLevel(1)).toBe(50);
    expect(expToNextLevel(2)).toBe(100);
    expect(expToNextLevel(5)).toBe(250);
    expect(expToNextLevel(0)).toBe(50);
  });

  test("memvalidasi parameter tingkatan JLPT secara case-insensitive", () => {
    expect(parseJlptLevelParam("n5")).toBe("N5");
    expect(parseJlptLevelParam("N1")).toBe("N1");
    expect(parseJlptLevelParam("N6")).toBeNull();
    expect(parseJlptLevelParam("../etc")).toBeNull();
  });
});

describe("phase 2 anti-cheat strict schemas", () => {
  test("submitAnswerSchema menolak field cheat dari client (.strict()) dan mewajibkan challengeToken", () => {
    const valid = submitAnswerSchema.safeParse({
      questionId: "q-n5-001",
      jlptLevel: "N5",
      difficulty: "normal",
      selectedIndex: 1,
      isTimeout: false,
      elapsedMs: 2400,
      encounterIndex: 0,
      challengeToken: "signed-payload-token.signature-part",
    });
    expect(valid.success).toBe(true);

    // Tanpa challengeToken wajib ditolak
    expect(
      submitAnswerSchema.safeParse({
        questionId: "q-n5-001",
        jlptLevel: "N5",
        difficulty: "normal",
        selectedIndex: 1,
        elapsedMs: 2400,
      }).success,
    ).toBe(false);

    // Field manipulasi HP monster dari klien wajib ditolak
    expect(
      submitAnswerSchema.safeParse({
        questionId: "q-n5-001",
        jlptLevel: "N5",
        difficulty: "normal",
        selectedIndex: 1,
        elapsedMs: 1000,
        challengeToken: "signed-payload-token.signature-part",
        monsterRemainingHp: 1,
      }).success,
    ).toBe(false);

    expect(
      submitAnswerSchema.safeParse({
        questionId: "q-n5-001",
        jlptLevel: "N5",
        difficulty: "normal",
        selectedIndex: 1,
        elapsedMs: 1000,
        challengeToken: "signed-payload-token.signature-part",
        damageDealt: 999,
      }).success,
    ).toBe(false);

    expect(
      submitAnswerSchema.safeParse({
        questionId: "q-n5-001",
        jlptLevel: "N5",
        difficulty: "normal",
        selectedIndex: 1,
        elapsedMs: 1000,
        challengeToken: "signed-payload-token.signature-part",
        expGained: 9999,
      }).success,
    ).toBe(false);

    expect(
      submitAnswerSchema.safeParse({
        questionId: "q-n5-001",
        jlptLevel: "N5",
        difficulty: "normal",
        selectedIndex: 1,
        elapsedMs: 1000,
        challengeToken: "signed-payload-token.signature-part",
        correctIndex: 1,
      }).success,
    ).toBe(false);
  });

  test("checkpointActionSchema & createSaveSchema menolak userId/savedHp dari client", () => {
    expect(
      checkpointActionSchema.safeParse({
        jlptLevel: "N5",
        mode: "reach",
        userId: "attacker",
      }).success,
    ).toBe(false);

    expect(
      createSaveSchema.safeParse({
        slotName: "Slot 1",
        jlptLevel: "N5",
        savedHp: 999,
      }).success,
    ).toBe(false);
  });
});

describe("phase 3 dojo strict schemas", () => {
  test("dojoLessonsQuerySchema memvalidasi kategori, jlpt, dan status", () => {
    expect(
      dojoLessonsQuerySchema.safeParse({
        category: "kanji",
        jlpt: "N5",
        status: "learning",
      }).success,
    ).toBe(true);
    expect(
      dojoLessonsQuerySchema.safeParse({
        category: "romaji",
      }).success,
    ).toBe(false);
    expect(
      dojoLessonsQuerySchema.safeParse({
        category: "hiragana",
        extra: "hack",
      }).success,
    ).toBe(false);
  });

  test("updateDojoProgressSchema mewajibkan minimal satu aksi dan menolak field cheat", () => {
    expect(
      updateDojoProgressSchema.safeParse({
        lessonId: "lesson-hira-a",
        status: "mastered",
      }).success,
    ).toBe(true);
    expect(
      updateDojoProgressSchema.safeParse({
        lessonId: "lesson-hira-a",
        incrementPractice: true,
      }).success,
    ).toBe(true);
    expect(
      updateDojoProgressSchema.safeParse({
        lessonId: "lesson-hira-a",
      }).success,
    ).toBe(false);
    expect(
      updateDojoProgressSchema.safeParse({
        lessonId: "lesson-hira-a",
        status: "learning",
        practiceCount: 999,
      }).success,
    ).toBe(false);
    expect(
      updateDojoProgressSchema.safeParse({
        lessonId: "lesson-hira-a",
        status: "learning",
        userId: "attacker",
      }).success,
    ).toBe(false);
  });
});

describe("phase 4 shop & boss strict schemas", () => {
  test("checkpointActionSchema menerima stage_clear", () => {
    expect(
      checkpointActionSchema.safeParse({
        jlptLevel: "N5",
        mode: "stage_clear",
      }).success,
    ).toBe(true);
  });

  test("buyShopItemSchema menolak price/coins dari client", () => {
    expect(
      buyShopItemSchema.safeParse({
        itemId: "item-weapon-bokken",
        quantity: 1,
      }).success,
    ).toBe(true);
    expect(
      buyShopItemSchema.safeParse({
        itemId: "item-weapon-bokken",
        price: 0,
      }).success,
    ).toBe(false);
  });

  test("equipShopItemSchema & useConsumableSchema menolak field ekstra", () => {
    expect(
      equipShopItemSchema.safeParse({
        itemId: "item-weapon-bokken",
        equip: true,
      }).success,
    ).toBe(true);
    expect(
      equipShopItemSchema.safeParse({
        itemId: "item-weapon-bokken",
        equip: true,
        atkBonus: 999,
      }).success,
    ).toBe(false);
    expect(
      useConsumableSchema.safeParse({
        itemId: "item-consumable-onigiri",
        jlptLevel: "N5",
      }).success,
    ).toBe(true);
    expect(
      useConsumableSchema.safeParse({
        itemId: "item-consumable-onigiri",
        jlptLevel: "N5",
        healAmount: 999,
      }).success,
    ).toBe(false);
  });
});

describe("skill & stroke validators (Fase 8B)", () => {
  test("userStrokesSchema membatasi jumlah guratan, titik, dan rentang 0..100", () => {
    const valid = [
      [
        { x: 10, y: 20 },
        { x: 80, y: 25 },
      ],
    ];
    expect(userStrokesSchema.safeParse(valid).success).toBe(true);
    expect(userStrokesSchema.safeParse([[{ x: 101, y: 20 }]]).success).toBe(
      false,
    );
    expect(userStrokesSchema.safeParse([[{ x: -1, y: 20 }]]).success).toBe(
      false,
    );
    expect(
      userStrokesSchema.safeParse([[{ x: Number.NaN, y: 20 }]]).success,
    ).toBe(false);
    const tooManyStrokes = Array.from({ length: 33 }, () => [{ x: 1, y: 1 }]);
    expect(userStrokesSchema.safeParse(tooManyStrokes).success).toBe(false);
    const tooManyPoints = [
      Array.from({ length: 65 }, (_, i) => ({ x: i, y: i })),
    ];
    expect(userStrokesSchema.safeParse(tooManyPoints).success).toBe(false);
  });

  test("skillChallengeRequestSchema & skillResolveRequestSchema menolak field ekstra", () => {
    expect(
      skillChallengeRequestSchema.safeParse({
        jlptLevel: "N5",
        triggerMode: "writing",
      }).success,
    ).toBe(true);
    expect(
      skillChallengeRequestSchema.safeParse({
        jlptLevel: "N5",
        triggerMode: "writing",
        spiritGauge: 100,
      }).success,
    ).toBe(false);
    expect(
      skillResolveRequestSchema.safeParse({
        jlptLevel: "N5",
        challengeToken: "abcdefghijklm.nopqrstuvwxyz",
        triggerMode: "writing",
        strokes: [
          [
            { x: 20, y: 30 },
            { x: 70, y: 30 },
          ],
        ],
        usedGuide: false,
      }).success,
    ).toBe(true);
    expect(
      skillResolveRequestSchema.safeParse({
        jlptLevel: "N5",
        challengeToken: "abcdefghijklm.nopqrstuvwxyz",
        triggerMode: "mcq",
        selectedIndex: 1,
        damage: 999,
      }).success,
    ).toBe(false);
  });

  test("updateDojoProgressSchema menerima strokes opsional", () => {
    expect(
      updateDojoProgressSchema.safeParse({
        lessonId: "lesson-hira-a",
        incrementPractice: true,
        strokes: [
          [
            { x: 20, y: 30 },
            { x: 80, y: 30 },
          ],
        ],
      }).success,
    ).toBe(true);
  });
});
