import { describe, expect, test } from "bun:test";
import { validateNewPasswordStrength } from "./password-policy";

describe("password-policy", () => {
  test("menerima kata sandi baru minimal 10 karakter kombinasi huruf dan angka", () => {
    expect(
      validateNewPasswordStrength("SakuraBlade99", {
        email: "kenji@example.com",
        name: "Kenji",
      }),
    ).toEqual({ ok: true });
  });

  test("menolak kata sandi kurang dari 10 karakter atau hanya huruf/angka", () => {
    expect(validateNewPasswordStrength("Abc12345").ok).toBe(false);
    expect(validateNewPasswordStrength("abcdefghijkl").ok).toBe(false);
    expect(validateNewPasswordStrength("123456789012").ok).toBe(false);
  });

  test("menolak kata sandi umum, pengulangan karakter, atau memuat email/nama akun", () => {
    expect(validateNewPasswordStrength("password123").ok).toBe(false);
    expect(
      validateNewPasswordStrength("KenjiSamurai1", {
        email: "kenji@example.com",
        name: "Kenji",
      }).ok,
    ).toBe(false);
    expect(
      validateNewPasswordStrength("arjunior2026", {
        email: "arjunior@example.com",
        name: "Arjunior",
      }).ok,
    ).toBe(false);
  });
});
