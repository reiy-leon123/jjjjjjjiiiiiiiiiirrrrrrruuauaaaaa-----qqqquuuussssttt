"use client";

import { Calendar, Flame, Target } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type { GoalMode, StudyGoalTargetJlpt } from "@/db/schema";
import type { StudyGoalDashboardDTO } from "@/lib/goal-service";
import {
  calculateStudyGoalMetrics,
  DAILY_QUOTA_PRESETS,
  DEADLINE_PRESET_DAYS,
  formatDateWibIndo,
  STUDY_GOAL_TARGET_META,
} from "@/lib/study-goal";

const TARGET_OPTIONS: readonly StudyGoalTargetJlpt[] = [
  "KANA",
  "N5",
  "N4",
  "N3",
  "N2",
];

interface GoalSetupWizardModalProps {
  open: boolean;
  mode: "onboarding" | "edit";
  dashboard: StudyGoalDashboardDTO;
  onSaved: (nextDashboard: StudyGoalDashboardDTO) => void;
  onSkipOrClose: () => void;
}

export function GoalSetupWizardModal({
  open,
  mode,
  dashboard,
  onSaved,
  onSkipOrClose,
}: GoalSetupWizardModalProps) {
  const isSubmittingRef = useRef(false);

  const [goalMode, setGoalMode] = useState<GoalMode>(dashboard.goal.goalMode);
  const [targetJlpt, setTargetJlpt] = useState<StudyGoalTargetJlpt>(
    dashboard.goal.targetJlpt,
  );
  const [targetDays, setTargetDays] = useState<number>(
    dashboard.goal.targetDays ?? 180,
  );
  const [dailyTargetCount, setDailyTargetCount] = useState<number>(
    dashboard.goal.dailyTargetCount ?? 5,
  );
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const preview = useMemo(() => {
    const totalInScope = dashboard.countsByTarget[targetJlpt] ?? 0;
    const masteredInScope = dashboard.masteredByTarget[targetJlpt] ?? 0;
    return calculateStudyGoalMetrics({
      goalMode,
      totalInScope,
      masteredInScope,
      targetDays: goalMode === "deadline" ? targetDays : null,
      dailyTargetCount: goalMode === "daily_quota" ? dailyTargetCount : 5,
      todayWib: dashboard.todayWib,
    });
  }, [
    dashboard.countsByTarget,
    dashboard.masteredByTarget,
    dashboard.todayWib,
    dailyTargetCount,
    goalMode,
    targetDays,
    targetJlpt,
  ]);

  async function handleSave() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSaving(true);
    setErrorMessage(null);

    try {
      const payload =
        goalMode === "deadline"
          ? {
              goalMode,
              targetJlpt,
              targetDays: Math.max(7, Math.min(730, Math.round(targetDays))),
            }
          : {
              goalMode,
              targetJlpt,
              dailyTargetCount: Math.max(
                1,
                Math.min(50, Math.round(dailyTargetCount)),
              ),
            };

      const res = await fetch("/api/goals", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => null)) as
        | StudyGoalDashboardDTO
        | { error?: { message?: string } }
        | null;

      if (!res.ok || !json || !("metrics" in json)) {
        setErrorMessage(
          (json && "error" in json ? json.error?.message : null) ??
            "Gagal menyimpan target belajar.",
        );
        return;
      }

      onSaved(json);
    } catch {
      setErrorMessage("Koneksi terputus saat menyimpan target belajar.");
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
    }
  }

  async function handleSkip() {
    if (mode === "edit") {
      onSkipOrClose();
      return;
    }
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    onSkipOrClose();

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3000);
    try {
      await fetch("/api/character", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingGoalDone: true }),
        signal: controller.signal,
      });
    } catch {
      // Tetap tutup modal wizard secara optimistis agar pengguna tidak terjebak jaringan lambat
    } finally {
      window.clearTimeout(timeoutId);
      isSubmittingRef.current = false;
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => void handleSkip()}
      title={
        mode === "onboarding" ? "Atur Target Belajarmu" : "Ubah Target Belajar"
      }
      description="Pilih target JLPT dan tempo belajarmu. Sistem otomatis menyusun Antrean Huruf Hari Ini dan Misi Koin harian."
      dismissible={!saving}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            {errorMessage}
          </div>
        ) : null}

        {/* Pilih Target Kurikulum */}
        <fieldset>
          <legend className="mb-2 text-xs font-bold text-slate-200">
            1. Pilih Target Kurikulum
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {TARGET_OPTIONS.map((opt) => {
              const active = targetJlpt === opt;
              const total = dashboard.countsByTarget[opt] ?? 0;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTargetJlpt(opt)}
                  className={`rounded-xl border px-2.5 py-2.5 text-center transition ${
                    active
                      ? "border-gold-400 bg-gold-500/15 text-gold-200"
                      : "border-slate-800 bg-night-950 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <p className="text-sm font-extrabold">
                    {STUDY_GOAL_TARGET_META[opt].shortLabel}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {total} huruf
                  </p>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Pilih Mode Target */}
        <fieldset>
          <legend className="mb-2 text-xs font-bold text-slate-200">
            2. Pilih Cara Menghitung Target
          </legend>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={goalMode === "deadline"}
              onClick={() => setGoalMode("deadline")}
              className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                goalMode === "deadline"
                  ? "border-sky-400/70 bg-sky-500/15 text-sky-100"
                  : "border-slate-800 bg-night-950 text-slate-300 hover:border-slate-600"
              }`}
            >
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
              <div>
                <p className="text-xs font-bold">Mode Tenggat Waktu</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Pilih target hari, sistem hitung kuota per hari.
                </p>
              </div>
            </button>
            <button
              type="button"
              aria-pressed={goalMode === "daily_quota"}
              onClick={() => setGoalMode("daily_quota")}
              className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                goalMode === "daily_quota"
                  ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-100"
                  : "border-slate-800 bg-night-950 text-slate-300 hover:border-slate-600"
              }`}
            >
              <Flame className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <div>
                <p className="text-xs font-bold">Mode Kuota Harian</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Pilih huruf/hari, sistem hitung estimasi selesai.
                </p>
              </div>
            </button>
          </div>
        </fieldset>

        {/* Preset & Input Kustom */}
        {goalMode === "deadline" ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {DEADLINE_PRESET_DAYS.map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setTargetDays(days)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    targetDays === days
                      ? "border-sky-400 bg-sky-500/20 text-sky-200"
                      : "border-slate-700 bg-night-950 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {days === 30
                    ? "1 Bulan"
                    : days === 90
                      ? "3 Bulan"
                      : days === 180
                        ? "6 Bulan"
                        : "12 Bulan"}
                </button>
              ))}
            </div>
            <label
              htmlFor="wizard-target-days"
              className="block text-xs font-semibold text-slate-300"
            >
              Durasi kustom (7–730 hari)
            </label>
            <input
              id="wizard-target-days"
              type="number"
              min={7}
              max={730}
              value={targetDays}
              onChange={(e) => setTargetDays(Number(e.target.value) || 30)}
              className="w-full rounded-xl border border-slate-700 bg-night-950 px-3.5 py-2 text-sm text-slate-100 focus:border-gold-400 focus:outline-none"
            />
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {DAILY_QUOTA_PRESETS.map((quota) => (
                <button
                  key={quota}
                  type="button"
                  onClick={() => setDailyTargetCount(quota)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    dailyTargetCount === quota
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                      : "border-slate-700 bg-night-950 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {quota} / hari
                </button>
              ))}
            </div>
            <label
              htmlFor="wizard-daily-quota"
              className="block text-xs font-semibold text-slate-300"
            >
              Kuota kustom (1–50 huruf/hari)
            </label>
            <input
              id="wizard-daily-quota"
              type="number"
              min={1}
              max={50}
              value={dailyTargetCount}
              onChange={(e) => setDailyTargetCount(Number(e.target.value) || 5)}
              className="w-full rounded-xl border border-slate-700 bg-night-950 px-3.5 py-2 text-sm text-slate-100 focus:border-gold-400 focus:outline-none"
            />
          </div>
        )}

        {/* Pratinjau Kalkulasi Live */}
        <div className="rounded-2xl border border-gold-400/35 bg-gradient-to-br from-gold-500/10 to-night-950 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-300">
              <Target className="h-4 w-4" />
              Pratinjau Rencana
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${preview.intensity.badgeClass}`}
            >
              {preview.intensity.label}
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-100">
            {preview.remaining === 0
              ? `Selamat! Seluruh huruf pada cakupan ${STUDY_GOAL_TARGET_META[targetJlpt].shortLabel} sudah kamu kuasai.`
              : goalMode === "deadline"
                ? `Kamu cukup hafal ${preview.dailyTargetCount} huruf/hari untuk menuntaskan ${STUDY_GOAL_TARGET_META[targetJlpt].shortLabel} dalam ${preview.daysLeft ?? targetDays} hari.`
                : `Dengan ${preview.dailyTargetCount} huruf/hari, perkiraan selesai dalam ~${preview.estimatedDays} hari (${formatDateWibIndo(preview.estimatedFinishDateWib)}).`}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Sisa huruf belum dikuasai: {preview.remaining} dari{" "}
            {preview.totalInScope} huruf.
          </p>
          {preview.intensity.advice ? (
            <p className="mt-2 text-[11px] font-medium text-amber-300">
              {preview.intensity.advice}
            </p>
          ) : null}
        </div>

        {/* Tombol Aksi */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSkip()}
            className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 disabled:opacity-50"
          >
            {mode === "onboarding" ? "Atur Nanti (Lewati)" : "Batal"}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-xl bg-gradient-to-r from-amber-500 to-gold-400 px-5 py-2 text-xs font-bold text-night-950 shadow-lg shadow-amber-600/20 transition hover:from-amber-400 hover:to-gold-300 disabled:opacity-50"
          >
            {saving
              ? "Menyimpan..."
              : mode === "onboarding"
                ? "Simpan Target & Mulai"
                : "Simpan Perubahan"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
