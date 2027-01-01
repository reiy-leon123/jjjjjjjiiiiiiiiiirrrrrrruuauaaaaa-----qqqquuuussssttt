"use client";

import {
  ArrowRight,
  BookOpen,
  Coins,
  Compass,
  Flag,
  Heart,
  HelpCircle,
  History,
  KeyRound,
  LogOut,
  Play,
  RotateCcw,
  ScrollText,
  Shield,
  ShoppingBag,
  Sparkles,
  Sword,
  Swords,
  Trophy,
  UserRoundPen,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { AccountSecurityModal } from "@/components/auth/AccountSecurityModal";
import { StudyGoalDashboardCard } from "@/components/goals/StudyGoalDashboardCard";
import { GoalSetupWizardModal } from "@/components/onboarding/GoalSetupWizardModal";
import { HubSpotlightTour } from "@/components/onboarding/HubSpotlightTour";
import { AudioToggle } from "@/components/ui/AudioToggle";
import { CharacterAvatar } from "@/components/ui/CharacterAvatar";
import { Modal } from "@/components/ui/Modal";
import { SiteFooter } from "@/components/ui/SiteFooter";
import type {
  Character,
  HeroId,
  JlptLevel,
  StageProgress,
  StudyMode,
} from "@/db/schema";
import {
  getHeroGender,
  HERO_LIST,
  HERO_PROFILES,
  JLPT_ZONE_META,
  resolveHeroId,
} from "@/lib/assets";
import { audioEngine } from "@/lib/audio";
import { signOut } from "@/lib/auth-client";
import type { DojoSummary } from "@/lib/character-service";
import type { StudyGoalDashboardDTO } from "@/lib/goal-service";
import type { EquippedCosmeticsSnapshot } from "@/lib/mp-cosmetics";
import {
  clearLocalManualLogout,
  type HubAccountBanner,
  notifyManualLogout,
} from "@/lib/session-guard";
import type { EquippedBonuses } from "@/lib/shop-service";
import { STUDY_MODE_OPTIONS } from "@/lib/study-modes";
import { expToNextLevel } from "@/lib/validators";

interface HubMpSummary {
  honorTokens: number;
  rankName: string;
  rankKanji: string;
  rankBadgeClass: string;
  weeklyBossName: string;
  weeklyBossTitle: string;
  cosmetics?: EquippedCosmeticsSnapshot;
}

interface HubClientProps {
  userEmail: string;
  accountBanner?: HubAccountBanner | null;
  character: Character;
  stageProgress: StageProgress[];
  dojoSummary: DojoSummary;
  saveSlotCount: number;
  adventureLogCount: number;
  bonuses: EquippedBonuses;
  goalDashboard: StudyGoalDashboardDTO;
  isLegacyAccount: boolean;
  mpSummary?: HubMpSummary;
}

export function HubClient({
  userEmail,
  accountBanner = null,
  character,
  stageProgress,
  dojoSummary,
  saveSlotCount,
  adventureLogCount,
  bonuses,
  goalDashboard: initialGoalDashboard,
  isLegacyAccount,
  mpSummary,
}: HubClientProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [visibleAccountBanner, setVisibleAccountBanner] =
    useState<HubAccountBanner | null>(accountBanner);
  const [currentCoins, setCurrentCoins] = useState<number>(character.coins);
  const [goalDashboard, setGoalDashboard] =
    useState<StudyGoalDashboardDTO>(initialGoalDashboard);
  const [goalWizardOpen, setGoalWizardOpen] = useState<boolean>(
    !isLegacyAccount && !character.onboardingGoalDone,
  );
  const [goalWizardMode, setGoalWizardMode] = useState<"onboarding" | "edit">(
    !character.onboardingGoalDone ? "onboarding" : "edit",
  );
  const [hubTourOpen, setHubTourOpen] = useState<boolean>(
    !isLegacyAccount &&
      character.onboardingGoalDone &&
      !character.onboardingHubTourDone,
  );
  const [guideMenuOpen, setGuideMenuOpen] = useState(false);
  const [legacyBannerDismissed, setLegacyBannerDismissed] = useState(
    !isLegacyAccount ||
      (character.onboardingGoalDone && character.onboardingHubTourDone),
  );

  useEffect(() => {
    audioEngine.stopAmbience();
    audioEngine.playBgm("hub");
  }, []);

  useEffect(() => {
    if (!accountBanner || typeof window === "undefined") return;
    if (!window.location.search) return;
    try {
      window.history.replaceState(null, "", "/hub");
    } catch {
      // Abaikan jika browser membatasi history.replaceState pada konteks privat
    }
  }, [accountBanner]);

  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const [restartTarget, setRestartTarget] = useState<JlptLevel | null>(null);
  const [isRestarting, setIsRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);
  const [studyMode, setStudyMode] = useState<StudyMode>(
    character.preferredStudyMode,
  );
  const [savingStudyMode, setSavingStudyMode] = useState(false);

  const initialHeroId = resolveHeroId(character.heroId, character.gender);
  const [currentHeroId, setCurrentHeroId] = useState<HeroId>(initialHeroId);
  const [currentName, setCurrentName] = useState<string>(character.name);
  const [editCharModalOpen, setEditCharModalOpen] = useState(false);
  const [draftHeroId, setDraftHeroId] = useState<HeroId>(initialHeroId);
  const [draftName, setDraftName] = useState<string>(character.name);
  const [isSavingChar, setIsSavingChar] = useState(false);
  const [editCharError, setEditCharError] = useState<string | null>(null);

  const profile = HERO_PROFILES[currentHeroId];
  const expTarget = expToNextLevel(character.level);
  const expPercent = Math.min(
    100,
    Math.round((character.exp / expTarget) * 100),
  );

  const lastPlayedStage =
    stageProgress.find((s) => s.jlptLevel === character.lastPlayedJlpt) ??
    stageProgress[0];
  const activeHp = lastPlayedStage?.currentHp ?? character.maxHp;
  const activeZoneMeta = JLPT_ZONE_META[character.lastPlayedJlpt];

  const dojoPercent =
    dojoSummary.totalLessons > 0
      ? Math.round((dojoSummary.masteredCount / dojoSummary.totalLessons) * 100)
      : 0;

  async function handleDismissLegacyBanner() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      await fetch("/api/character", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingGoalDone: true,
          onboardingHubTourDone: true,
        }),
      });
    } catch {
      // Tetap sembunyikan banner opsional pada klien bila jaringan terputus
    } finally {
      isSubmittingRef.current = false;
      setLegacyBannerDismissed(true);
    }
  }

  async function handleConfirmLogout() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsLoggingOut(true);
    setLogoutError(null);

    try {
      notifyManualLogout();
      await signOut();
      router.replace("/login");
      router.refresh();
    } catch {
      clearLocalManualLogout();
      setLogoutError("Gagal keluar dari sesi. Silakan coba lagi.");
      isSubmittingRef.current = false;
      setIsLoggingOut(false);
    }
  }

  async function handleStudyModeChange(nextMode: StudyMode) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSavingStudyMode(true);
    try {
      const res = await fetch("/api/character", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredStudyMode: nextMode }),
      });
      if (res.ok) {
        setStudyMode(nextMode);
      }
    } finally {
      isSubmittingRef.current = false;
      setSavingStudyMode(false);
    }
  }

  async function handleSaveCharacter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current) return;

    const trimmed = draftName.trim();
    if (trimmed.length < 2 || trimmed.length > 20) {
      setEditCharError("Nama karakter harus antara 2 hingga 20 karakter.");
      return;
    }
    if (!/^[a-zA-Z0-9 ]+$/.test(trimmed)) {
      setEditCharError(
        "Nama karakter hanya boleh berisi huruf, angka, dan spasi.",
      );
      return;
    }

    if (draftHeroId === currentHeroId && trimmed === currentName) {
      setEditCharModalOpen(false);
      return;
    }

    isSubmittingRef.current = true;
    setIsSavingChar(true);
    setEditCharError(null);

    try {
      const res = await fetch("/api/character", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          heroId: draftHeroId,
          gender: getHeroGender(draftHeroId),
          name: trimmed,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setEditCharError(
          json?.error?.message ?? "Gagal mengubah karakter. Silakan coba lagi.",
        );
        return;
      }

      setCurrentHeroId(draftHeroId);
      setCurrentName(trimmed);
      setEditCharModalOpen(false);
      audioEngine.playSfx("buff");
      router.refresh();
    } catch {
      setEditCharError("Koneksi terputus saat menyimpan perubahan karakter.");
    } finally {
      isSubmittingRef.current = false;
      setIsSavingChar(false);
    }
  }

  async function handleConfirmRestart() {
    if (isSubmittingRef.current || !restartTarget) return;
    isSubmittingRef.current = true;
    setIsRestarting(true);
    setRestartError(null);

    try {
      const res = await fetch("/api/adventure/checkpoint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jlptLevel: restartTarget,
          mode: "restart_stage",
        }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setRestartError(json.error?.message ?? "Gagal memulai ulang zona.");
        isSubmittingRef.current = false;
        setIsRestarting(false);
        return;
      }

      const target = restartTarget;
      setRestartTarget(null);
      isSubmittingRef.current = false;
      setIsRestarting(false);
      router.push(`/adventure/${target}`);
      router.refresh();
    } catch {
      setRestartError("Koneksi terputus saat memulai ulang zona.");
      isSubmittingRef.current = false;
      setIsRestarting(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Header Base Camp */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-crimson-500/40 bg-crimson-500/15">
            <ScrollText className="h-5 w-5 text-gold-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-slate-50">
                Aruji Quest
              </span>
              <span className="font-jp text-sm font-semibold text-gold-400">
                主クエスト
              </span>
            </div>
            <p className="text-xs text-slate-400">Base Camp · {userEmail}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <AudioToggle />
          <button
            type="button"
            onClick={() => setGuideMenuOpen(true)}
            aria-label="Panduan dan tur Hub"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-night-900 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-gold-400/60 hover:text-gold-300"
          >
            <HelpCircle className="h-4 w-4 text-gold-400" />
            <span>Panduan</span>
          </button>
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-night-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-gold-400/60 hover:text-gold-300"
          >
            <KeyRound className="h-4 w-4" />
            <span>Akun</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLogoutError(null);
              setLogoutModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-night-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-rose-500/50 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="mt-6 space-y-6">
        {visibleAccountBanner ? (
          <div
            role={visibleAccountBanner.tone === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
              visibleAccountBanner.tone === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/40 bg-rose-500/10 text-rose-200"
            }`}
          >
            <span>{visibleAccountBanner.message}</span>
            <button
              type="button"
              onClick={() => setVisibleAccountBanner(null)}
              aria-label="Tutup pemberitahuan akun"
              className="rounded-lg p-1 text-current opacity-80 transition hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}
        {!legacyBannerDismissed ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/40 bg-gold-500/10 px-4 py-3 text-xs text-amber-100">
            <span>
              <strong>Baru!</strong> Atur Target Belajar Harian, Misi Koin &amp;
              Kenali 4 Hero sekarang.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setGoalWizardMode("edit");
                  setGoalWizardOpen(true);
                }}
                className="rounded-lg bg-gold-500 px-3 py-1 font-bold text-night-950 transition hover:bg-gold-400"
              >
                Atur Target
              </button>
              <button
                type="button"
                onClick={() => setHubTourOpen(true)}
                className="rounded-lg border border-gold-400/50 bg-night-950/80 px-3 py-1 font-semibold text-gold-200 transition hover:bg-night-900"
              >
                Mulai Tur Singkat
              </button>
              <button
                type="button"
                onClick={() => void handleDismissLegacyBanner()}
                aria-label="Tutup banner fitur baru"
                className="rounded-lg p-1 text-amber-200/80 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}
        {/* Character Status Card + Banner Lanjutkan Terakhir */}
        <motion.section
          data-tour-id="tour-hero"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          {/* Status Karakter */}
          <div className="rounded-3xl border border-slate-800 bg-night-900/95 p-6 shadow-xl shadow-black/40 lg:col-span-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <CharacterAvatar
                heroId={currentHeroId}
                size="md"
                frameMeta={mpSummary?.cosmetics?.frameMeta}
                className="h-28 w-28 shrink-0"
              />

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-bold text-slate-50">
                        {currentName}
                      </h1>
                      {mpSummary?.cosmetics?.titleLabel ? (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            mpSummary.cosmetics.titleBadgeClass ??
                            "border-slate-600/70 bg-slate-800/80 text-slate-100"
                          }`}
                        >
                          {mpSummary.cosmetics.titleLabel}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs font-medium text-slate-400">
                      {profile.codeName} · {profile.title} (
                      {profile.genderLabel})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/40 bg-gold-500/15 px-3 py-1 text-xs font-bold text-gold-400">
                      <Sparkles className="h-3.5 w-3.5" />
                      Lv. {character.level}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftHeroId(currentHeroId);
                        setDraftName(currentName);
                        setEditCharError(null);
                        setEditCharModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-night-950 px-3 py-1 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
                    >
                      <UserRoundPen className="h-3.5 w-3.5" />
                      <span>Ubah Karakter</span>
                    </button>
                  </div>
                </div>

                {/* EXP Bar */}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">
                      EXP ke Level {character.level + 1}
                    </span>
                    <span className="font-mono text-gold-400">
                      {character.exp} / {expTarget}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-night-950">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-gold-400 transition-all"
                      style={{ width: `${expPercent}%` }}
                    />
                  </div>
                </div>

                {/* Stat Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2">
                    <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                      <Heart className="h-3.5 w-3.5" />
                      HP
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-slate-50">
                      {activeHp} / {character.maxHp}
                    </p>
                  </div>
                  <div className="rounded-xl border border-crimson-500/25 bg-crimson-500/10 px-3 py-2">
                    <div className="flex items-center gap-1.5 text-[11px] text-rose-300">
                      <Sword className="h-3.5 w-3.5" />
                      ATK
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-slate-50">
                      {character.atk}
                      {bonuses.weaponBonus > 0 ? (
                        <span className="ml-1 text-xs font-semibold text-gold-400">
                          +{bonuses.weaponBonus}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 px-3 py-2">
                    <div className="flex items-center gap-1.5 text-[11px] text-sky-300">
                      <Shield className="h-3.5 w-3.5" />
                      DEF
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-slate-50">
                      {character.def}
                      {bonuses.armorBonus > 0 ? (
                        <span className="ml-1 text-xs font-semibold text-gold-400">
                          +{bonuses.armorBonus}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2">
                    <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
                      <Coins className="h-3.5 w-3.5" />
                      Koin
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-slate-50">
                      {currentCoins}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Banner Lanjutkan Terakhir */}
          <div className="flex flex-col justify-between rounded-3xl border border-crimson-500/40 bg-gradient-to-br from-crimson-600/20 via-night-900 to-night-950 p-6 shadow-xl shadow-black/40 lg:col-span-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/35 bg-gold-500/15 px-3 py-1 text-xs font-semibold text-gold-400">
                  <Flag className="h-3.5 w-3.5" />
                  Lanjutkan Terakhir
                </span>
                <span className="rounded-full border border-slate-700 bg-night-950/90 px-2.5 py-1 text-[11px] font-semibold text-slate-200">
                  {activeZoneMeta.cefrTag}
                </span>
              </div>
              <h2 className="mt-3 text-xl font-bold text-slate-50">
                JLPT {character.lastPlayedJlpt} · {activeZoneMeta.label}
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Stage {lastPlayedStage?.currentStage ?? 1} · Checkpoint{" "}
                {lastPlayedStage?.lastCheckpoint ?? 0}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                {activeZoneMeta.subtitle}
              </p>
            </div>

            <Link
              href={`/adventure/${character.lastPlayedJlpt}`}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Lanjut di Zona {character.lastPlayedJlpt}</span>
            </Link>
          </div>
        </motion.section>

        {/* Target Belajar, Antrean Huruf Hari Ini, Grafik SVG & Misi Harian */}
        <StudyGoalDashboardCard
          dashboard={goalDashboard}
          onDashboardChange={setGoalDashboard}
          onCoinsUpdated={setCurrentCoins}
          onOpenGoalEditor={() => {
            setGoalWizardMode("edit");
            setGoalWizardOpen(true);
          }}
        />

        {/* Menu Dojo, Practice Arena, Riwayat & Toko */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {/* Menu Dojo */}
          <div
            data-tour-id="tour-dojo"
            className="flex min-w-0 flex-col justify-between rounded-3xl border border-slate-800 bg-night-900/95 p-5"
          >
            <div>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/35 bg-emerald-500/15">
                  <BookOpen className="h-5 w-5 text-emerald-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold leading-snug text-slate-50">
                    Pembelajaran (Dojo)
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    Hiragana, Katakana, Kanji &amp; trik hafal cepat
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400">
                    Huruf Dikuasai ({dojoPercent}%)
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    {dojoSummary.masteredCount} / {dojoSummary.totalLessons}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-night-950">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${dojoPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <Link
              href="/dojo"
              className="mt-5 inline-flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
            >
              <span>Masuk ke Dojo Pembelajaran</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>

          {/* Menu Practice Arena */}
          <div
            data-tour-id="tour-practice"
            className="flex min-w-0 flex-col justify-between rounded-3xl border border-sky-500/30 bg-night-900/95 p-5"
          >
            <div>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-sky-500/35 bg-sky-500/15">
                  <Swords className="h-5 w-5 text-sky-300" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold leading-snug text-slate-50">
                    Practice Arena
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    Custom deck, 4 level Anki &amp; sparring
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                Pilih huruf/Kanji spesifik dari BASIC–N1, latih dengan Drill
                FSRS 4 tombol atau Sparring Boneka Kayu tanpa risiko Game Over.
              </p>
            </div>

            <Link
              href="/practice"
              className="mt-5 inline-flex items-center justify-between gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-3 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/20"
            >
              <span>Buka Practice Arena</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
          </div>

          {/* Grup Riwayat & Toko untuk Spotlight Tour */}
          <div
            data-tour-id="tour-shop-history"
            className="grid grid-cols-1 gap-5 md:col-span-2 md:grid-cols-2"
          >
            {/* Menu Riwayat & Save/Load */}
            <div className="flex min-w-0 flex-col justify-between rounded-3xl border border-slate-800 bg-night-900/95 p-5">
              <div>
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-gold-500/35 bg-gold-500/15">
                    <History className="h-5 w-5 text-gold-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-bold leading-snug text-slate-50">
                      Riwayat &amp; Save/Load
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      Slot simpan, catatan perjalanan &amp; Grimoire soal
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div className="min-w-0 rounded-xl border border-slate-800 bg-night-950/80 px-3 py-2.5">
                    <p className="text-xs text-slate-400">Slot Simpan</p>
                    <p className="mt-0.5 text-base font-bold text-slate-100">
                      {saveSlotCount} Slot
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-slate-800 bg-night-950/80 px-3 py-2.5">
                    <p className="text-xs text-slate-400">Sesi Tercatat</p>
                    <p className="mt-0.5 text-base font-bold text-slate-100">
                      {adventureLogCount} Sesi
                    </p>
                  </div>
                </div>
              </div>

              <Link
                href="/history"
                className="mt-5 inline-flex items-center justify-between gap-2 rounded-xl border border-gold-500/35 bg-gold-500/10 px-4 py-3 text-sm font-semibold text-amber-200 transition hover:bg-gold-500/20"
              >
                <span>Buka Riwayat &amp; Slot Simpan</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </div>

            {/* Menu Toko & Equipment */}
            <div className="flex min-w-0 flex-col justify-between rounded-3xl border border-slate-800 bg-night-900/95 p-5">
              <div>
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/15">
                    <ShoppingBag className="h-5 w-5 text-gold-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-bold leading-snug text-slate-50">
                      Toko &amp; Perlengkapan
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      Senjata, zirah &amp; item pakai untuk Boss Battle
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div className="min-w-0 rounded-xl border border-slate-800 bg-night-950/80 px-3 py-2.5">
                    <p className="text-xs text-slate-400">Koin</p>
                    <p className="mt-0.5 text-base font-bold text-gold-400">
                      {currentCoins}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl border border-slate-800 bg-night-950/80 px-3 py-2.5">
                    <p className="text-xs text-slate-400">Bonus Equip</p>
                    <p className="mt-0.5 text-xs font-bold text-slate-100">
                      +{bonuses.weaponBonus} ATK / +{bonuses.armorBonus} DEF
                    </p>
                  </div>
                </div>
              </div>

              <Link
                href="/shop"
                className="mt-5 inline-flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/20"
              >
                <span>Kunjungi Toko</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          </div>
        </section>

        {/* Banner Arena Multiplayer (Fase 6) */}
        <section
          data-tour-id="tour-multiplayer"
          className="rounded-3xl border border-rose-500/35 bg-gradient-to-r from-rose-950/50 via-night-900 to-indigo-950/50 p-5 shadow-xl shadow-black/35 sm:p-6"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/15">
                <Users className="h-6 w-6 text-rose-300" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold text-slate-50">
                    Arena Multiplayer
                  </h2>
                  <span className="rounded-full border border-gold-400/40 bg-gold-500/15 px-2.5 py-0.5 text-[11px] font-bold text-gold-400">
                    Co-op Boss Raid 2–4 Pemain
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Bentuk party 2–4 pendekar untuk menaklukkan{" "}
                  <strong className="text-rose-200">
                    {mpSummary?.weeklyBossName ?? "Raid Boss Mingguan"}
                  </strong>
                  {mpSummary?.weeklyBossTitle
                    ? ` · ${mpSummary.weeklyBossTitle}`
                    : ""}
                  . Hadiah 2× Koin &amp; Honor Token untuk kemenangan pertama
                  harian!
                </p>
                {mpSummary ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-semibold ${mpSummary.rankBadgeClass}`}
                    >
                      {mpSummary.rankName} ·{" "}
                      <span className="font-jp">{mpSummary.rankKanji}</span>
                    </span>
                    <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 font-semibold text-gold-400">
                      {mpSummary.honorTokens} Honor Token
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                href="/multiplayer/leaderboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-night-950/90 px-3.5 py-3 text-xs font-bold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
              >
                <Trophy className="h-3.5 w-3.5 text-gold-400" />
                <span>Leaderboard</span>
              </Link>
              <Link
                href="/multiplayer/shop"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-3 text-xs font-bold text-gold-300 transition hover:bg-amber-500/20"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Honor Shop</span>
              </Link>
              <Link
                href="/multiplayer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-crimson-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-900/40 transition hover:from-rose-500 hover:to-crimson-400"
              >
                <span>Masuk Arena</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Menu 2: Petualangan — Selector 5 Tingkatan JLPT N5–N1 */}
        <section
          data-tour-id="tour-adventure"
          className="rounded-3xl border border-slate-800 bg-night-900/95 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-crimson-500/35 bg-crimson-500/15">
                <Compass className="h-5 w-5 text-rose-400" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-50">
                  Petualangan (Adventure N5–N1)
                </h2>
                <p className="text-xs text-slate-400">
                  Bebas berpindah tingkatan kapan saja — checkpoint tersimpan
                  terpisah per zona JLPT.
                </p>
              </div>
            </div>

            <label className="text-xs font-semibold text-slate-400">
              Mode Soal:{" "}
              <select
                aria-label="Mode pengerjaan soal petualangan"
                disabled={savingStudyMode}
                value={studyMode}
                onChange={(event) =>
                  void handleStudyModeChange(event.target.value as StudyMode)
                }
                className="ml-1 rounded-xl border border-slate-700 bg-night-950 px-3 py-1.5 text-xs font-semibold text-slate-100 focus:border-gold-400/70 focus:outline-none disabled:opacity-50"
              >
                {STUDY_MODE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {stageProgress.map((stage) => {
              const meta = JLPT_ZONE_META[stage.jlptLevel];
              const isLastPlayed = stage.jlptLevel === character.lastPlayedJlpt;
              const hpPct = Math.min(
                100,
                Math.round((stage.currentHp / character.maxHp) * 100),
              );

              return (
                <div
                  key={stage.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-gradient-to-b p-4 transition hover:-translate-y-0.5 ${meta.accentClass}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xl font-extrabold text-slate-50">
                        {stage.jlptLevel}
                      </span>
                      <span className="rounded-full bg-night-950/80 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                        {meta.rankTag}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                      <p className="text-sm font-bold text-slate-100">
                        {meta.label}
                      </p>
                      <span className="rounded-md border border-slate-700/80 bg-night-950/80 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                        {meta.cefrTag}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {meta.subtitle}
                    </p>

                    {isLastPlayed ? (
                      <span className="mt-2.5 inline-block rounded-md border border-gold-400/40 bg-gold-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-gold-400 uppercase">
                        Terakhir Dimainkan
                      </span>
                    ) : null}

                    <div className="mt-4 space-y-1.5 rounded-xl border border-slate-800/80 bg-night-950/75 p-2.5 text-xs">
                      <div className="flex items-center justify-between text-slate-300">
                        <span>Stage</span>
                        <span className="font-semibold text-slate-100">
                          Stage {stage.currentStage}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-300">
                        <span>Checkpoint</span>
                        <span className="font-semibold text-gold-400">
                          CP {stage.lastCheckpoint}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Trophy className="h-3 w-3 text-amber-400" />
                          Tertinggi
                        </span>
                        <span>CP {stage.highestCheckpoint}</span>
                      </div>
                      <div className="pt-1">
                        <div className="mb-1 flex items-center justify-between text-[11px] text-emerald-300">
                          <span>HP Zona</span>
                          <span>
                            {stage.currentHp}/{character.maxHp}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${hpPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-2">
                    <Link
                      href={`/adventure/${stage.jlptLevel}`}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-night-950/90 px-3 py-2 text-xs font-bold text-slate-100 transition hover:border-gold-400/70 hover:text-gold-400"
                    >
                      <span>
                        {stage.lastCheckpoint > 0
                          ? `Lanjut CP ${stage.lastCheckpoint}`
                          : "Mulai Zona"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    <Link
                      href={`/practice?level=${stage.jlptLevel}`}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:border-sky-400/60 hover:bg-sky-500/20"
                    >
                      <Swords className="h-3 w-3" />
                      <span>Latihan Dulu</span>
                    </Link>

                    {stage.lastCheckpoint > 0 || stage.currentStage > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRestartError(null);
                          setRestartTarget(stage.jlptLevel);
                        }}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-slate-800 bg-transparent px-3 py-1.5 text-[11px] font-medium text-slate-400 transition hover:border-rose-500/40 hover:text-rose-200"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Mulai Ulang Stage</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <SiteFooter />

      <AccountSecurityModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
      />

      <Modal
        open={guideMenuOpen}
        onClose={() => setGuideMenuOpen(false)}
        title="Panduan Aruji Quest"
        description="Ulangi tur singkat Hub atau ubah rencana target belajarmu kapan saja."
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              setGuideMenuOpen(false);
              setHubTourOpen(true);
            }}
            className="flex w-full items-center justify-between rounded-xl border border-gold-400/40 bg-gold-500/10 px-4 py-3 text-left text-sm font-bold text-gold-200 transition hover:bg-gold-500/20"
          >
            <span>Ulangi Tur Spotlight Hub (7 Langkah)</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => {
              setGuideMenuOpen(false);
              setGoalWizardMode("edit");
              setGoalWizardOpen(true);
            }}
            className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-night-950 px-4 py-3 text-left text-sm font-bold text-slate-200 transition hover:border-sky-400/60 hover:text-sky-200"
          >
            <span>Atur / Ubah Target Belajar</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </Modal>

      <GoalSetupWizardModal
        open={goalWizardOpen}
        mode={goalWizardMode}
        dashboard={goalDashboard}
        onSaved={(nextDashboard) => {
          setGoalDashboard(nextDashboard);
          setGoalWizardOpen(false);
          if (
            goalWizardMode === "onboarding" &&
            !isLegacyAccount &&
            !character.onboardingHubTourDone
          ) {
            setHubTourOpen(true);
          }
        }}
        onSkipOrClose={() => {
          setGoalWizardOpen(false);
          if (
            goalWizardMode === "onboarding" &&
            !isLegacyAccount &&
            !character.onboardingHubTourDone
          ) {
            setHubTourOpen(true);
          }
        }}
      />

      <HubSpotlightTour
        open={hubTourOpen}
        onFinish={() => setHubTourOpen(false)}
      />

      <Modal
        open={editCharModalOpen}
        onClose={() => {
          if (!isSavingChar) setEditCharModalOpen(false);
        }}
        title="Ubah Karakter (4 Hero)"
        description="Ganti bebas antara Kenji, Yuki, Ryuji, dan Hana kapan saja. Level, EXP, HP, koin, perlengkapan, Dojo, dan seluruh checkpoint tetap aman."
        dismissible={!isSavingChar}
      >
        <form onSubmit={handleSaveCharacter} className="space-y-4">
          {editCharError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
            >
              {editCharError}
            </div>
          ) : null}

          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-slate-300">
              Pilih Karakter
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {HERO_LIST.map((optionProfile) => {
                const active = draftHeroId === optionProfile.id;
                return (
                  <button
                    key={optionProfile.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setDraftHeroId(optionProfile.id);
                      audioEngine.playCharacterVoice(
                        optionProfile.id,
                        "greeting",
                      );
                    }}
                    className={`flex flex-col rounded-2xl border p-3 text-left transition ${
                      active
                        ? "border-gold-400 bg-night-850 ring-2 ring-gold-400/30"
                        : "border-slate-800 bg-night-950/70 hover:border-slate-700"
                    }`}
                  >
                    <CharacterAvatar
                      heroId={optionProfile.id}
                      size="lg"
                      className="h-32"
                    />
                    <div className="mt-2.5 flex items-center justify-between gap-1">
                      <div>
                        <p className="text-sm font-bold text-slate-50">
                          {optionProfile.codeName}
                        </p>
                        <p className="text-[11px] text-gold-400">
                          {optionProfile.title}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          active
                            ? "bg-gold-500 text-night-950"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {active ? "Dipilih" : "Pilih"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="edit-character-name"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Nama Karakter
            </label>
            <input
              id="edit-character-name"
              name="name"
              type="text"
              required
              minLength={2}
              maxLength={20}
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-night-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              2–20 karakter, huruf, angka, dan spasi saja.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              disabled={isSavingChar}
              onClick={() => setEditCharModalOpen(false)}
              className="rounded-xl border border-slate-700 bg-night-850 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSavingChar}
              className="rounded-xl bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
            >
              {isSavingChar ? "Menyimpan..." : "Simpan Perubahan"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={logoutModalOpen}
        onClose={() => {
          if (!isLoggingOut) setLogoutModalOpen(false);
        }}
        title="Keluar dari Base Camp?"
        description="Progres karakter dan seluruh checkpoint tersimpan aman di akun Anda."
        dismissible={!isLoggingOut}
      >
        {logoutError ? (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {logoutError}
          </div>
        ) : null}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={() => setLogoutModalOpen(false)}
            className="rounded-xl border border-slate-700 bg-night-850 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={handleConfirmLogout}
            className="rounded-xl bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {isLoggingOut ? "Keluar..." : "Ya, Keluar"}
          </button>
        </div>
      </Modal>

      <Modal
        open={restartTarget !== null}
        onClose={() => {
          if (!isRestarting) setRestartTarget(null);
        }}
        title={`Mulai Ulang Zona ${restartTarget ?? ""}?`}
        description="Stage dan Checkpoint di zona ini akan kembali ke Stage 1 CP 0 dengan HP penuh. Level, EXP, dan Checkpoint tertinggi tetap aman."
        dismissible={!isRestarting}
      >
        {restartError ? (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {restartError}
          </div>
        ) : null}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={isRestarting}
            onClick={() => setRestartTarget(null)}
            className="rounded-xl border border-slate-700 bg-night-850 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isRestarting}
            onClick={() => void handleConfirmRestart()}
            className="rounded-xl bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {isRestarting ? "Mereset..." : "Ya, Mulai Ulang"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
