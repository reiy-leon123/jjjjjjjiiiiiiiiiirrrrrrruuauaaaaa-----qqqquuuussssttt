import { describe, expect, test } from "bun:test";
import {
  CREATOR_CREDITS,
  CREDIT_CATEGORY_META,
  type CreatorCreditCategory,
  LEGAL_DISCLAIMERS,
  OPEN_SOURCE_LIBRARIES,
} from "./credits-data";

describe("credits-data", () => {
  test("memiliki ID unik dan seluruh kategori terisi", () => {
    const ids = new Set<string>();
    for (const credit of CREATOR_CREDITS) {
      expect(ids.has(credit.id)).toBe(false);
      ids.add(credit.id);
      expect(credit.name.trim().length).toBeGreaterThan(0);
      expect(credit.role.trim().length).toBeGreaterThan(0);
      expect(credit.assetsUsed.trim().length).toBeGreaterThan(10);
      expect(credit.licenseLabel.trim().length).toBeGreaterThan(0);
    }

    const categories: CreatorCreditCategory[] = ["visual", "audio", "data"];
    for (const category of categories) {
      expect(CREDIT_CATEGORY_META[category].title.length).toBeGreaterThan(0);
      const count = CREATOR_CREDITS.filter(
        (item) => item.category === category,
      ).length;
      expect(count).toBeGreaterThan(0);
    }
  });

  test("seluruh URL menggunakan skema https:// yang valid", () => {
    for (const credit of CREATOR_CREDITS) {
      expect(credit.creatorUrl.startsWith("https://")).toBe(true);
      expect(credit.licenseUrl.startsWith("https://")).toBe(true);
      for (const extra of credit.extraLinks ?? []) {
        expect(extra.label.trim().length).toBeGreaterThan(0);
        expect(extra.url.startsWith("https://")).toBe(true);
      }
    }

    for (const lib of OPEN_SOURCE_LIBRARIES) {
      expect(lib.url.startsWith("https://")).toBe(true);
      expect(lib.license.trim().length).toBeGreaterThan(0);
    }
  });

  test("mencakup seluruh kreator aktif, tautan Freebies/itch.io, dan lisensi wajib", () => {
    const byId = new Map(CREATOR_CREDITS.map((item) => [item.id, item]));
    const requiredIds = [
      "aekashics",
      "craftpix",
      "gemini-visual",
      "fluent-emoji",
      "peritune",
      "soundeffect-lab",
      "maoudamashii",
      "microsoft-azure-speech",
      "aivisspeech",
      "kanjivg",
    ];

    for (const id of requiredIds) {
      expect(byId.has(id)).toBe(true);
    }

    // Pastikan aset mentah yang belum dipakai produksi tidak ditampilkan
    expect(byId.has("parkeusung")).toBe(false);
    expect(byId.has("pipoya")).toBe(false);

    const aekashicsUrls = (byId.get("aekashics")?.extraLinks ?? []).map(
      (link) => link.url,
    );
    expect(aekashicsUrls).toContain("https://aekashics.itch.io/");

    const craftpixUrls = (byId.get("craftpix")?.extraLinks ?? []).map(
      (link) => link.url,
    );
    expect(craftpixUrls).toContain("https://craftpix.net/freebies/");
    expect(craftpixUrls).toContain("https://craftpix.itch.io/");

    expect(byId.get("peritune")?.licenseUrl).toBe(
      "https://creativecommons.org/licenses/by/4.0/",
    );
    expect(byId.get("maoudamashii")?.officialAttribution).toBe("音楽：魔王魂");
    expect(byId.get("microsoft-azure-speech")?.nativeName).toContain(
      "NanamiNeural",
    );
    expect(byId.get("microsoft-azure-speech")?.nativeName).toContain(
      "DaichiNeural",
    );
    expect(byId.get("aivisspeech")?.licenseUrl).toContain("ACML-1.0.md");
    expect(byId.get("kanjivg")?.licenseUrl).toBe(
      "https://creativecommons.org/licenses/by-sa/3.0/",
    );
    expect(LEGAL_DISCLAIMERS.length).toBeGreaterThanOrEqual(2);
  });
});
