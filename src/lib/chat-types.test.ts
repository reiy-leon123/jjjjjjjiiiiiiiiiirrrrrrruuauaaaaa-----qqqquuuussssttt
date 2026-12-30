import { describe, expect, test } from "bun:test";
import {
  extractCharacterIdFromTicket,
  formatChatCountdown,
  resolveGlobalChatRouteMode,
} from "./chat-types";

describe("resolveGlobalChatRouteMode", () => {
  test("menampilkan mode full di halaman menu utama", () => {
    expect(resolveGlobalChatRouteMode("/hub")).toBe("full");
    expect(resolveGlobalChatRouteMode("/hub/")).toBe("full");
    expect(resolveGlobalChatRouteMode("/multiplayer")).toBe("full");
    expect(resolveGlobalChatRouteMode("/multiplayer/leaderboard")).toBe("full");
    expect(resolveGlobalChatRouteMode("/multiplayer/shop")).toBe("full");
    expect(resolveGlobalChatRouteMode("/shop")).toBe("full");
    expect(resolveGlobalChatRouteMode("/shop/detail")).toBe("full");
    expect(resolveGlobalChatRouteMode("/history")).toBe("full");
    expect(resolveGlobalChatRouteMode("/history/slots")).toBe("full");
  });

  test("menampilkan mode compact di halaman fokus", () => {
    expect(resolveGlobalChatRouteMode("/adventure")).toBe("compact");
    expect(resolveGlobalChatRouteMode("/adventure/N5")).toBe("compact");
    expect(resolveGlobalChatRouteMode("/dojo")).toBe("compact");
    expect(resolveGlobalChatRouteMode("/dojo/kanji")).toBe("compact");
    expect(resolveGlobalChatRouteMode("/practice")).toBe("compact");
    expect(resolveGlobalChatRouteMode("/practice/srs")).toBe("compact");
  });

  test("menampilkan mode arena di room multiplayer dan menyembunyikan di halaman auth/publik", () => {
    expect(resolveGlobalChatRouteMode("/multiplayer/coop")).toBe("arena");
    expect(resolveGlobalChatRouteMode("/multiplayer/coop/ABC123")).toBe(
      "arena",
    );
    expect(resolveGlobalChatRouteMode("/multiplayer/versus")).toBe("arena");
    expect(resolveGlobalChatRouteMode("/multiplayer/versus/XYZ789")).toBe(
      "arena",
    );
    expect(resolveGlobalChatRouteMode("/")).toBe("hidden");
    expect(resolveGlobalChatRouteMode("/login")).toBe("hidden");
    expect(resolveGlobalChatRouteMode("/register")).toBe("hidden");
    expect(resolveGlobalChatRouteMode("/create-character")).toBe("hidden");
    expect(resolveGlobalChatRouteMode(null)).toBe("hidden");
    expect(resolveGlobalChatRouteMode(undefined)).toBe("hidden");
    expect(resolveGlobalChatRouteMode("")).toBe("hidden");
  });
});

describe("formatChatCountdown", () => {
  test("memformat detik, menit, dan jam dengan ringkas", () => {
    expect(formatChatCountdown(0)).toBe("0d");
    expect(formatChatCountdown(-2500)).toBe("0d");
    expect(formatChatCountdown(3200)).toBe("4d");
    expect(formatChatCountdown(60_000)).toBe("1m");
    expect(formatChatCountdown(250_000)).toBe("4m 10d");
    expect(formatChatCountdown(7_200_000)).toBe("2j");
    expect(formatChatCountdown(8_100_000)).toBe("2j 15m");
  });
});

describe("extractCharacterIdFromTicket", () => {
  test("mengekstrak characterId dari payload base64url JWT", () => {
    const payload = Buffer.from(
      JSON.stringify({ characterId: "char-123", name: "Kenji" }),
      "utf8",
    )
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
    expect(extractCharacterIdFromTicket(`hdr.${payload}.sig`)).toBe("char-123");
  });

  test("mengembalikan null untuk token tidak valid atau tanpa characterId", () => {
    expect(extractCharacterIdFromTicket("invalid")).toBeNull();
    expect(extractCharacterIdFromTicket("a.not-json.c")).toBeNull();
    const emptyPayload = Buffer.from(JSON.stringify({}), "utf8").toString(
      "base64url",
    );
    expect(extractCharacterIdFromTicket(`a.${emptyPayload}.c`)).toBeNull();
  });
});
