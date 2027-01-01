import { describe, expect, test } from "bun:test";
import {
  getAssetBaseUrl,
  isAllowedAssetAudioUrl,
  normalizeAssetBaseUrl,
  resolveAssetUrl,
} from "./asset-url";
import { getHeroGender, resolveHeroId } from "./assets";
import { resolveAdventureAssetManifest } from "./sprite-manifest";

describe("asset-url (lokal & Cloudflare R2)", () => {
  test("normalizeAssetBaseUrl menormalkan URL valid dan menolak input tidak aman", () => {
    expect(normalizeAssetBaseUrl("")).toBe("");
    expect(normalizeAssetBaseUrl("   ")).toBe("");
    expect(normalizeAssetBaseUrl("https://assets.aruji-quest.web.id/")).toBe(
      "https://assets.aruji-quest.web.id",
    );
    expect(
      normalizeAssetBaseUrl("https://cdn.example.com/aruji-assets///"),
    ).toBe("https://cdn.example.com/aruji-assets");
    expect(normalizeAssetBaseUrl("javascript:alert(1)")).toBe("");
    expect(normalizeAssetBaseUrl("https://user:pass@cdn.example.com")).toBe("");
    expect(normalizeAssetBaseUrl("not-a-url")).toBe("");
  });

  test("resolveAssetUrl menjaga path lokal saat base kosong dan menambahkan prefix saat R2 aktif", () => {
    expect(resolveAssetUrl("/items/coin.webp", "")).toBe("/items/coin.webp");
    expect(resolveAssetUrl("items/coin.webp", "")).toBe("/items/coin.webp");
    expect(
      resolveAssetUrl("/items/coin.webp", "https://assets.aruji-quest.web.id/"),
    ).toBe("https://assets.aruji-quest.web.id/items/coin.webp");
    expect(
      resolveAssetUrl(
        "https://assets.aruji-quest.web.id/monsters/n5/boss-minotaur.webp",
        "https://assets.aruji-quest.web.id",
      ),
    ).toBe("https://assets.aruji-quest.web.id/monsters/n5/boss-minotaur.webp");
  });

  test("isAllowedAssetAudioUrl hanya mengizinkan path relatif lokal atau origin R2 terdaftar", () => {
    expect(isAllowedAssetAudioUrl("/assets/audio/ja/kana-a.mp3", "")).toBe(
      true,
    );
    expect(isAllowedAssetAudioUrl("//evil.example/a.mp3", "")).toBe(false);
    expect(isAllowedAssetAudioUrl("/assets/audio/../secret.mp3", "")).toBe(
      false,
    );
    expect(
      isAllowedAssetAudioUrl(
        "https://assets.aruji-quest.web.id/assets/audio/ja/kana-a.mp3",
        "https://assets.aruji-quest.web.id",
      ),
    ).toBe(true);
    expect(
      isAllowedAssetAudioUrl(
        "https://evil.example.com/assets/audio/ja/kana-a.mp3",
        "https://assets.aruji-quest.web.id",
      ),
    ).toBe(false);
  });

  test("resolveAdventureAssetManifest beralih ke manifest statis + URL R2 saat baseUrl R2 diberikan", () => {
    const manifest = resolveAdventureAssetManifest(
      "male",
      "N5",
      "https://assets.aruji-quest.web.id/",
    );
    expect(manifest.character.portrait).toBe(
      "https://assets.aruji-quest.web.id/character/male/male.webp",
    );
    expect(manifest.character.idle.length).toBeGreaterThanOrEqual(4);
    expect(
      manifest.character.idle.every((u) =>
        u.startsWith("https://assets.aruji-quest.web.id/character/male/"),
      ),
    ).toBe(true);
    expect(manifest.boss).toBe(
      "https://assets.aruji-quest.web.id/monsters/n5/boss-minotaur.webp",
    );
    expect(manifest.backgrounds.far).toBe(
      "https://assets.aruji-quest.web.id/backgrounds/n5/far.webp",
    );
    expect(getAssetBaseUrl("")).toBe("");
  });

  test("resolveAdventureAssetManifest mendukung 4 Hero (fist/onmyouji zero-404 array kosong & skill/fx)", () => {
    const fistManifest = resolveAdventureAssetManifest("fist", "N5", "");
    expect(Array.isArray(fistManifest.character.skill)).toBe(true);
    expect(Array.isArray(fistManifest.character.fx)).toBe(true);
    expect(fistManifest.character.portrait).toBeNull();
    expect(fistManifest.character.idle).toEqual([]);

    const onmyoujiManifest = resolveAdventureAssetManifest(
      "onmyouji",
      "N5",
      "",
    );
    expect(Array.isArray(onmyoujiManifest.character.skill)).toBe(true);
    expect(Array.isArray(onmyoujiManifest.character.fx)).toBe(true);
    expect(onmyoujiManifest.character.portrait).toBeNull();
    expect(onmyoujiManifest.character.idle).toEqual([]);
  });

  test("resolveHeroId dan getHeroGender menangani migrasi akun lama dan 4 Hero", () => {
    expect(resolveHeroId("kenji", "female")).toBe("yuki");
    expect(resolveHeroId(undefined, "female")).toBe("yuki");
    expect(resolveHeroId(undefined, "male")).toBe("kenji");
    expect(resolveHeroId("fist", "male")).toBe("fist");
    expect(resolveHeroId("onmyouji", "female")).toBe("onmyouji");
    expect(getHeroGender("kenji")).toBe("male");
    expect(getHeroGender("fist")).toBe("male");
    expect(getHeroGender("yuki")).toBe("female");
    expect(getHeroGender("onmyouji")).toBe("female");
  });
});
