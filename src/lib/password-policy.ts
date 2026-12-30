export const MIN_NEW_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;

const COMMON_WEAK_PASSWORDS = new Set([
  "password123",
  "password1234",
  "qwerty1234",
  "qwerty12345",
  "admin12345",
  "1234567890",
  "123456789a",
  "abcdefgh12",
  "abc1234567",
  "indonesia1",
  "indonesia123",
  "nihongo123",
  "arujiquest1",
  "aruji12345",
  "rahasia123",
  "letmein123",
  "welcome123",
]);

export type PasswordStrengthResult =
  { ok: true } | { ok: false; message: string };

/**
 * Kebijakan kekuatan kata sandi untuk pendaftaran akun baru (Aruji Quest).
 * Akun lama tetap bisa masuk karena validasi ini hanya diterapkan pada pendaftaran baru.
 */
export function validateNewPasswordStrength(
  password: string,
  context?: { email?: string; name?: string },
): PasswordStrengthResult {
  if (
    typeof password !== "string" ||
    password.length < MIN_NEW_PASSWORD_LENGTH
  ) {
    return {
      ok: false,
      message: `Kata sandi minimal ${MIN_NEW_PASSWORD_LENGTH} karakter.`,
    };
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      ok: false,
      message: `Kata sandi maksimal ${MAX_PASSWORD_LENGTH} karakter.`,
    };
  }

  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      ok: false,
      message: "Kata sandi wajib menggabungkan huruf dan angka.",
    };
  }

  if (/^(.)\1+$/.test(password)) {
    return {
      ok: false,
      message:
        "Kata sandi terlalu mudah ditebak. Gunakan kombinasi yang lebih beragam.",
    };
  }

  const lower = password.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    return {
      ok: false,
      message:
        "Kata sandi ini terlalu umum. Pilih kombinasi lain yang lebih unik.",
    };
  }

  const emailLocal = context?.email?.trim().toLowerCase().split("@")[0] ?? "";
  if (emailLocal.length >= 4 && lower.includes(emailLocal)) {
    return {
      ok: false,
      message: "Kata sandi tidak boleh memuat alamat email Anda.",
    };
  }

  const cleanName =
    context?.name?.trim().toLowerCase().replace(/\s+/g, "") ?? "";
  if (cleanName.length >= 4 && lower.includes(cleanName)) {
    return {
      ok: false,
      message: "Kata sandi tidak boleh memuat nama akun Anda.",
    };
  }

  return { ok: true };
}
