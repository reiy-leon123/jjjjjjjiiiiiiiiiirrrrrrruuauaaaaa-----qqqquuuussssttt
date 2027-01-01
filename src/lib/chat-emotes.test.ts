import { describe, expect, test } from "bun:test";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import {
  CHAT_BUBBLE_MAX_CHARS,
  CHAT_EMOTE_CATEGORIES,
  CHAT_EMOTES,
  CHAT_EMOTES_BY_ID,
  extractChatBubblePreview,
  extractFirstBubbleFromChatText,
  getChatEmoteUrl,
  getMultiplayerEmoteIconUrl,
  MULTIPLAYER_EMOTE_ICON_IDS,
  parseChatMessageTokens,
} from "./chat-emotes";
import { DEFAULT_MULTIPLAYER_EMOTES, EMOTE_PACK_CATALOG } from "./mp-cosmetics";

describe("chat-emotes", () => {
  test("seluruh 48 emote memiliki ID unik, kategori valid, dan file WebP ringan di public/emotes/", () => {
    expect(CHAT_EMOTES.length).toBe(48);
    expect(CHAT_EMOTES_BY_ID.size).toBe(48);

    const validCategories = new Set(CHAT_EMOTE_CATEGORIES.map((c) => c.id));
    let totalBytes = 0;

    for (const item of CHAT_EMOTES) {
      expect(validCategories.has(item.category)).toBe(true);
      expect(item.shortcode).toBe(`:${item.id}:`);
      expect(item.path).toBe(`/emotes/${item.id}.webp`);

      const absPath = path.join(process.cwd(), "public", item.path);
      expect(existsSync(absPath)).toBe(true);
      const size = statSync(absPath).size;
      expect(size).toBeGreaterThan(400);
      expect(size).toBeLessThan(20_000);
      totalBytes += size;
    }

    // Pastikan total koleksi tetap sangat ringan (< 300 KB)
    expect(totalBytes).toBeLessThan(300_000);
  });

  test("seluruh 14 Emote Multiplayer (default & Honor Shop) memiliki pemetaan ikon valid", () => {
    const allMpEmotes = [
      ...DEFAULT_MULTIPLAYER_EMOTES,
      ...Object.values(EMOTE_PACK_CATALOG).flat(),
    ];

    for (const mpEmote of allMpEmotes) {
      const iconId = MULTIPLAYER_EMOTE_ICON_IDS[mpEmote.id];
      expect(iconId).toBeDefined();
      expect(getMultiplayerEmoteIconUrl(mpEmote.id)).toContain(
        `/emotes/${iconId}.webp`,
      );
    }
  });

  test("parseChatMessageTokens memetakan shortcode valid dan membatasi jumlah emote", () => {
    const swords = CHAT_EMOTES_BY_ID.get("swords");
    const onigiri = CHAT_EMOTES_BY_ID.get("onigiri");
    expect(swords).toBeDefined();
    expect(onigiri).toBeDefined();
    if (!swords || !onigiri) return;

    const tokens = parseChatMessageTokens(
      "Ayo raid :swords: bawa :onigiri: ya :tidak-ada:!",
    );
    expect(tokens).toEqual([
      { type: "text", value: "Ayo raid " },
      { type: "emote", emote: swords },
      { type: "text", value: " bawa " },
      { type: "emote", emote: onigiri },
      { type: "text", value: " ya :tidak-ada:!" },
    ]);

    const capped = parseChatMessageTokens(
      ":fire::fire::fire::fire::fire::fire:",
      3,
    );
    const emoteTokens = capped.filter((t) => t.type === "emote");
    expect(emoteTokens.length).toBe(3);
    expect(capped[capped.length - 1]).toEqual({
      type: "text",
      value: ":fire::fire::fire:",
    });

    expect(getChatEmoteUrl("unknown")).toBeNull();
  });

  test("extractFirstBubbleFromChatText mengekstrak ikon WebP/Unicode dan caption pendek", () => {
    expect(extractFirstBubbleFromChatText("Halo semuanya!")).toBeNull();

    const withShortcode = extractFirstBubbleFromChatText("Ayo :swords: gas!");
    expect(withShortcode).not.toBeNull();
    expect(withShortcode?.iconUrl).toContain("/emotes/swords.webp");
    expect(withShortcode?.caption).toBe("Ayo gas!");

    const emojiOnly = extractFirstBubbleFromChatText(":onigiri:");
    expect(emojiOnly).not.toBeNull();
    expect(emojiOnly?.iconUrl).toContain("/emotes/onigiri.webp");
    expect(emojiOnly?.caption).toBeNull();

    const withUnicode = extractFirstBubbleFromChatText("Mantap 🔥 banget!");
    expect(withUnicode).not.toBeNull();
    expect(withUnicode?.iconUrl).toBeNull();
    expect(withUnicode?.unicode).toBe("🔥");
    expect(withUnicode?.caption).toBe("Mantap banget!");

    const longCaption = extractFirstBubbleFromChatText(
      ":fire: Ayo kita serang boss bersama sekarang juga",
    );
    expect(longCaption?.caption?.length).toBeLessThanOrEqual(24);
    expect(longCaption?.caption?.endsWith("…")).toBe(true);
  });

  test("extractChatBubblePreview menampilkan teks murni, campuran emoji, dan potong aman <= 60 karakter", () => {
    expect(extractChatBubblePreview("   ")).toBeNull();

    const plain = extractChatBubblePreview("Ayo fokus serang boss bareng!");
    expect(plain).toEqual({
      displayText: "Ayo fokus serang boss bareng!",
      emoteOnly: false,
      truncated: false,
    });

    const mixed = extractChatBubblePreview("Mantap :fire: lanjut terus!");
    expect(mixed?.displayText).toBe("Mantap :fire: lanjut terus!");
    expect(mixed?.emoteOnly).toBe(false);
    expect(mixed?.truncated).toBe(false);

    const emoteOnly = extractChatBubblePreview(":onigiri: :swords:");
    expect(emoteOnly?.emoteOnly).toBe(true);
    expect(emoteOnly?.displayText).toBe(":onigiri: :swords:");

    const veryLong = extractChatBubblePreview(
      "Halo semuanya ayo kita serang boss ini dengan cepat dan tepat supaya menang",
    );
    expect(veryLong).not.toBeNull();
    expect(veryLong?.truncated).toBe(true);
    expect(veryLong?.displayText.endsWith("…")).toBe(true);
    expect(Array.from(veryLong?.displayText ?? "").length).toBeLessThanOrEqual(
      CHAT_BUBBLE_MAX_CHARS + 1,
    );
  });
});
