"use client";

import {
  CheckCircle2,
  KeyRound,
  Link2Off,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Modal } from "@/components/ui/Modal";
import { changePassword, unlinkAccount } from "@/lib/auth-client";
import {
  MIN_NEW_PASSWORD_LENGTH,
  validateNewPasswordStrength,
} from "@/lib/password-policy";
import { GoogleAuthButton } from "./GoogleAuthButton";

interface LinkedAccountInfo {
  id: string;
  providerId: string;
}

interface AccountSecurityState {
  email: string;
  emailVerified: boolean;
  hasPassword: boolean;
  linkedProviders: string[];
  linkedAccounts: LinkedAccountInfo[];
  googleEnabled: boolean;
}

interface AccountSecurityModalProps {
  open: boolean;
  onClose: () => void;
}

export function AccountSecurityModal({
  open,
  onClose,
}: AccountSecurityModalProps) {
  const isSubmittingRef = useRef(false);

  const [status, setStatus] = useState<AccountSecurityState | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleSuccess, setGoogleSuccess] = useState<string | null>(null);

  const [isMutating, setIsMutating] = useState(false);

  const fetchSecurityStatus = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/account/security", {
        method: "GET",
        cache: "no-store",
        signal,
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setLoadError(
          json?.error?.message ?? "Gagal memuat informasi keamanan akun.",
        );
        return;
      }
      const data = (await res.json()) as AccountSecurityState;
      setStatus(data);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setLoadError("Koneksi terputus saat memuat keamanan akun.");
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setPasswordError(null);
    setPasswordSuccess(null);
    setGoogleError(null);
    setGoogleSuccess(null);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");

    const controller = new AbortController();
    void fetchSecurityStatus(controller.signal);
    return () => controller.abort();
  }, [open, fetchSecurityStatus]);

  const googleAccount = status?.linkedAccounts.find(
    (item) => item.providerId === "google",
  );

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current || !status) return;

    if (!currentPassword) {
      setPasswordError("Masukkan kata sandi Anda saat ini.");
      return;
    }
    const strength = validateNewPasswordStrength(newPassword, {
      email: status.email,
    });
    if (!strength.ok) {
      setPasswordError(strength.message);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    isSubmittingRef.current = true;
    setIsMutating(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    try {
      const result = await changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });

      if (result.error) {
        const raw = result.error.message ?? "";
        const lower = raw.toLowerCase();
        if (lower.includes("invalid password") || lower.includes("wrong")) {
          setPasswordError("Kata sandi saat ini tidak cocok.");
        } else if (
          lower.includes("kata sandi") ||
          lower.includes("terlalu banyak")
        ) {
          setPasswordError(raw);
        } else if (lower.includes("fresh")) {
          setPasswordError(
            "Sesi Anda sudah terlalu lama. Silakan keluar lalu masuk kembali sebelum mengubah kata sandi.",
          );
        } else {
          setPasswordError("Gagal mengubah kata sandi. Silakan coba lagi.");
        }
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess(
        "Kata sandi berhasil diubah. Sesi di perangkat lain telah dicabut.",
      );
    } catch {
      setPasswordError(
        "Koneksi ke server gagal. Periksa jaringan lalu coba lagi.",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsMutating(false);
    }
  }

  async function handleSetBackupPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current || !status) return;

    const strength = validateNewPasswordStrength(newPassword, {
      email: status.email,
    });
    if (!strength.ok) {
      setPasswordError(strength.message);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    isSubmittingRef.current = true;
    setIsMutating(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setPasswordError(
          json?.error?.message ?? "Gagal mengatur kata sandi cadangan.",
        );
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess(
        "Kata sandi cadangan berhasil diatur. Anda kini dapat masuk dengan email dan kata sandi.",
      );
      await fetchSecurityStatus();
    } catch {
      setPasswordError(
        "Koneksi ke server gagal. Periksa jaringan lalu coba lagi.",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsMutating(false);
    }
  }

  async function handleUnlinkGoogle() {
    if (isSubmittingRef.current || !status || !googleAccount) return;
    if (!status.hasPassword) {
      setGoogleError(
        "Atur kata sandi cadangan terlebih dahulu agar akun Anda tidak terkunci.",
      );
      return;
    }

    isSubmittingRef.current = true;
    setIsMutating(true);
    setGoogleError(null);
    setGoogleSuccess(null);

    try {
      const result = await unlinkAccount({ accountId: googleAccount.id });
      if (result.error) {
        const raw = result.error.message ?? "";
        const lower = raw.toLowerCase();
        if (lower.includes("fresh")) {
          setGoogleError(
            "Sesi Anda sudah terlalu lama. Silakan keluar lalu masuk kembali sebelum melepas tautan Google.",
          );
        } else {
          setGoogleError(
            "Gagal melepas tautan akun Google. Silakan coba lagi.",
          );
        }
        return;
      }

      setGoogleSuccess("Tautan akun Google berhasil dilepas.");
      await fetchSecurityStatus();
    } catch {
      setGoogleError(
        "Koneksi ke server gagal. Periksa jaringan lalu coba lagi.",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsMutating(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!isMutating) onClose();
      }}
      title="Keamanan Akun"
      description="Kelola kata sandi dan penautan akun Google Anda."
      dismissible={!isMutating}
      maxWidthClass="max-w-lg"
    >
      <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1">
        {loading && !status ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-gold-400" />
            <span>Memuat status keamanan akun...</span>
          </div>
        ) : loadError && !status ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
          >
            {loadError}
          </div>
        ) : status ? (
          <>
            {/* Info Email */}
            <section className="rounded-2xl border border-slate-800 bg-night-950/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm text-slate-200">
                  <Mail className="h-4 w-4 text-gold-400" />
                  <span className="font-medium break-all">{status.email}</span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    status.emailVerified
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-amber-500/40 bg-amber-500/10 text-amber-200"
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {status.emailVerified
                    ? "Email Terverifikasi"
                    : "Belum Terverifikasi"}
                </span>
              </div>
            </section>

            {/* Kata Sandi */}
            <section className="rounded-2xl border border-slate-800 bg-night-950/70 p-4">
              <div className="mb-3 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-gold-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  {status.hasPassword
                    ? "Ubah Kata Sandi"
                    : "Atur Kata Sandi Cadangan"}
                </h3>
              </div>

              {passwordSuccess ? (
                <div
                  role="status"
                  className="mb-3 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              ) : null}

              {passwordError ? (
                <div
                  role="alert"
                  className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
                >
                  {passwordError}
                </div>
              ) : null}

              {status.hasPassword ? (
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div>
                    <label
                      htmlFor="acc-current-password"
                      className="mb-1 block text-xs font-medium text-slate-300"
                    >
                      Kata Sandi Saat Ini
                    </label>
                    <input
                      id="acc-current-password"
                      name="currentPassword"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={currentPassword}
                      onChange={(event) =>
                        setCurrentPassword(event.target.value)
                      }
                      className="w-full rounded-xl border border-slate-700/80 bg-night-900 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="acc-new-password"
                      className="mb-1 block text-xs font-medium text-slate-300"
                    >
                      Kata Sandi Baru
                    </label>
                    <input
                      id="acc-new-password"
                      name="newPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={MIN_NEW_PASSWORD_LENGTH}
                      maxLength={128}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="Min. 10 karakter (huruf & angka)"
                      className="w-full rounded-xl border border-slate-700/80 bg-night-900 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="acc-confirm-password"
                      className="mb-1 block text-xs font-medium text-slate-300"
                    >
                      Konfirmasi Kata Sandi Baru
                    </label>
                    <input
                      id="acc-confirm-password"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={MIN_NEW_PASSWORD_LENGTH}
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      className="w-full rounded-xl border border-slate-700/80 bg-night-900 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isMutating}
                    className="w-full rounded-xl bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
                  >
                    {isMutating ? "Menyimpan..." : "Ubah Kata Sandi"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSetBackupPassword} className="space-y-3">
                  <p className="text-xs leading-relaxed text-slate-400">
                    Akun ini dibuat menggunakan Google. Tambahkan kata sandi
                    cadangan agar tetap bisa masuk dengan email maupun melepas
                    tautan Google.
                  </p>
                  <div>
                    <label
                      htmlFor="acc-set-password"
                      className="mb-1 block text-xs font-medium text-slate-300"
                    >
                      Kata Sandi Baru
                    </label>
                    <input
                      id="acc-set-password"
                      name="newPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={MIN_NEW_PASSWORD_LENGTH}
                      maxLength={128}
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="Min. 10 karakter (huruf & angka)"
                      className="w-full rounded-xl border border-slate-700/80 bg-night-900 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="acc-set-confirm-password"
                      className="mb-1 block text-xs font-medium text-slate-300"
                    >
                      Konfirmasi Kata Sandi Baru
                    </label>
                    <input
                      id="acc-set-confirm-password"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={MIN_NEW_PASSWORD_LENGTH}
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      className="w-full rounded-xl border border-slate-700/80 bg-night-900 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isMutating}
                    className="w-full rounded-xl bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
                  >
                    {isMutating ? "Menyimpan..." : "Simpan Kata Sandi Cadangan"}
                  </button>
                </form>
              )}
            </section>

            {/* Penautan Google */}
            {status.googleEnabled ? (
              <section className="rounded-2xl border border-slate-800 bg-night-950/70 p-4">
                <h3 className="mb-2 text-sm font-bold text-slate-100">
                  Akun Google
                </h3>

                {googleSuccess ? (
                  <div
                    role="status"
                    className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
                  >
                    {googleSuccess}
                  </div>
                ) : null}

                {googleError ? (
                  <div
                    role="alert"
                    className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
                  >
                    {googleError}
                  </div>
                ) : null}

                {googleAccount ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                      <span className="font-semibold">
                        Tertaut dengan Google
                      </span>
                      <button
                        type="button"
                        disabled={isMutating || !status.hasPassword}
                        onClick={() => void handleUnlinkGoogle()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Link2Off className="h-3.5 w-3.5" />
                        <span>Lepas Tautan</span>
                      </button>
                    </div>
                    {!status.hasPassword ? (
                      <p className="text-[11px] text-amber-200/90">
                        Atur kata sandi cadangan terlebih dahulu untuk dapat
                        melepas tautan akun Google.
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs leading-relaxed text-slate-400">
                      Tautkan akun Google dengan email yang sama (
                      <strong className="text-slate-200">{status.email}</strong>
                      ) agar bisa masuk satu klik.
                    </p>
                    <GoogleAuthButton
                      mode="link"
                      disabled={isMutating}
                      onError={setGoogleError}
                    />
                  </div>
                )}
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </Modal>
  );
}
