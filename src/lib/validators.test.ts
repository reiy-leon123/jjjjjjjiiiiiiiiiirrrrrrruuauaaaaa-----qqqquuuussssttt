import { describe, expect, test } from "bun:test";
import {
  createCharacterSchema,
  expToNextLevel,
  parseJlptLevelParam,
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
