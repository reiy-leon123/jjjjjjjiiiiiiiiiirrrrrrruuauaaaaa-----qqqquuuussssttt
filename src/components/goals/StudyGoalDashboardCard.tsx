"use client";

import {
  BarChart3,
  BookOpen,
  Check,
  Coins,
  Flame,
  Gift,
  Settings2,
  Swords,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type { DailyMissionKey } from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import type { StudyGoalDashboardDTO } from "@/lib/goal-service";
import { formatDateWibIndo, STUDY_GOAL_TARGET_META } from "@/lib/study-goal";
import { ProgressChartsSvg } from "./ProgressChartsSvg";

interface StudyGoalDashboardCardProps {
  dashboard: StudyGoalDashboardDTO;
  onDashboardChange: (next: StudyGoalDashboardDTO) => void;
  onCoinsUpdated: (newCoins: number) => void;
  onOpenGoalEditor: () => void;
}

export function StudyGoalDashboardCard({
  dashboard,
  onDashboardChange,
  onCoinsUpdated,
  onOpenGoalEditor,
}: StudyGoalDashboardCardProps) {
  const isSubmittingRef = useRef(false);
  const [chartModalOpen, setChartModalOpen] = useState(false);
  const [claimingKey, setClaimingKey] = useState<DailyMissionKey | null>(null);
  const [claimFeedback, setClaimFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const { goal, metrics, todayQueue, missions, charts } = dashboard;
  const targetMeta = STUDY_GOAL_TARGET_META[goal.targetJlpt];
  const maxMiniBar = Math.max(
    goal.dailyTargetCount,
    ...charts.daily7.map((d) => d.newMasteredCount),
    1,
  );
  const claimableCount = missions.filter((m) => m.canClaim).length;

  async function handleClaimMission(missionKey: DailyMissionKey) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setClaimingKey(missionKey);
    setClaimFeedback(null);

    try {
      const res = await fetch("/api/missions/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ missionKey }),
      });
      const json = (await res.json().catch(() => null)) as {
        claimed?: boolean;
        rewardCoins?: number;
        coins?: number;
        dashboard?: StudyGoalDashboardDTO;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.dashboard) {
        setClaimFeedback({
          type: "error",
          message:
            json?.error?.message ?? "Gagal mengklaim hadiah misi harian.",
        });
        return;
      }

      onDashboardChange(json.dashboard);
      if (typeof json.coins === "number") {
        onCoinsUpdated(json.coins);
      }
      audioEngine.playSfx("mission_claim");
      setClaimFeedback({
        type: "success",
        message: `Hadiah +${json.rewardCoins ?? 0} Koin berhasil diklaim!`,
      });
    } catch {
      setClaimFeedback({
        type: "error",
        message: "Koneksi terputus saat mengklaim hadiah misi.",
      });
    } finally {
      isSubmittingRef.current = false;
      setClaimingKey(null);
    }
  }

  return (
    <section
      data-tour-id="tour-goals"
      className="rounded-3xl border border-slate-800 bg-night-900/95 p-5 shadow-xl shadow-black/35 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-gold-500/35 bg-gold-500/15">
            <Target className="h-5 w-5 text-gold-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-50">
                Target &amp; Progres Belajar
              </h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${metrics.intensity.badgeClass}`}
              >
                {metrics.intensity.label} · {metrics.dailyTargetCount}/hari
              </span>
              {claimableCount > 0 ? (
                <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-gold-300">
                  {claimableCount} hadiah siap klaim
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {targetMeta.label} · Reset harian 00:00 WIB ({dashboard.todayWib})
              {goal.goalMode === "deadline" && goal.targetDeadlineDate
                ? ` · Tenggat ${formatDateWibIndo(goal.targetDeadlineDate)}`
                : " · Mode Kuota Harian"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setChartModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-night-950 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-sky-400/60 hover:text-sky-300"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Grafik Detail</span>
          </button>
          <button
            type="button"
            onClick={onOpenGoalEditor}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gold-400/40 bg-gold-500/10 px-3 py-2 text-xs font-semibold text-gold-300 transition hover:bg-gold-500/20"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>{goal.isConfigured ? "Ubah Target" : "Atur Target"}</span>
          </button>
        </div>
      </div>

      {/* 4 Metrik Utama */}
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/25 bg-night-950/80 p-3.5">
          <p className="text-[11px] font-medium text-emerald-300">
            Sudah Dikuasai
          </p>
          <p className="mt-1 text-lg font-extrabold text-slate-50">
            {metrics.masteredInScope} / {metrics.totalInScope}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${metrics.completionPercent}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {metrics.completionPercent}% selesai
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-3.5">
          <p className="text-[11px] font-medium text-slate-400">
            Sisa Harus Dipelajari
          </p>
          <p className="mt-1 text-lg font-extrabold text-slate-50">
            {metrics.remaining} huruf
          </p>
          <p className="mt-2 text-[11px] text-slate-400">
            Cakupan: {targetMeta.shortLabel}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-500/25 bg-night-950/80 p-3.5">
          <p className="text-[11px] font-medium text-sky-300">
            Estimasi Sisa Hari
          </p>
          <p className="mt-1 text-lg font-extrabold text-slate-50">
            {metrics.remaining === 0
              ? "Tuntas!"
              : `~${metrics.estimatedDays} hari`}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {metrics.remaining === 0
              ? "Seluruh target sudah dikuasai"
              : metrics.estimatedDaysAtPace !== null &&
                  metrics.estimatedFinishDateAtPaceWib
                ? `Laju 7h: ~${metrics.estimatedDaysAtPace}h · ${formatDateWibIndo(metrics.estimatedFinishDateAtPaceWib)}`
                : `Target: ${formatDateWibIndo(metrics.estimatedFinishDateWib)}`}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-night-950/80 p-3.5">
          <p className="flex items-center gap-1 text-[11px] font-medium text-amber-300">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            Daily Streak
          </p>
          <p className="mt-1 text-lg font-extrabold text-gold-300">
            {goal.currentStreak} hari
          </p>
          <p className="mt-2 text-[11px] text-slate-400">
            Rekor terpanjang: {goal.longestStreak} hari
          </p>
        </div>
      </div>

      {/* Antrean Huruf Hari Ini + Mini Grafik 7 Hari */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-night-950/75 p-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                Target Hari Ini ({dashboard.todayCompletedCount}/
                {dashboard.todayTargetCount})
              </h3>
              <p className="text-[11px] text-slate-400">
                Prioritas huruf yang sedang dipelajari lalu urutan kurikulum.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dojo?focus=today"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/20"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Pelajari di Dojo</span>
              </Link>
              <Link
                href="/practice?focus=today"
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/20"
              >
                <Swords className="h-3.5 w-3.5" />
                <span>Latih di Practice</span>
              </Link>
            </div>
          </div>

          {todayQueue.length === 0 ? (
            <p className="mt-3 text-xs text-emerald-300">
              Selamat! Seluruh huruf pada cakupan {targetMeta.shortLabel} sudah
              dikuasai.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {todayQueue.map((item) => (
                <span
                  key={item.lessonId}
                  title={`${item.symbol} (${item.reading}) — ${item.meaning}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-sm font-bold ${
                    item.completedToday
                      ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                      : item.status === "learning"
                        ? "border-amber-500/45 bg-amber-500/10 text-amber-200"
                        : "border-slate-700 bg-night-900 text-slate-200"
                  }`}
                >
                  {item.completedToday ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : null}
                  <span className="font-jp">{item.symbol}</span>
                  <span className="text-[10px] font-normal text-slate-400">
                    {item.reading.split("/")[0]?.trim()}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Mini Grafik 7 Hari */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-night-950/75 p-4 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-200">
              Aktivitas 7 Hari
            </h3>
            <span className="text-[11px] text-slate-400">
              Rata² {charts.avgDaily7d}/h
            </span>
          </div>
          <div className="mt-3 flex h-20 items-end justify-between gap-1.5">
            {charts.daily7.map((day) => {
              const pct = Math.max(
                6,
                Math.round((day.newMasteredCount / maxMiniBar) * 100),
              );
              return (
                <div
                  key={day.dateWib}
                  title={`${day.shortLabel}: ${day.newMasteredCount}/${day.targetCount} huruf`}
                  className="flex flex-1 flex-col items-center gap-1"
                >
                  <div className="flex h-14 w-full items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        day.targetMet
                          ? "bg-emerald-400"
                          : day.newMasteredCount > 0
                            ? "bg-amber-400"
                            : "bg-slate-800"
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-slate-500">
                    {day.shortLabel.split(" ")[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Panel Misi Harian */}
      <div className="mt-5 border-t border-slate-800/80 pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="h-4 w-4 text-gold-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Misi Harian &amp; Bonus Koin
            </h3>
          </div>
          {claimFeedback ? (
            <p
              role={claimFeedback.type === "error" ? "alert" : "status"}
              className={`text-xs font-semibold ${
                claimFeedback.type === "success"
                  ? "text-emerald-300"
                  : "text-rose-300"
              }`}
            >
              {claimFeedback.message}
            </p>
          ) : (
            <p className="text-[11px] text-slate-400">
              Maks 1× klaim per misi setiap hari WIB
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {missions.map((mission) => {
            const pct =
              mission.progressTarget > 0
                ? Math.min(
                    100,
                    Math.round(
                      (mission.progressCurrent / mission.progressTarget) * 100,
                    ),
                  )
                : 0;
            const isBusy = claimingKey === mission.key;

            return (
              <div
                key={mission.key}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 ${
                  mission.claimed
                    ? "border-emerald-500/35 bg-emerald-500/5"
                    : mission.canClaim
                      ? "border-gold-400/60 bg-gold-500/10"
                      : "border-slate-800 bg-night-950/75"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gold-300">
                      <Coins className="h-3 w-3" />+{mission.rewardCoins}
                    </span>
                    {mission.claimed ? (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        Diklaim
                      </span>
                    ) : mission.canClaim ? (
                      <span className="rounded-full bg-gold-500/25 px-2 py-0.5 text-[10px] font-bold text-gold-200">
                        Siap!
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-slate-100">
                    {mission.title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    {mission.progressLabel}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${
                        mission.completed ? "bg-emerald-400" : "bg-amber-400"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!mission.canClaim || isBusy}
                  onClick={() => void handleClaimMission(mission.key)}
                  className={`mt-3 w-full rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                    mission.canClaim
                      ? "bg-gradient-to-r from-amber-500 to-gold-400 text-night-950 hover:from-amber-400 hover:to-gold-300"
                      : "cursor-not-allowed border border-slate-800 bg-night-900 text-slate-500"
                  }`}
                >
                  {mission.claimed
                    ? "Sudah Diklaim"
                    : isBusy
                      ? "Mengklaim..."
                      : mission.canClaim
                        ? `Klaim +${mission.rewardCoins} Koin`
                        : "Belum Selesai"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Grafik Detail */}
      <Modal
        open={chartModalOpen}
        onClose={() => setChartModalOpen(false)}
        title="Grafik Progres Belajar"
        description={`Pantau laju penguasaan huruf harian dan proyeksi menuju target ${targetMeta.label}.`}
        maxWidthClass="max-w-2xl"
      >
        <ProgressChartsSvg
          charts={charts}
          dailyTargetCount={goal.dailyTargetCount}
          totalInScope={metrics.totalInScope}
        />
      </Modal>
    </section>
  );
}
