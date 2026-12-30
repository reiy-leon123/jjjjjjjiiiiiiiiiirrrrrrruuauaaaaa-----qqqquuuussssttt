"use client";

import { ArrowLeft, CheckCircle2, Mail, ScrollText } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { requestPasswordReset } from "@/lib/auth-client";
import { TURNSTILE_TOKEN_HEADER } from "@/lib/turnstile";
import { TurnstileWidget } from "./TurnstileWidget";

const RESEND_COOLDOWN_SECONDS = 60;

interface ForgotPasswordFormProps {
  passwordResetEnabled: boolean;
  turnstileSiteKey?: string | null;
  turnstileMisconfigured?: boolean;
}

export function ForgotPasswordForm({
  passwordResetEnabled,
  turnstileSiteKey = null,
  turnstileMisconfigured = false,
}: ForgotPasswordFormProps) {
  const isSubmittingRef = useRef(false);

  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileError, setTurnstileError] = useState<string | null>(null);
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  const turnstileEnabled = Boolean(turnstileSiteKey) && !turnstileMisconfigured;

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current || !passwordResetEnabled) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorMessage("Masukkan alamat email yang valid.");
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

    const fetchOptions = turnstileEnabled
      ? { headers: { [TURNSTILE_TOKEN_HEADER]: turnstileToken } }
      : undefined;

    try {
      const result = await requestPasswordReset({
        email: cleanEmail,
        redirectTo: "/reset-password",
        ...(fetchOptions ? { fetchOptions } : {}),
      });

      if (result.error) {
        const raw = result.error.message ?? "";
        const lower = raw.toLowerCase();
        if (
          lower.includes("terlalu banyak") ||
          lower.includes("rate limit") ||
          lower.includes("too many")
        ) {
          setErrorMessage(
            "Terlalu banyak permintaan. Tunggu beberapa menit lalu coba lagi.",
          );
        } else if (
          lower.includes("verifikasi") ||
          lower.includes("keamanan") ||
          lower.includes("belum diaktifkan")
        ) {
          setErrorMessage(raw);
        } else {
          setErrorMessage(
            "Permintaan gagal diproses. Periksa email lalu coba lagi.",
          );
        }
        return;
      }

      setSubmittedEmail(cleanEmail);
      setCooldownSec(RESEND_COOLDOWN_SECONDS);
    } catch {
      setErrorMessage(
        "Koneksi ke server gagal. Periksa jaringan lalu coba lagi.",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      if (turnstileEnabled) {
        setTurnstileToken("");
        setTurnstileResetSignal((prev) => prev + 1);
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
        <h1 className="text-2xl font-bold text-slate-50">Lupa Kata Sandi</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Kami akan mengirimkan tautan pengaturan ulang kata sandi ke email akun
          Anda.
        </p>
      </div>

      {!passwordResetEnabled ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200"
          >
            Pemulihan kata sandi lewat email tidak aktif pada server offline
            ini. Hubungi pengelola server untuk mengatur ulang kata sandi akun
            Anda.
          </div>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-night-850 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-slate-500"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Halaman Masuk</span>
          </Link>
        </div>
      ) : submittedEmail ? (
        <div className="space-y-5">
          <div
            role="status"
            className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-100"
          >
            <div className="mb-2 flex items-center gap-2 font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Permintaan diterima</span>
            </div>
            <p className="leading-relaxed text-emerald-100/90">
              Jika alamat{" "}
              <strong className="text-white">{submittedEmail}</strong> terdaftar
              di Aruji Quest, tautan pengaturan ulang kata sandi sudah dikirim.
              Periksa kotak masuk maupun folder spam dalam beberapa menit.
            </p>
          </div>

          <button
            type="button"
            disabled={cooldownSec > 0}
            onClick={() => {
              setSubmittedEmail(null);
              setErrorMessage(null);
            }}
            className="inline-flex w-full items-center justify-center rounded-xl border border-slate-700 bg-night-850 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-gold-400/60 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cooldownSec > 0
              ? `Kirim ulang tersedia dalam ${cooldownSec} detik`
              : "Kirim ulang tautan"}
          </button>

          <div className="text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold-400 transition hover:text-amber-300"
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
                htmlFor="forgot-email"
                className="mb-1.5 block text-sm font-medium text-slate-200"
              >
                Email Akun
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="forgot-email"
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
                  action="forgot_password"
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
              className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Mengirim tautan..." : "Kirim Tautan Reset"}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-800 pt-5 text-center text-sm text-slate-400">
            Ingat kata sandi Anda?{" "}
            <Link
              href="/login"
              className="font-semibold text-gold-400 transition hover:text-amber-300"
            >
              Masuk di sini
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
