import { describe, expect, test } from "bun:test";
import path from "node:path";
import { formatModelLabel, listAvailable3DModels } from "./models-3d";
import { buildModel3DUrl } from "./models-3d-url";

describe("models-3d", () => {
  test("menemukan chara/fist dari public/3D dengan version hash dan mengabaikan public/3D/raw", () => {
    const models = listAvailable3DModels();
    const fist = models.find((m) => m.id === "chara/fist");

    expect(fist).toBeDefined();
    expect(fist?.path).toBe("/3D/chara/fist.glb");
    expect(fist?.category).toBe("chara");
    expect(fist?.version).toMatch(/^[0-9a-f]{8}$/);
    expect(models.some((m) => m.path.includes("/raw/"))).toBe(false);
  });

  test("buildModel3DUrl menyertakan query ?v= untuk R2 maupun fallback lokal", () => {
    const entry = { path: "/3D/chara/fist.glb", version: "ab12cd34" };
    expect(
      buildModel3DUrl(entry, {
        baseUrlOverride: "https://assets.aruji-quest.web.id",
      }),
    ).toBe("https://assets.aruji-quest.web.id/3D/chara/fist.glb?v=ab12cd34");
    expect(buildModel3DUrl(entry, { forceLocal: true })).toBe(
      "/3D/chara/fist.glb?v=ab12cd34",
    );
  });

  test("tetap mengembalikan fallback jika direktori public tidak ada", () => {
    const models = listAvailable3DModels(
      path.join(process.cwd(), "__nonexistent_public_dir__"),
    );

    expect(models.length).toBeGreaterThanOrEqual(1);
    expect(models[0]?.id).toBe("chara/fist");
    expect(models[0]?.path).toBe("/3D/chara/fist.glb");
  });

  test("formatModelLabel memformat nama model dengan rapi", () => {
    expect(formatModelLabel("chara", "fist")).toBe("Fist (Petarung)");
    expect(formatModelLabel("chara", "sword_hero")).toBe("Sword Hero");
    expect(formatModelLabel("monsters", "oni-red")).toBe("Oni Red");
  });
});
