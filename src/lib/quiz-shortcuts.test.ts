import { describe, expect, it } from "bun:test";
import {
  isContinueShortcut,
  isEditableShortcutTarget,
  resolveFsrsRatingShortcut,
  resolveOptionShortcutIndex,
} from "./quiz-shortcuts";

describe("quiz-shortcuts", () => {
  describe("resolveOptionShortcutIndex", () => {
    it("memetakan Q/W/E/R/T/Y (huruf kecil & besar) ke indeks 0..5", () => {
      expect(resolveOptionShortcutIndex({ key: "q" }, 4)).toBe(0);
      expect(resolveOptionShortcutIndex({ key: "W" }, 4)).toBe(1);
      expect(resolveOptionShortcutIndex({ key: "e" }, 4)).toBe(2);
      expect(resolveOptionShortcutIndex({ key: "R" }, 4)).toBe(3);
      expect(resolveOptionShortcutIndex({ key: "t" }, 6)).toBe(4);
      expect(resolveOptionShortcutIndex({ key: "Y" }, 6)).toBe(5);
    });

    it("memetakan angka 1-6 dan numpad ke indeks 0..5", () => {
      expect(resolveOptionShortcutIndex({ key: "1" }, 4)).toBe(0);
      expect(resolveOptionShortcutIndex({ key: "4" }, 4)).toBe(3);
      expect(resolveOptionShortcutIndex({ key: "6" }, 6)).toBe(5);
      expect(resolveOptionShortcutIndex({ key: "2", code: "Numpad2" }, 4)).toBe(
        1,
      );
    });

    it("mendukung IME Jepang via event.code saat key bernilai Process atau kana", () => {
      expect(
        resolveOptionShortcutIndex({ key: "Process", code: "KeyQ" }, 4),
      ).toBe(0);
      expect(resolveOptionShortcutIndex({ key: "い", code: "KeyE" }, 4)).toBe(
        2,
      );
      expect(
        resolveOptionShortcutIndex({ key: "Process", code: "Digit4" }, 4),
      ).toBe(3);
    });

    it("menghormati batas optionCount", () => {
      expect(resolveOptionShortcutIndex({ key: "t" }, 4)).toBe(-1);
      expect(resolveOptionShortcutIndex({ key: "5" }, 4)).toBe(-1);
      expect(resolveOptionShortcutIndex({ key: "q" }, 0)).toBe(-1);
    });

    it("mengabaikan modifier Ctrl/Meta/Alt dan key repeat", () => {
      expect(resolveOptionShortcutIndex({ key: "r", ctrlKey: true }, 4)).toBe(
        -1,
      );
      expect(resolveOptionShortcutIndex({ key: "w", metaKey: true }, 4)).toBe(
        -1,
      );
      expect(resolveOptionShortcutIndex({ key: "q", altKey: true }, 4)).toBe(
        -1,
      );
      expect(resolveOptionShortcutIndex({ key: "q", repeat: true }, 4)).toBe(
        -1,
      );
    });

    it("mengabaikan event saat fokus berada di input/select/textarea/contentEditable", () => {
      expect(
        resolveOptionShortcutIndex(
          { key: "q", target: { tagName: "SELECT" } },
          4,
        ),
      ).toBe(-1);
      expect(
        resolveOptionShortcutIndex(
          { key: "w", target: { tagName: "INPUT" } },
          4,
        ),
      ).toBe(-1);
      expect(
        resolveOptionShortcutIndex(
          { key: "e", target: { tagName: "TEXTAREA" } },
          4,
        ),
      ).toBe(-1);
      expect(
        resolveOptionShortcutIndex(
          { key: "r", target: { tagName: "DIV", isContentEditable: true } },
          4,
        ),
      ).toBe(-1);
      expect(isEditableShortcutTarget({ tagName: "BUTTON" })).toBe(false);
    });
  });

  describe("resolveFsrsRatingShortcut", () => {
    it("memetakan tombol 1-4 dan Numpad1-4 ke rating 1..4", () => {
      expect(resolveFsrsRatingShortcut({ key: "1" })).toBe(1);
      expect(resolveFsrsRatingShortcut({ key: "2" })).toBe(2);
      expect(resolveFsrsRatingShortcut({ key: "3" })).toBe(3);
      expect(resolveFsrsRatingShortcut({ key: "4" })).toBe(4);
      expect(
        resolveFsrsRatingShortcut({ key: "Process", code: "Numpad3" }),
      ).toBe(3);
      expect(resolveFsrsRatingShortcut({ key: "q" })).toBeNull();
      expect(resolveFsrsRatingShortcut({ key: "5" })).toBeNull();
      expect(resolveFsrsRatingShortcut({ key: "1", ctrlKey: true })).toBeNull();
    });
  });

  describe("isContinueShortcut", () => {
    it("mengenali Enter dan Spasi serta mengabaikan modifier/editable target", () => {
      expect(isContinueShortcut({ key: "Enter" })).toBe(true);
      expect(isContinueShortcut({ key: " " })).toBe(true);
      expect(isContinueShortcut({ key: "Process", code: "Space" })).toBe(true);
      expect(isContinueShortcut({ key: "Enter", repeat: true })).toBe(false);
      expect(isContinueShortcut({ key: " ", altKey: true })).toBe(false);
      expect(
        isContinueShortcut({ key: "Enter", target: { tagName: "SELECT" } }),
      ).toBe(false);
    });
  });
});
