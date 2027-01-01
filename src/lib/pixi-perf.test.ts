import { describe, expect, test } from "bun:test";
import { useGameStore } from "@/stores/useGameStore";
import { useMultiplayerStore } from "@/stores/useMultiplayerStore";
import {
  resolveAdventureTickerPolicy,
  resolveMultiplayerTickerPolicy,
  resolvePixiPerfProfile,
} from "./pixi-perf";

describe("pixi-perf adaptive profile & ticker policies", () => {
  test("resolvePixiPerfProfile memilih WebGL low-power adaptif untuk HP dan laptop", () => {
    const mobileHighDpr = resolvePixiPerfProfile({
      isMobileOrTouch: true,
      devicePixelRatio: 3,
    });
    expect(mobileHighDpr).toEqual({
      isMobileOrTouch: true,
      preference: "webgl",
      powerPreference: "low-power",
      activeMaxFPS: 30,
      idleMaxFPS: 15,
      resolution: 1.5,
      antialias: false,
    });

    const desktopStandard = resolvePixiPerfProfile({
      isMobileOrTouch: false,
      devicePixelRatio: 1,
    });
    expect(desktopStandard).toEqual({
      isMobileOrTouch: false,
      preference: "webgl",
      powerPreference: "low-power",
      activeMaxFPS: 60,
      idleMaxFPS: 15,
      resolution: 1,
      antialias: true,
    });

    const desktopRetina = resolvePixiPerfProfile({
      isMobileOrTouch: false,
      devicePixelRatio: 2,
    });
    expect(desktopRetina.resolution).toBe(2);
    expect(desktopRetina.antialias).toBe(false);
    expect(desktopRetina.activeMaxFPS).toBe(60);
  });

  test("resolveAdventureTickerPolicy menghentikan render saat hidden/paused/modal dan turunkan FPS saat idle kuis", () => {
    const profile = { activeMaxFPS: 30, idleMaxFPS: 15 };

    expect(
      resolveAdventureTickerPolicy({
        hidden: true,
        isPaused: false,
        phase: "EXPLORING",
        hasActiveEffects: true,
        profile,
      }),
    ).toEqual({ running: false, maxFPS: 15 });

    expect(
      resolveAdventureTickerPolicy({
        hidden: false,
        isPaused: true,
        phase: "EXPLORING",
        hasActiveEffects: false,
        profile,
      }),
    ).toEqual({ running: false, maxFPS: 15 });

    expect(
      resolveAdventureTickerPolicy({
        hidden: false,
        isPaused: false,
        phase: "CHECKPOINT_REACHED",
        hasActiveEffects: false,
        profile,
      }),
    ).toEqual({ running: false, maxFPS: 15 });

    expect(
      resolveAdventureTickerPolicy({
        hidden: false,
        isPaused: false,
        phase: "COMBAT_TURN",
        hasActiveEffects: false,
        profile,
      }),
    ).toEqual({ running: true, maxFPS: 15 });

    expect(
      resolveAdventureTickerPolicy({
        hidden: false,
        isPaused: false,
        phase: "COMBAT_TURN",
        hasActiveEffects: true,
        profile,
      }),
    ).toEqual({ running: true, maxFPS: 30 });

    expect(
      resolveAdventureTickerPolicy({
        hidden: false,
        isPaused: false,
        phase: "EXPLORING",
        hasActiveEffects: false,
        profile,
      }),
    ).toEqual({ running: true, maxFPS: 30 });
  });

  test("resolveMultiplayerTickerPolicy berhenti saat hidden dan hemat FPS saat idle", () => {
    const profile = { activeMaxFPS: 60, idleMaxFPS: 15 };
    expect(
      resolveMultiplayerTickerPolicy({
        hidden: true,
        hasActiveEffects: true,
        profile,
      }),
    ).toEqual({ running: false, maxFPS: 15 });
    expect(
      resolveMultiplayerTickerPolicy({
        hidden: false,
        hasActiveEffects: false,
        profile,
      }),
    ).toEqual({ running: true, maxFPS: 15 });
    expect(
      resolveMultiplayerTickerPolicy({
        hidden: false,
        hasActiveEffects: true,
        profile,
      }),
    ).toEqual({ running: true, maxFPS: 60 });
  });

  test("useGameStore.pauseFromTabHidden hanya menjeda saat EXPLORING dan reset saat dilanjutkan", () => {
    const store = useGameStore.getState();
    store.setPhase("EXPLORING");
    store.setPaused(false);
    expect(useGameStore.getState().pausedByTabHidden).toBe(false);

    store.pauseFromTabHidden();
    expect(useGameStore.getState().isPaused).toBe(true);
    expect(useGameStore.getState().pausedByTabHidden).toBe(true);

    store.setPaused(false);
    expect(useGameStore.getState().isPaused).toBe(false);
    expect(useGameStore.getState().pausedByTabHidden).toBe(false);

    // Tidak mengubah state pause ketika sedang COMBAT_TURN (timer anti-cheat tetap jalan)
    store.setPhase("COMBAT_TURN");
    store.pauseFromTabHidden();
    expect(useGameStore.getState().isPaused).toBe(false);
    expect(useGameStore.getState().pausedByTabHidden).toBe(false);
  });

  test("useMultiplayerStore.pruneOldEmotes mempertahankan referensi array bila tidak ada perubahan", () => {
    useMultiplayerStore.getState().reset();
    const emptyBefore = useMultiplayerStore.getState().activeEmotes;
    useMultiplayerStore.getState().pruneOldEmotes(10_000);
    expect(useMultiplayerStore.getState().activeEmotes).toBe(emptyBefore);

    useMultiplayerStore.getState().pushEmote({
      id: "em-1",
      characterId: "c1",
      name: "Kenji",
      emoteId: "ganbare",
      sentAt: 10_000,
    });
    const listWithFresh = useMultiplayerStore.getState().activeEmotes;
    useMultiplayerStore.getState().pruneOldEmotes(11_000);
    expect(useMultiplayerStore.getState().activeEmotes).toBe(listWithFresh);

    useMultiplayerStore.getState().pruneOldEmotes(14_000);
    expect(useMultiplayerStore.getState().activeEmotes.length).toBe(0);

    // Pesan teks room chat bertahan 4.5 detik
    useMultiplayerStore.getState().pushEmote({
      id: "chat-1",
      characterId: "c1",
      name: "Kenji",
      emoteId: "chat-bubble",
      chatText: "Halo tim!",
      sentAt: 20_000,
      source: "chat",
    });
    useMultiplayerStore.getState().pruneOldEmotes(24_000);
    expect(useMultiplayerStore.getState().activeEmotes.length).toBe(1);
    useMultiplayerStore.getState().pruneOldEmotes(24_600);
    expect(useMultiplayerStore.getState().activeEmotes.length).toBe(0);
  });
});
