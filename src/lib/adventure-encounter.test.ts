import { describe, expect, test } from "bun:test";
import {
  ALL_NORMAL_MONSTERS_MASK,
  buildEncounterKey,
  canAttemptShortcut,
  canClearBossStage,
  canReachRegularCheckpoint,
  canStartBossEncounter,
  ENCOUNTER_BIT_NORMAL_0,
  ENCOUNTER_BIT_NORMAL_1,
  ENCOUNTER_BIT_NORMAL_2,
} from "./adventure-encounter";

describe("adventure-encounter server-authoritative gating", () => {
  test("menolak checkpoint reguler sebelum 3 monster atau jalur shortcut selesai", () => {
    expect(
      canReachRegularCheckpoint(
        { defeatedSlotsMask: 0, shortcutCleared: false },
        0,
      ),
    ).toBe(false);

    expect(
      canReachRegularCheckpoint(
        {
          defeatedSlotsMask: ENCOUNTER_BIT_NORMAL_0 | ENCOUNTER_BIT_NORMAL_1,
          shortcutCleared: false,
        },
        0,
      ),
    ).toBe(false);

    expect(
      canReachRegularCheckpoint(
        {
          defeatedSlotsMask: ALL_NORMAL_MONSTERS_MASK,
          shortcutCleared: false,
        },
        0,
      ),
    ).toBe(true);

    // Jalur shortcut sah setelah monster pertama (bit 0) kalah
    expect(
      canReachRegularCheckpoint(
        {
          defeatedSlotsMask: ENCOUNTER_BIT_NORMAL_0,
          shortcutCleared: true,
        },
        1,
      ),
    ).toBe(true);

    // Checkpoint segmen Boss (cp 2 -> cp 3) dilarang memakai mode reach biasa
    expect(
      canReachRegularCheckpoint(
        {
          defeatedSlotsMask: ALL_NORMAL_MONSTERS_MASK,
          shortcutCleared: false,
        },
        2,
      ),
    ).toBe(false);
  });

  test("gerbang Boss & Stage Clear hanya terbuka setelah syarat server terpenuhi", () => {
    expect(
      canStartBossEncounter(
        { defeatedSlotsMask: ENCOUNTER_BIT_NORMAL_0, shortcutCleared: false },
        2,
      ),
    ).toBe(false);

    expect(
      canStartBossEncounter(
        { defeatedSlotsMask: ALL_NORMAL_MONSTERS_MASK, shortcutCleared: false },
        2,
      ),
    ).toBe(true);

    expect(
      canStartBossEncounter(
        { defeatedSlotsMask: ENCOUNTER_BIT_NORMAL_0, shortcutCleared: true },
        2,
      ),
    ).toBe(true);

    expect(canClearBossStage({ bossDefeated: false }, 2)).toBe(false);
    expect(canClearBossStage({ bossDefeated: true }, 2)).toBe(true);
    expect(canClearBossStage({ bossDefeated: true }, 0)).toBe(false);
  });

  test("shortcut hanya bisa dicoba sekali setelah monster pertama kalah", () => {
    expect(
      canAttemptShortcut({ defeatedSlotsMask: 0, shortcutAttempted: false }),
    ).toBe(false);
    expect(
      canAttemptShortcut({
        defeatedSlotsMask: ENCOUNTER_BIT_NORMAL_0,
        shortcutAttempted: false,
      }),
    ).toBe(true);
    expect(
      canAttemptShortcut({
        defeatedSlotsMask: ENCOUNTER_BIT_NORMAL_0,
        shortcutAttempted: true,
      }),
    ).toBe(false);
  });

  test("buildEncounterKey memetakan slot normal, ambush, boss, dan shortcut", () => {
    expect(buildEncounterKey({ difficulty: "shortcut" })).toBe("shortcut");
    expect(buildEncounterKey({ difficulty: "boss" })).toBe("boss");
    expect(buildEncounterKey({ difficulty: "boss_rage" })).toBe("boss");
    expect(buildEncounterKey({ difficulty: "normal", isAmbush: true })).toBe(
      "ambush",
    );
    expect(buildEncounterKey({ difficulty: "normal", encounterIndex: 2 })).toBe(
      "normal:2",
    );
    expect(
      ENCOUNTER_BIT_NORMAL_0 | ENCOUNTER_BIT_NORMAL_1 | ENCOUNTER_BIT_NORMAL_2,
    ).toBe(ALL_NORMAL_MONSTERS_MASK);
  });
});
