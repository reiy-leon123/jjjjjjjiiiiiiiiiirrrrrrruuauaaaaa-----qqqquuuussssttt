"use client";

import { ArrowLeft, Eye, EyeOff, Lock, ScrollText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { resetPassword } from "@/lib/auth-client";
import {
  MIN_NEW_PASSWORD_LENGTH,
  validateNewPasswordStrength,
} from "@/lib/password-policy";
import { PASSWORD_RESET_SUCCESS_REASON } from "@/lib/session-guard";

interface ResetPasswordFormProps {
  initialToken: string;
  initialError?: string | null;
}

export function ResetPasswordForm({
  initialToken,
  initialError = null,
}: ResetPasswordFormProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);

  const [token] = useState(initialToken.trim());
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.location.search) return;
    try {
      window.history.replaceState(null, "", "/reset-password");
    } catch {
      // Abaikan jika browser membatasi history.replaceState pada konteks privat
    }
  }, []);

  const invalidToken = Boolean(initialError) || token.length === 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current || invalidToken) return;

    const strength = validateNewPasswordStrength(newPassword);
    if (!strength.ok) {
      setErrorMessage(strength.message);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await resetPassword({
        token,
        newPassword,
      });

      if (result.error) {
        const raw = result.error.message ?? "";
        const lower = raw.toLowerCase();
        if (lower.includes("invalid") || lower.includes("expired")) {
          setErrorMessage(
            "Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru.",
          );
        } else if (lower.includes("kata sandi") || lower.includes("terlalu")) {
          setErrorMessage(raw);
        } else {
          setErrorMessage(
            "Gagal memperbarui kata sandi. Minta tautan reset baru lalu coba lagi.",
          );
        }
        return;
      }

      router.replace(`/login?reason=${PASSWORD_RESET_SUCCESS_REASON}`);
      router.refresh();
    } catch {
      setErrorMessage(
        "Koneksi ke server gagal. Periksa jaringan lalu coba lagi.",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-night-900/95 p-4 shadow-2xl shadow-black/60 backdrop-blur sm:p-7">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-crimson-500/40 bg-crimson-500/10 px-3.5 py-1 text-xs font-semibold tracking-wider text-rose-200 uppercase">
          <ScrollText className="h-3.5 w-3.5 text-gold-400" />
          Aruji Quest
          <span className="font-jp text-gold-400">主クエスト</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-50">
          Atur Ulang Kata Sandi
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Buat kata sandi baru yang kuat untuk mengamankan akun Anda.
        </p>
      </div>

      {invalidToken ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            Tautan pengaturan ulang kata sandi tidak valid atau sudah
            kedaluwarsa. Silakan minta tautan baru.
          </div>
          <Link
            href="/forgot-password"
            className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500"
          >
            Minta Tautan Reset Baru
          </Link>
          <div className="text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition hover:text-slate-200"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali ke Halaman Masuk</span>
            </Link>
          </div>
        </div>
      ) : (
        <>
          {errorMessage ? (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
            >
              {errorMessage}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reset-new-password"
                className="mb-1.5 block text-sm font-medium text-slate-200"
              >
                Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="reset-new-password"
                  name="newPassword"
                  type={showNewPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={MIN_NEW_PASSWORD_LENGTH}
                  maxLength={128}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="Min. 10 karakter (huruf & angka)"
                  className="w-full rounded-xl border border-slate-700/80 bg-night-950 py-2.5 pr-10 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={
                    showNewPassword
                      ? "Sembunyikan kata sandi baru"
                      : "Tampilkan kata sandi baru"
                  }
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 transition hover:text-slate-200"
                >
                  {showNewPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Wajib minimal 10 karakter dan menggabungkan huruf serta angka.
              </p>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="mb-1.5 block text-sm font-medium text-slate-200"
              >
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="reset-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={MIN_NEW_PASSWORD_LENGTH}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full rounded-xl border border-slate-700/80 bg-night-950 py-2.5 pr-10 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? "Sembunyikan konfirmasi kata sandi"
                      : "Tampilkan konfirmasi kata sandi"
                  }
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 transition hover:text-slate-200"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? "Menyimpan kata sandi..."
                : "Simpan Kata Sandi Baru"}
            </button>
          </form>
        </>
      )}
    </div>
  );
}
