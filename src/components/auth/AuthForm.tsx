"use client";

import { ArrowRight, Lock, Mail, ScrollText, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";
import {
  MIN_NEW_PASSWORD_LENGTH,
  validateNewPasswordStrength,
} from "@/lib/password-policy";
import { clearLocalManualLogout } from "@/lib/session-guard";
import { TURNSTILE_TOKEN_HEADER } from "@/lib/turnstile";
import { GoogleAuthButton } from "./GoogleAuthButton";
import { TurnstileWidget } from "./TurnstileWidget";

interface AuthFormProps {
  mode: "login" | "register";
  noticeMessage?: string | null;
  noticeTone?: "warning" | "success";
  initialErrorMessage?: string | null;
  turnstileSiteKey?: string | null;
  turnstileMisconfigured?: boolean;
  googleEnabled?: boolean;
  passwordResetEnabled?: boolean;
}

export function AuthForm({
  mode,
  noticeMessage = null,
  noticeTone = "warning",
  initialErrorMessage = null,
  turnstileSiteKey = null,
  turnstileMisconfigured = false,
  googleEnabled = false,
  passwordResetEnabled = false,
}: AuthFormProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialErrorMessage,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegister = mode === "register";
  const turnstileEnabled = Boolean(turnstileSiteKey) && !turnstileMisconfigured;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current) return;

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (isRegister && cleanName.length < 2) {
      setErrorMessage("Nama akun minimal 2 karakter.");
      return;
    }
    if (!cleanEmail) {
      setErrorMessage("Masukkan alamat email yang valid.");
      return;
    }
    if (isRegister) {
      const strength = validateNewPasswordStrength(password, {
        email: cleanEmail,
        name: cleanName,
      });
      if (!strength.ok) {
        setErrorMessage(strength.message);
        return;
      }
    } else if (password.length < 8) {
      setErrorMessage("Kata sandi minimal 8 karakter.");
      return;
    }

    if (turnstileMisconfigured) {
      setErrorMessage("Konfigurasi verifikasi keamanan server belum lengkap.");
      return;
    }
    if (turnstileEnabled && !turnstileToken) {
      setErrorMessage(
        "Selesaikan verifikasi keamanan Cloudflare terlebih dahulu.",
      );
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    let didSucceed = false;
    const fetchOptions = turnstileEnabled
      ? { headers: { [TURNSTILE_TOKEN_HEADER]: turnstileToken } }
      : undefined;

    try {
      if (isRegister) {
        const result = await signUp.email({
          name: cleanName,
          email: cleanEmail,
          password,
          ...(fetchOptions ? { fetchOptions } : {}),
        });
        if (result.error) {
          setErrorMessage(mapAuthErrorMessage(result.error.message, mode));
          return;
        }
        didSucceed = true;
        clearLocalManualLogout();
        router.replace("/create-character");
        router.refresh();
      } else {
        const result = await signIn.email({
          email: cleanEmail,
          password,
          ...(fetchOptions ? { fetchOptions } : {}),
        });
        if (result.error) {
          setErrorMessage(mapAuthErrorMessage(result.error.message, mode));
          return;
        }
        didSucceed = true;
        clearLocalManualLogout();
        router.replace("/hub");
        router.refresh();
      }
    } catch {
      setErrorMessage(
        "Koneksi ke server gagal. Periksa jaringan lalu coba lagi.",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      if (turnstileEnabled) {
        setTurnstileToken("");
        if (!didSucceed) {
          setTurnstileResetSignal((prev) => prev + 1);
        }
      }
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
          {isRegister ? "Daftar Petualang Baru" : "Masuk ke Base Camp"}
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          {isRegister
            ? "Buat akun untuk menyimpan progres Dojo dan petualangan JLPT N5–N1."
            : "Lanjutkan perjalanan belajarmu dari checkpoint terakhir."}
        </p>
      </div>

      {noticeMessage && !errorMessage ? (
        <div
          role="status"
          className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
            noticeTone === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-amber-500/40 bg-amber-500/10 text-amber-200"
          }`}
        >
          {noticeMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        {isRegister ? (
          <div>
            <label
              htmlFor="auth-name"
              className="mb-1.5 block text-sm font-medium text-slate-200"
            >
              Nama Akun
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                maxLength={50}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Contoh: Arjunior"
                className="w-full rounded-xl border border-slate-700/80 bg-night-950 py-2.5 pr-4 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
              />
            </div>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="auth-email"
            className="mb-1.5 block text-sm font-medium text-slate-200"
          >
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="petualang@email.com"
              className="w-full rounded-xl border border-slate-700/80 bg-night-950 py-2.5 pr-4 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="auth-password"
              className="block text-sm font-medium text-slate-200"
            >
              Kata Sandi
            </label>
            {!isRegister && passwordResetEnabled ? (
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-gold-400 transition hover:text-amber-300"
              >
                Lupa kata sandi?
              </Link>
            ) : null}
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              required
              minLength={isRegister ? MIN_NEW_PASSWORD_LENGTH : 8}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={
                isRegister
                  ? "Min. 10 karakter (kombinasi huruf & angka)"
                  : "Masukkan kata sandi Anda"
              }
              className="w-full rounded-xl border border-slate-700/80 bg-night-950 py-2.5 pr-4 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
            />
          </div>
          {isRegister ? (
            <p className="mt-1.5 text-xs text-slate-400">
              Wajib minimal 10 karakter, gabungan huruf &amp; angka, serta tidak
              memuat nama atau email.
            </p>
          ) : null}
        </div>

        {turnstileMisconfigured ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            Konfigurasi verifikasi keamanan server belum lengkap. Hubungi
            pengelola aplikasi.
          </div>
        ) : turnstileEnabled && turnstileSiteKey ? (
          <div>
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              action={isRegister ? "register" : "login"}
              resetSignal={turnstileResetSignal}
              onTokenChange={setTurnstileToken}
              onErrorChange={setTurnstileError}
            />
            {turnstileError ? (
              <p role="alert" className="mt-1.5 text-xs text-amber-300">
                {turnstileError}
              </p>
            ) : null}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={
            isSubmitting ||
            turnstileMisconfigured ||
            (turnstileEnabled && !turnstileToken)
          }
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>
            {isSubmitting
              ? isRegister
                ? "Mendaftarkan akun..."
                : "Memeriksa sesi..."
              : isRegister
                ? "Daftar & Buat Karakter"
                : "Masuk"}
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      {googleEnabled ? (
        <div className="mt-4 space-y-4">
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="h-px flex-1 bg-slate-800" />
            <span>atau</span>
            <span className="h-px flex-1 bg-slate-800" />
          </div>
          <GoogleAuthButton
            mode={mode}
            disabled={isSubmitting}
            onError={setErrorMessage}
          />
        </div>
      ) : null}

      <div className="mt-6 border-t border-slate-800 pt-5 text-center text-sm text-slate-400">
        {isRegister ? (
          <>
            Sudah punya akun?{" "}
            <Link
              href="/login"
              className="font-semibold text-gold-400 transition hover:text-amber-300"
            >
              Masuk di sini
            </Link>
          </>
        ) : (
          <>
            Belum punya akun?{" "}
            <Link
              href="/register"
              className="font-semibold text-gold-400 transition hover:text-amber-300"
            >
              Daftar sekarang
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

function mapAuthErrorMessage(
  rawMessage: string | undefined,
  mode: "login" | "register",
): string {
  if (!rawMessage) {
    return mode === "login"
      ? "Gagal masuk. Periksa kembali email dan kata sandi."
      : "Gagal mendaftar. Coba lagi beberapa saat lagi.";
  }

  const lower = rawMessage.toLowerCase();
  if (
    lower.includes("terlalu banyak") ||
    lower.includes("rate limit") ||
    lower.includes("too many")
  ) {
    return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
  }
  if (
    lower.includes("invalid email or password") ||
    lower.includes("credential") ||
    lower.includes("user not found") ||
    lower.includes("invalid password")
  ) {
    return "Email atau kata sandi tidak cocok.";
  }
  if (lower.includes("already exists") || lower.includes("duplicate")) {
    return "Email ini sudah terdaftar. Silakan masuk dengan akun Anda.";
  }
  if (
    lower.includes("kata sandi") ||
    (lower.includes("password") && lower.includes("short"))
  ) {
    return rawMessage.includes("Kata sandi")
      ? rawMessage
      : "Kata sandi belum memenuhi syarat keamanan minimal.";
  }
  if (lower.includes("verifikasi") || lower.includes("keamanan")) {
    return rawMessage;
  }
  return mode === "login"
    ? "Gagal masuk. Periksa kembali email dan kata sandi."
    : "Gagal mendaftar. Periksa kembali data Anda lalu coba lagi.";
}
