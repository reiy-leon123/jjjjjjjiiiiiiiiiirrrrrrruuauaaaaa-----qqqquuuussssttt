import { describe, expect, test } from "bun:test";
import { generateRoomCode, isValidRoomCode } from "./room-code";

describe("room-code generator", () => {
  test("menghasilkan kode 6 karakter tanpa karakter ambigu 0/O/1/I/L", () => {
    const generated = new Set<string>();
    for (let i = 0; i < 100; i += 1) {
      const code = generateRoomCode();
      expect(code.length).toBe(6);
      expect(/[0O1IL]/.test(code)).toBe(false);
      expect(isValidRoomCode(code)).toBe(true);
      generated.add(code);
    }
    expect(generated.size).toBe(100);
  });
});
