"use client";

import { useRef, useState } from "react";
import { linkSocial, signIn } from "@/lib/auth-client";
import { clearLocalManualLogout } from "@/lib/session-guard";

interface GoogleAuthButtonProps {
  mode: "login" | "register" | "link";
  disabled?: boolean;
  onError?: (message: string) => void;
  className?: string;
}

export function GoogleAuthButton({
  mode,
  disabled = false,
  onError,
  className = "",
}: GoogleAuthButtonProps) {
  const isSubmittingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const label =
    mode === "link"
      ? "Tautkan Akun Google"
      : mode === "register"
        ? "Daftar dengan Google"
        : "Lanjutkan dengan Google";

  async function handleGoogleAuth() {
    if (isSubmittingRef.current || disabled) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      if (mode === "link") {
        const result = await linkSocial({
          provider: "google",
          callbackURL: "/hub?accountNotice=google_linked",
          errorCallbackURL: "/hub?accountError=1",
        });
        if (result?.error) {
          onError?.("Gagal memulai penautan akun Google. Silakan coba lagi.");
          isSubmittingRef.current = false;
          setIsSubmitting(false);
        }
        return;
      }

      clearLocalManualLogout();
      const result = await signIn.social({
        provider: "google",
        callbackURL: "/hub",
        newUserCallbackURL: "/create-character",
        errorCallbackURL: "/login",
      });
      if (result?.error) {
        onError?.("Gagal memulai masuk dengan Google. Silakan coba lagi.");
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
    } catch {
      onError?.(
        "Koneksi ke layanan Google gagal. Periksa jaringan lalu coba lagi.",
      );
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={disabled || isSubmitting}
      onClick={() => void handleGoogleAuth()}
      className={`inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-700/90 bg-night-950 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-night-850 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
        <path
          fill="#EA4335"
          d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
        />
        <path
          fill="#34A853"
          d="M3.3 7.3l3.2 2.3C7.4 7.7 9.5 6.2 12 6.2c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 8.2 2.2 4.9 4.3 3.3 7.3z"
        />
        <path
          fill="#FBBC05"
          d="M12 21.8c2.5 0 4.6-.8 6.1-2.2l-2.9-2.4c-.8.6-1.8 1-3.2 1-2.5 0-4.6-1.7-5.4-4l-3.3 2.5c1.6 3.1 4.9 5.1 8.7 5.1z"
        />
        <path
          fill="#4285F4"
          d="M21.4 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2.2 2.9l2.9 2.4c1.7-1.6 3.3-4.1 3.3-7.6z"
        />
      </svg>
      <span>{isSubmitting ? "Menghubungkan ke Google..." : label}</span>
    </button>
  );
}
