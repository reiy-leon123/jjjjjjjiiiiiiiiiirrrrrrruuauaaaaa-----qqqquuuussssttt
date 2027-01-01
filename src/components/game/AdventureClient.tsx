"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { MissionToastBanner } from "@/components/goals/MissionToastBanner";
import { CombatQuickTipModal } from "@/components/onboarding/CombatQuickTipModal";
import type {
  Character,
  JlptLevel,
  StageProgress,
  StudyMode,
} from "@/db/schema";
import type { ActiveSkillBuff } from "@/lib/adventure-encounter";
import { getHeroProfile } from "@/lib/assets";
import { audioEngine } from "@/lib/audio";
import type { MonsterSpec } from "@/lib/combat";
import { getBasicKanaAudioPaths } from "@/lib/dojo-audio";
import type { NewlyCompletedMissionDTO } from "@/lib/goal-service";
import type { EquippedBonuses, OwnedConsumableDTO } from "@/lib/shop-service";
import type { AdventureAssetManifest } from "@/lib/sprite-manifest";
import type { StageBriefingData } from "@/lib/stage-curriculum";
import { type ActiveQuestion, useGameStore } from "@/stores/useGameStore";
import { AdventureHUD } from "./AdventureHUD";
import { CheckpointModal } from "./CheckpointModal";
import { GameOverModal } from "./GameOverModal";
import {
  type QuizAnswerFeedback,
  QuizModal,
  type SrsFeedbackPayload,
} from "./QuizModal";
import { SaveLoadModal } from "./SaveLoadModal";
import { ShortcutGateModal } from "./ShortcutGateModal";
import {
  SkillCastPanel,
  type SkillResolveResponsePayload,
} from "./SkillCastPanel";
import { StageBriefingModal } from "./StageBriefingModal";
import { StageClearModal } from "./StageClearModal";

const PixiStage = dynamic(
  () => import("@/game/PixiStage").then((mod) => mod.PixiStage),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[190px] w-full flex-col items-center justify-center rounded-2xl border border-slate-800 bg-night-950 sm:h-[220px]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold-400 border-t-transparent" />
        <p className="mt-3 text-xs font-medium text-slate-400">
          Menyiapkan panggung petualangan PixiJS v8...
        </p>
      </div>
    ),
  },
);

interface AdventureClientProps {
  character: Character;
  initialStage: StageProgress;
  jlptLevel: JlptLevel;
  manifest: AdventureAssetManifest;
  initialBonuses: EquippedBonuses;
  initialConsumables: OwnedConsumableDTO[];
  initialBriefing: StageBriefingData;
  slashAuraColor?: string | null;
  initialSpiritGauge?: number;
  initialSkillBuff?: ActiveSkillBuff | null;
  showCombatQuickTip?: boolean;
}

export function AdventureClient({
  character,
  initialStage,
  jlptLevel,
  manifest,
  initialBonuses,
  initialConsumables,
  initialBriefing,
  slashAuraColor = null,
  initialSpiritGauge = 0,
  initialSkillBuff = null,
  showCombatQuickTip = false,
}: AdventureClientProps) {
  const isSubmittingRef = useRef(false);
  const mountedRef = useRef(true);
  const autoCheckpointFiredRef = useRef(false);
  const sessionVoicePlayedRef = useRef<string | null>(null);
  const lastEncounterSoundKeyRef = useRef<string | null>(null);
  const audioTimersRef = useRef<number[]>([]);
  const quizWrapperRef = useRef<HTMLDivElement>(null);

  const phase = useGameStore((s) => s.phase);
  const isPaused = useGameStore((s) => s.isPaused);
  const pausedByTabHidden = useGameStore((s) => s.pausedByTabHidden);
  const studyMode = useGameStore((s) => s.studyMode);
  const currentStage = useGameStore((s) => s.currentStage);
  const currentCheckpoint = useGameStore((s) => s.currentCheckpoint);
  const startedFromCheckpoint = useGameStore((s) => s.startedFromCheckpoint);
  const encounterIndex = useGameStore((s) => s.encounterIndex);
  const playerStats = useGameStore((s) => s.playerStats);
  const currentMonster = useGameStore((s) => s.currentMonster);
  const activeQuestion = useGameStore((s) => s.activeQuestion);
  const sessionStats = useGameStore((s) => s.sessionStats);
  const consumables = useGameStore((s) => s.consumables);
  const bonusTimeSec = useGameStore((s) => s.bonusTimeSec);
  const activeFuriganaHint = useGameStore((s) => s.activeFuriganaHint);
  const usedTimeScrollThisTurn = useGameStore((s) => s.usedTimeScrollThisTurn);
  const usedFuriganaThisTurn = useGameStore((s) => s.usedFuriganaThisTurn);
  const spiritGauge = useGameStore((s) => s.spiritGauge);
  const lastStageClearInfo = useGameStore((s) => s.lastStageClearInfo);
  const heroMeta = getHeroProfile(character.heroId, character.gender);

  const initSession = useGameStore((s) => s.initSession);
  const setPhase = useGameStore((s) => s.setPhase);
  const setPaused = useGameStore((s) => s.setPaused);
  const pauseFromTabHidden = useGameStore((s) => s.pauseFromTabHidden);
  const setStudyMode = useGameStore((s) => s.setStudyMode);
  const setActiveQuestion = useGameStore((s) => s.setActiveQuestion);
  const setBossRageActive = useGameStore((s) => s.setBossRageActive);
  const recordBossRageTriggered = useGameStore(
    (s) => s.recordBossRageTriggered,
  );
  const incrementBossTurnsSinceRage = useGameStore(
    (s) => s.incrementBossTurnsSinceRage,
  );
  const triggerVisualCue = useGameStore((s) => s.triggerVisualCue);
  const recordQuestionSeen = useGameStore((s) => s.recordQuestionSeen);
  const applyAnswerOutcome = useGameStore((s) => s.applyAnswerOutcome);
  const applyConsumableHeal = useGameStore((s) => s.applyConsumableHeal);
  const applyTimeScroll = useGameStore((s) => s.applyTimeScroll);
  const applyFuriganaHint = useGameStore((s) => s.applyFuriganaHint);
  const advanceDistanceByShortcut = useGameStore(
    (s) => s.advanceDistanceByShortcut,
  );
  const applyCheckpointReached = useGameStore((s) => s.applyCheckpointReached);
  const applyStageClear = useGameStore((s) => s.applyStageClear);
  const applyRespawn = useGameStore((s) => s.applyRespawn);
  const resetForNextSegment = useGameStore((s) => s.resetForNextSegment);
  const clearMonster = useGameStore((s) => s.clearMonster);
  const syncServerMonsterHp = useGameStore((s) => s.syncServerMonsterHp);
  const setSpiritState = useGameStore((s) => s.setSpiritState);
  const spawnAmbushEncounter = useGameStore((s) => s.spawnAmbushEncounter);
  const applyStageSelected = useGameStore((s) => s.applyStageSelected);

  const [fetchingQuestion, setFetchingQuestion] = useState(false);
  const [preloadingAudio, setPreloadingAudio] = useState(false);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [usingItem, setUsingItem] = useState(false);
  const [updatingStudyMode, setUpdatingStudyMode] = useState(false);
  const [overridingSrs, setOverridingSrs] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<QuizAnswerFeedback | null>(
    null,
  );
  const [quizError, setQuizError] = useState<string | null>(null);
  const [shortcutMode, setShortcutMode] = useState(false);
  const [pendingAmbushMonster, setPendingAmbushMonster] =
    useState<MonsterSpec | null>(null);

  const [briefing, setBriefing] = useState<StageBriefingData>(initialBriefing);
  const [briefingOpen, setBriefingOpen] = useState(true);
  const [combatTipOpen, setCombatTipOpen] = useState(showCombatQuickTip);
  const [missionToast, setMissionToast] = useState<NewlyCompletedMissionDTO[]>(
    [],
  );
  const [loadingStage, setLoadingStage] = useState(false);
  const [stageSelectError, setStageSelectError] = useState<string | null>(null);

  const [savingCheckpoint, setSavingCheckpoint] = useState(false);
  const [checkpointHealed, setCheckpointHealed] = useState(0);
  const [checkpointError, setCheckpointError] = useState<string | null>(null);
  const [respawning, setRespawning] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [skillCastOpen, setSkillCastOpen] = useState(false);
  const [pendingSkillOutcome, setPendingSkillOutcome] =
    useState<SkillResolveResponsePayload | null>(null);

  useEffect(() => {
    autoCheckpointFiredRef.current = false;
    setQuizFeedback(null);
    setQuizError(null);
    setShortcutMode(false);
    setPendingAmbushMonster(null);
    setBriefing(initialBriefing);
    setBriefingOpen(true);
    setStageSelectError(null);
    initSession({
      jlptLevel,
      heroId: character.heroId,
      gender: character.gender,
      characterName: character.name,
      studyMode: character.preferredStudyMode,
      currentStage: initialStage.currentStage,
      currentCheckpoint: initialStage.lastCheckpoint,
      highestCheckpoint: initialStage.highestCheckpoint,
      playerStats: {
        hp: initialStage.currentHp,
        maxHp: character.maxHp,
        atk: character.atk,
        def: character.def,
        level: character.level,
        exp: character.exp,
        coins: character.coins,
        weaponBonus: initialBonuses.weaponBonus,
        armorBonus: initialBonuses.armorBonus,
      },
      consumables: initialConsumables,
      initialSpiritGauge,
      initialSkillBuff,
    });
    setPaused(true);
  }, [
    jlptLevel,
    character.heroId,
    character.gender,
    character.name,
    character.preferredStudyMode,
    character.maxHp,
    character.atk,
    character.def,
    character.level,
    character.exp,
    character.coins,
    initialStage.currentStage,
    initialStage.lastCheckpoint,
    initialStage.highestCheckpoint,
    initialStage.currentHp,
    initialBonuses.weaponBonus,
    initialBonuses.armorBonus,
    initialConsumables,
    initialBriefing,
    initialSpiritGauge,
    initialSkillBuff,
    initSession,
    setPaused,
  ]);

  const scheduleAudio = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      audioTimersRef.current = audioTimersRef.current.filter((t) => t !== id);
      fn();
    }, delayMs);
    audioTimersRef.current.push(id);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const timerId of audioTimersRef.current) {
        window.clearTimeout(timerId);
      }
      audioTimersRef.current = [];
      audioEngine.stopAmbience();
      audioEngine.setBgmRate(1.0);
      audioEngine.stopSfx("time_warning");
    };
  }, []);

  // Auto-Pause otomatis saat pemain keluar tab atau meminimalkan aplikasi di HP
  useEffect(() => {
    const handleTabHidden = () => {
      if (document.hidden) {
        pauseFromTabHidden();
      }
    };
    const handlePageHide = () => {
      pauseFromTabHidden();
    };
    document.addEventListener("visibilitychange", handleTabHidden);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleTabHidden);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [pauseFromTabHidden]);

  // Preload ringan audio Kana hanya saat mode Listening aktif di zona N5 agar hemat RAM & jaringan
  useEffect(() => {
    if (jlptLevel !== "N5" || studyMode !== "listening") return;
    const timer = window.setTimeout(() => {
      audioEngine.preloadJapaneseAudioBatch(getBasicKanaAudioPaths());
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [jlptLevel, studyMode]);

  // Sinkronkan ambience zona & suara awal karakter per sesi stage
  useEffect(() => {
    audioEngine.playAmbience(jlptLevel);
    const sessionKey = `${jlptLevel}-${initialStage.currentStage}-${initialStage.lastCheckpoint}`;
    if (sessionVoicePlayedRef.current !== sessionKey) {
      sessionVoicePlayedRef.current = sessionKey;
      audioEngine.playCharacterVoice(heroMeta.id, "start");
    }
  }, [
    jlptLevel,
    heroMeta.id,
    initialStage.currentStage,
    initialStage.lastCheckpoint,
  ]);

  // Sinkronkan BGM terhadap state petualangan aktif
  useEffect(() => {
    if (phase === "GAME_OVER" || phase === "STAGE_CLEAR") {
      audioEngine.stopBgm();
    } else if (
      (currentMonster?.tier === "mega_boss" ||
        currentMonster?.tier === "mini_boss") &&
      (phase === "ENCOUNTER" || phase === "COMBAT_TURN")
    ) {
      audioEngine.playBgm("boss");
    } else if (phase === "ENCOUNTER" || phase === "COMBAT_TURN") {
      audioEngine.playBgm("combat");
    } else if (phase === "EXPLORING") {
      audioEngine.playBgm("explore");
    }
  }, [phase, currentMonster?.tier]);

  // Putar SFX/voice saat monster atau Boss muncul
  useEffect(() => {
    if (phase !== "ENCOUNTER" || !currentMonster) return;
    const key = `${encounterIndex}-${currentMonster.id}-${currentMonster.tier}`;
    if (lastEncounterSoundKeyRef.current === key) return;
    lastEncounterSoundKeyRef.current = key;

    if (
      currentMonster.tier === "mega_boss" ||
      currentMonster.tier === "mini_boss"
    ) {
      audioEngine.playSfx("boss_intro");
      audioEngine.playCharacterVoice(heroMeta.id, "boss");
    } else {
      audioEngine.playSfx("encounter");
    }
  }, [phase, currentMonster, encounterIndex, heroMeta.id]);

  const fetchNextQuestion = useCallback(
    async (difficulty: "normal" | "shortcut" | "boss") => {
      setFetchingQuestion(true);
      setQuizError(null);
      setQuizFeedback(null);

      try {
        const state = useGameStore.getState();
        const exclude = state.sessionStats.recentCardKeys.join(",");
        const excludeLessons = state.sessionStats.recentLessonIds.join(",");
        const params = new URLSearchParams({
          jlptLevel,
          difficulty,
          studyMode: state.studyMode,
        });
        if (exclude) params.set("exclude", exclude);
        if (excludeLessons) params.set("excludeLessons", excludeLessons);
        if (difficulty === "normal") {
          params.set("encounterIndex", String(state.encounterIndex));
          if (state.currentMonster?.isAmbush) {
            params.set("isAmbush", "1");
          }
        }

        const res = await fetch(`/api/adventure/question?${params.toString()}`);
        const json = (await res.json()) as {
          question?: Omit<ActiveQuestion, "challengeToken">;
          challengeToken?: string;
          encounterState?: {
            monsterHp?: number;
            monsterMaxHp?: number;
            spiritGauge?: number;
            activeSkillBuff?: ActiveSkillBuff | null;
          };
          error?: { message?: string };
        };

        if (res.status === 409 && difficulty === "shortcut") {
          setShortcutMode(false);
          setActiveQuestion(null);
          setPhase("EXPLORING");
          return;
        }

        if (!res.ok || !json.question || !json.challengeToken) {
          setQuizError(json.error?.message ?? "Gagal memuat soal dari server.");
          return;
        }

        if (json.encounterState) {
          if (typeof json.encounterState.monsterHp === "number") {
            syncServerMonsterHp(json.encounterState.monsterHp);
          }
          if (typeof json.encounterState.spiritGauge === "number") {
            setSpiritState(
              json.encounterState.spiritGauge,
              json.encounterState.activeSkillBuff ?? null,
            );
          }
        }

        const q: ActiveQuestion = {
          ...json.question,
          challengeToken: json.challengeToken,
        };
        if (q.direction === "listening" && q.audioUrl) {
          setPreloadingAudio(true);
          await audioEngine.preloadJapaneseAudio(q.audioUrl, 2500);
          if (!mountedRef.current) return;
          setPreloadingAudio(false);
        }
        if (q.isBossRage || q.difficulty === "boss_rage") {
          recordBossRageTriggered();
          audioEngine.playSfx("boss_intro");
          audioEngine.setBgmRate(1.12);
          triggerVisualCue({
            kind: "boss_rage_start",
            label: "暴走モード! BOSS RAGE!",
          });
        } else {
          setBossRageActive(false);
          audioEngine.setBgmRate(1.0);
        }
        recordQuestionSeen(q.id, q.cardKey, q.lessonId);
        setActiveQuestion(q);
        setPhase("COMBAT_TURN");
      } catch {
        setQuizError("Koneksi terputus saat mengambil soal.");
      } finally {
        if (mountedRef.current) {
          setFetchingQuestion(false);
          setPreloadingAudio(false);
        }
      }
    },
    [
      jlptLevel,
      recordQuestionSeen,
      setActiveQuestion,
      setPhase,
      recordBossRageTriggered,
      setBossRageActive,
      syncServerMonsterHp,
      setSpiritState,
      triggerVisualCue,
    ],
  );

  // Saat memasuki ENCOUNTER, tunggu animasi monster masuk sejenak lalu ambil soal
  useEffect(() => {
    if (phase !== "ENCOUNTER" || activeQuestion) return;
    setShortcutMode(false);
    const diff = useGameStore.getState().currentMonster?.isBoss
      ? "boss"
      : "normal";
    const timer = window.setTimeout(() => {
      void fetchNextQuestion(diff);
    }, 620);
    return () => window.clearTimeout(timer);
  }, [phase, activeQuestion, fetchNextQuestion]);

  // Saat mencapai Checkpoint (100%), jalankan Auto-Save ke server
  useEffect(() => {
    if (phase !== "CHECKPOINT_REACHED") {
      autoCheckpointFiredRef.current = false;
      return;
    }
    if (autoCheckpointFiredRef.current) return;
    autoCheckpointFiredRef.current = true;
    void handleReachCheckpoint();

    async function handleReachCheckpoint() {
      if (isSubmittingRef.current) return;
      isSubmittingRef.current = true;
      setSavingCheckpoint(true);
      setCheckpointError(null);

      try {
        const stats = useGameStore.getState().sessionStats;
        const res = await fetch("/api/adventure/checkpoint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jlptLevel,
            mode: "reach",
            startedFromCheckpoint,
            monstersDefeated: stats.monstersDefeated,
            questionsCorrect: stats.questionsCorrect,
            questionsWrong: stats.questionsWrong,
          }),
        });
        const json = (await res.json()) as {
          stageProgress?: StageProgress;
          healedAmount?: number;
          error?: { message?: string };
        };
        if (!res.ok || !json.stageProgress) {
          setCheckpointError(
            json.error?.message ?? "Auto-save checkpoint gagal.",
          );
          return;
        }
        setCheckpointHealed(json.healedAmount ?? 0);
        applyCheckpointReached({
          currentStage: json.stageProgress.currentStage,
          lastCheckpoint: json.stageProgress.lastCheckpoint,
          highestCheckpoint: json.stageProgress.highestCheckpoint,
          currentHp: json.stageProgress.currentHp,
        });
      } catch {
        setCheckpointError("Koneksi terputus saat menyimpan checkpoint.");
      } finally {
        isSubmittingRef.current = false;
        setSavingCheckpoint(false);
      }
    }
  }, [phase, jlptLevel, startedFromCheckpoint, applyCheckpointReached]);

  async function handleChangeStudyMode(nextMode: StudyMode) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setUpdatingStudyMode(true);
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
      setUpdatingStudyMode(false);
    }
  }

  async function handleSrsOverride(cardKey: string, rating: 1 | 2) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setOverridingSrs(true);
    try {
      const res = await fetch("/api/adventure/srs-override", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardKey, rating }),
      });
      const json = (await res.json()) as {
        srsFeedback?: SrsFeedbackPayload;
      };
      if (res.ok && json.srsFeedback) {
        setQuizFeedback((prev) =>
          prev ? { ...prev, srsFeedback: json.srsFeedback } : prev,
        );
      }
    } finally {
      isSubmittingRef.current = false;
      setOverridingSrs(false);
    }
  }

  async function handleSubmitAnswer(payload: {
    selectedIndex: number | null;
    selectedTokens?: string[];
    isTimeout: boolean;
    elapsedMs: number;
  }) {
    if (isSubmittingRef.current || !activeQuestion) return;
    isSubmittingRef.current = true;
    setSubmittingAnswer(true);
    setQuizError(null);
    audioEngine.stopSfx("time_warning");

    try {
      const res = await fetch("/api/adventure/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: activeQuestion.id,
          jlptLevel,
          difficulty: activeQuestion.difficulty,
          selectedIndex: payload.selectedIndex,
          selectedTokens: payload.selectedTokens,
          isTimeout: payload.isTimeout,
          elapsedMs: payload.elapsedMs,
          encounterIndex,
          isAmbush: Boolean(currentMonster?.isAmbush),
          usedAssistItem: usedTimeScrollThisTurn || usedFuriganaThisTurn,
          challengeToken: activeQuestion.challengeToken,
        }),
      });
      const json = (await res.json()) as {
        isCorrect: boolean;
        isTimeout: boolean;
        correctIndex: number;
        correctAnswerText?: string;
        expectedTokens?: string[];
        explanation: string;
        damageDealt: number;
        damageTaken: number;
        isCritical: boolean;
        expGained: number;
        coinsGained: number;
        monsterDefeated: boolean;
        isBossDefeated: boolean;
        isBossRage?: boolean;
        rageBroken?: boolean;
        shortcutAmbush?: boolean;
        ambushMonster?: MonsterSpec;
        playerHealedAmount?: number;
        bossHealedAmount?: number;
        monsterHpAfter: number;
        leveledUp: boolean;
        levelsGained: number;
        isGameOver: boolean;
        spiritGauge?: number;
        spiritGain?: number;
        guardBreakApplied?: boolean;
        activeSkillBuff?: ActiveSkillBuff | null;
        srsFeedback?: SrsFeedbackPayload;
        updatedCharacter: {
          level: number;
          exp: number;
          maxHp: number;
          atk: number;
          def: number;
          coins: number;
        };
        updatedStageHp: number;
        newlyCompletedMissions?: NewlyCompletedMissionDTO[];
        error?: { message?: string };
      };

      if (!res.ok) {
        setQuizError(json.error?.message ?? "Gagal memverifikasi jawaban.");
        return;
      }

      if (json.isBossRage) {
        setBossRageActive(false);
        audioEngine.setBgmRate(1.0);
      } else if (currentMonster?.isBoss) {
        incrementBossTurnsSinceRage();
      }

      if (json.isCorrect) {
        if (shortcutMode) {
          audioEngine.playSfx("correct");
          audioEngine.playSfx("jump");
          audioEngine.playCharacterVoice(heroMeta.id, "attack");
          triggerVisualCue({ kind: "player_jump", label: "LOMPAT +35%!" });
        } else if (json.rageBroken) {
          audioEngine.playSfx("crit");
          audioEngine.playSfx("heal");
          audioEngine.playCharacterVoice(heroMeta.id, "crit");
          triggerVisualCue({
            kind: "rage_break",
            value: json.damageDealt,
            label: `RAGE BREAK -${json.damageDealt}!`,
          });
          if ((json.playerHealedAmount ?? 0) > 0) {
            scheduleAudio(() => {
              triggerVisualCue({
                kind: "heal",
                value: json.playerHealedAmount ?? 0,
              });
            }, 220);
          }
        } else {
          audioEngine.playSfx(json.isCritical ? "crit" : "attack");
          audioEngine.playCharacterVoice(
            heroMeta.id,
            json.isCritical ? "crit" : "attack",
          );
          triggerVisualCue({
            kind: json.isCritical ? "player_crit" : "player_attack",
            value: json.damageDealt,
          });
        }

        if (!shortcutMode && json.isBossDefeated) {
          scheduleAudio(() => {
            audioEngine.playSfx("stage_clear");
            audioEngine.playCharacterVoice(heroMeta.id, "victory");
            if ((json.coinsGained ?? 0) > 0) {
              audioEngine.playSfx("coin");
            }
            triggerVisualCue({ kind: "boss_defeat", label: "BOSS KALAH!" });
          }, 320);
        } else if (!shortcutMode && json.monsterDefeated) {
          scheduleAudio(() => {
            audioEngine.playSfx("victory");
            audioEngine.playSfx("sheath");
            audioEngine.playCharacterVoice(heroMeta.id, "victory");
            if ((json.coinsGained ?? 0) > 0) {
              audioEngine.playSfx("coin");
            }
            triggerVisualCue({ kind: "monster_defeat", label: "KALAH!" });
          }, 280);
        }

        if (json.leveledUp) {
          scheduleAudio(() => {
            audioEngine.playSfx("levelup");
            audioEngine.playAnnouncer("levelup");
            triggerVisualCue({ kind: "level_up", label: "LEVEL UP!" });
          }, 520);
        }
      } else if (json.shortcutAmbush && json.ambushMonster) {
        audioEngine.playSfx("wrong");
        audioEngine.playSfx("boss_intro");
        setPendingAmbushMonster(json.ambushMonster);
      } else {
        audioEngine.playSfx("wrong");
        audioEngine.playSfx(currentMonster?.isBoss ? "boss_atk" : "hurt");
        if (json.isGameOver) {
          audioEngine.playSfx("defeat");
          audioEngine.playCharacterVoice(heroMeta.id, "defeat");
        } else if (json.damageTaken <= 4) {
          audioEngine.playSfx("block");
          audioEngine.playCharacterVoice(heroMeta.id, "block");
        } else {
          audioEngine.playCharacterVoice(heroMeta.id, "hurt");
        }
        triggerVisualCue({
          kind: json.isBossRage ? "boss_siphon" : "player_hurt",
          value: json.damageTaken,
          label: json.isBossRage
            ? `BOSS SIPHON +${json.bossHealedAmount ?? 0} HP`
            : undefined,
        });
      }

      applyAnswerOutcome({
        isCorrect: json.isCorrect,
        monsterHpAfter: json.monsterHpAfter,
        monsterDefeated: json.monsterDefeated,
        isGameOver: json.isGameOver,
        updatedCharacter: json.updatedCharacter,
        updatedStageHp: json.updatedStageHp,
        wrongItem: json.isCorrect
          ? undefined
          : {
              questionId: activeQuestion.id,
              prompt: activeQuestion.prompt,
              subPrompt: activeQuestion.subPrompt,
              correctAnswerText:
                json.correctAnswerText ??
                activeQuestion.options[json.correctIndex] ??
                "-",
              explanation: json.explanation,
            },
      });
      if (
        json.newlyCompletedMissions &&
        json.newlyCompletedMissions.length > 0
      ) {
        audioEngine.playSfx("mission_complete");
        setMissionToast(json.newlyCompletedMissions);
      }

      if (typeof json.spiritGauge === "number") {
        setSpiritState(json.spiritGauge, json.activeSkillBuff ?? null);
      }

      setQuizFeedback({
        isCorrect: json.isCorrect,
        isTimeout: json.isTimeout,
        correctIndex: json.correctIndex,
        correctAnswerText: json.correctAnswerText,
        expectedTokens: json.expectedTokens,
        explanation: json.explanation,
        damageDealt: json.damageDealt,
        damageTaken: json.damageTaken,
        isCritical: json.isCritical,
        expGained: json.expGained,
        coinsGained: json.coinsGained ?? 0,
        leveledUp: json.leveledUp,
        levelsGained: json.levelsGained,
        monsterDefeated: json.monsterDefeated,
        isBossDefeated: Boolean(json.isBossDefeated),
        isBossRage: json.isBossRage,
        rageBroken: json.rageBroken,
        shortcutAmbush: Boolean(json.shortcutAmbush),
        ambushMonsterName: json.ambushMonster?.name,
        playerHealedAmount: json.playerHealedAmount,
        bossHealedAmount: json.bossHealedAmount,
        isGameOver: json.isGameOver,
        srsFeedback: json.srsFeedback,
      });
    } catch {
      setQuizError("Koneksi terputus saat memverifikasi jawaban.");
    } finally {
      isSubmittingRef.current = false;
      setSubmittingAnswer(false);
    }
  }

  async function handleUseConsumable(itemId: string) {
    if (isSubmittingRef.current || !activeQuestion) return;
    isSubmittingRef.current = true;
    setUsingItem(true);
    setQuizError(null);

    try {
      const res = await fetch("/api/adventure/use-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          jlptLevel,
          questionId: activeQuestion.id,
          challengeToken: activeQuestion.challengeToken,
        }),
      });
      const json = (await res.json()) as {
        effect?: "heal_hp" | "add_time" | "reveal_furigana";
        itemId?: string;
        healedAmount?: number;
        updatedStageHp?: number;
        addedSeconds?: number;
        updatedChallengeToken?: string;
        furiganaHint?: string;
        remainingQuantity?: number;
        error?: { message?: string };
      };
      if (!res.ok || !json.effect || !json.itemId) {
        setQuizError(json.error?.message ?? "Gagal menggunakan item.");
        return;
      }

      const remaining = json.remainingQuantity ?? 0;
      if (json.effect === "heal_hp" && json.updatedStageHp !== undefined) {
        audioEngine.playSfx("heal");
        applyConsumableHeal(json.itemId, json.updatedStageHp, remaining);
        triggerVisualCue({ kind: "heal", value: json.healedAmount ?? 40 });
      } else if (
        json.effect === "add_time" &&
        json.updatedChallengeToken &&
        json.addedSeconds
      ) {
        audioEngine.playSfx("warp");
        audioEngine.stopSfx("time_warning");
        applyTimeScroll(
          json.itemId,
          json.addedSeconds,
          json.updatedChallengeToken,
          remaining,
        );
      } else if (json.effect === "reveal_furigana" && json.furiganaHint) {
        audioEngine.playSfx("buff");
        applyFuriganaHint(json.itemId, json.furiganaHint, remaining);
      }
    } catch {
      setQuizError("Koneksi terputus saat menggunakan item.");
    } finally {
      isSubmittingRef.current = false;
      setUsingItem(false);
    }
  }

  async function handleStageClear() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    const bossName = currentMonster?.name ?? "Penjaga Stage";
    const enderTier =
      currentMonster?.tier && currentMonster.tier !== "normal"
        ? currentMonster.tier
        : "mega_boss";
    const coinsGained = quizFeedback?.coinsGained ?? 100;

    try {
      const stats = useGameStore.getState().sessionStats;
      const res = await fetch("/api/adventure/checkpoint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jlptLevel,
          mode: "stage_clear",
          startedFromCheckpoint,
          monstersDefeated: stats.monstersDefeated,
          questionsCorrect: stats.questionsCorrect,
          questionsWrong: stats.questionsWrong,
        }),
      });
      const json = (await res.json()) as {
        stageProgress?: StageProgress;
        error?: { message?: string };
      };
      if (!res.ok || !json.stageProgress) {
        setQuizError(json.error?.message ?? "Gagal menyimpan Stage Clear.");
        return;
      }

      setQuizFeedback(null);
      applyStageClear({
        currentStage: json.stageProgress.currentStage,
        lastCheckpoint: json.stageProgress.lastCheckpoint,
        highestCheckpoint: json.stageProgress.highestCheckpoint,
        currentHp: json.stageProgress.currentHp,
        bossName,
        enderTier,
        coinsGained,
      });

      // Muat briefing untuk Stage baru yang terbuka agar siap ditampilkan saat lanjut
      const nextBriefingRes = await fetch(
        `/api/adventure/briefing?jlptLevel=${encodeURIComponent(jlptLevel)}&stage=${json.stageProgress.currentStage}`,
      ).catch(() => null);
      if (nextBriefingRes?.ok) {
        const bJson = (await nextBriefingRes.json()) as {
          briefing?: StageBriefingData;
        };
        if (bJson.briefing && mountedRef.current) {
          setBriefing(bJson.briefing);
        }
      }
    } catch {
      setQuizError("Koneksi terputus saat mencatat kemenangan Boss.");
    } finally {
      isSubmittingRef.current = false;
    }
  }

  async function handleSelectStage(targetStage: number) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setLoadingStage(true);
    setStageSelectError(null);

    try {
      const res = await fetch("/api/adventure/checkpoint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jlptLevel,
          mode: "select_stage",
          targetStage,
        }),
      });
      const json = (await res.json()) as {
        stageProgress?: StageProgress;
        briefing?: StageBriefingData;
        error?: { message?: string };
      };
      if (!res.ok || !json.stageProgress) {
        setStageSelectError(json.error?.message ?? "Gagal berpindah Stage.");
        return;
      }
      applyStageSelected({
        currentStage: json.stageProgress.currentStage,
        lastCheckpoint: json.stageProgress.lastCheckpoint,
        highestCheckpoint: json.stageProgress.highestCheckpoint,
        currentHp: json.stageProgress.currentHp,
      });
      if (json.briefing) {
        setBriefing(json.briefing);
      }
      setBriefingOpen(true);
    } catch {
      setStageSelectError("Koneksi terputus saat berpindah Stage.");
    } finally {
      isSubmittingRef.current = false;
      setLoadingStage(false);
    }
  }

  function handleContinueAfterFeedback() {
    const fb = quizFeedback;
    if (!fb) return;

    if (fb.isBossDefeated) {
      void handleStageClear();
      return;
    }

    setQuizFeedback(null);
    setQuizError(null);

    if (fb.isGameOver) {
      setActiveQuestion(null);
      setPendingAmbushMonster(null);
      setPhase("GAME_OVER");
      return;
    }

    if (shortcutMode) {
      setShortcutMode(false);
      if (fb.isCorrect) {
        setPendingAmbushMonster(null);
        advanceDistanceByShortcut();
        setPhase("EXPLORING");
      } else if (pendingAmbushMonster) {
        const ambush = pendingAmbushMonster;
        setPendingAmbushMonster(null);
        spawnAmbushEncounter(ambush);
      } else {
        setActiveQuestion(null);
        setPhase("EXPLORING");
      }
      return;
    }

    if (fb.monsterDefeated) {
      setActiveQuestion(null);
      setPhase("VICTORY_ENCOUNTER");
      window.setTimeout(() => {
        clearMonster();
        setPhase("EXPLORING");
      }, 460);
      return;
    }

    // Monster atau Boss masih hidup -> ambil soal berikutnya
    const nextDiff = currentMonster?.isBoss ? "boss" : "normal";
    setActiveQuestion(null);
    void fetchNextQuestion(nextDiff);
  }

  async function handleRespawn() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setRespawning(true);

    try {
      const stats = useGameStore.getState().sessionStats;
      const res = await fetch("/api/adventure/checkpoint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jlptLevel,
          mode: "respawn",
          startedFromCheckpoint,
          monstersDefeated: stats.monstersDefeated,
          questionsCorrect: stats.questionsCorrect,
          questionsWrong: stats.questionsWrong,
        }),
      });
      const json = (await res.json()) as {
        stageProgress?: StageProgress;
      };
      applyRespawn(json.stageProgress?.currentHp ?? playerStats.maxHp);
    } finally {
      isSubmittingRef.current = false;
      setRespawning(false);
    }
  }

  function handleTakeShortcut() {
    setShortcutMode(true);
    void fetchNextQuestion("shortcut");
  }

  function handleSkipShortcut() {
    setShortcutMode(false);
    setActiveQuestion(null);
    setPhase("EXPLORING");
  }

  const handleSkillResolved = useCallback(
    (res: SkillResolveResponsePayload) => {
      setPendingSkillOutcome(res);
      setSpiritState(res.spiritGauge, res.activeSkillBuff);

      applyAnswerOutcome({
        isCorrect: res.appliedSpecialEffect,
        monsterHpAfter: res.monsterHpAfter,
        monsterDefeated: res.monsterDefeated,
        isGameOver: res.isGameOver,
        updatedCharacter: res.updatedCharacter,
        updatedStageHp: res.updatedStageHp,
      });

      if (res.newlyCompletedMissions && res.newlyCompletedMissions.length > 0) {
        audioEngine.playSfx("mission_complete");
        setMissionToast(res.newlyCompletedMissions);
      }

      if (res.damageDealt > 0) {
        audioEngine.playSfx(res.isCritical ? "crit" : "attack");
        audioEngine.playCharacterVoice(heroMeta.id, "skill");
        triggerVisualCue({
          kind: "player_skill",
          value: res.damageDealt,
          label: `${res.heroSkill.skillName} -${res.damageDealt}!`,
        });
      }
      if (res.healAmount > 0) {
        scheduleAudio(() => {
          audioEngine.playSfx("heal");
          triggerVisualCue({ kind: "heal", value: res.healAmount });
        }, 200);
      }
      if (res.isCounterattack && res.counterattackDamage > 0) {
        scheduleAudio(() => {
          audioEngine.playSfx(res.isGameOver ? "defeat" : "hurt");
          triggerVisualCue({
            kind: "player_hurt",
            value: res.counterattackDamage,
          });
        }, 260);
      }
      if (res.isBossDefeated) {
        scheduleAudio(() => {
          audioEngine.playSfx("stage_clear");
          audioEngine.playCharacterVoice(heroMeta.id, "victory");
          triggerVisualCue({ kind: "boss_defeat", label: "BOSS KALAH!" });
        }, 380);
      } else if (res.monsterDefeated) {
        scheduleAudio(() => {
          audioEngine.playSfx("victory");
          audioEngine.playCharacterVoice(heroMeta.id, "victory");
          triggerVisualCue({ kind: "monster_defeat", label: "KALAH!" });
        }, 320);
      }
      if (res.leveledUp) {
        scheduleAudio(() => {
          audioEngine.playSfx("levelup");
          audioEngine.playAnnouncer("levelup");
          triggerVisualCue({ kind: "level_up", label: "LEVEL UP!" });
        }, 560);
      }
    },
    [
      applyAnswerOutcome,
      heroMeta.id,
      scheduleAudio,
      setSpiritState,
      triggerVisualCue,
    ],
  );

  function handleCloseSkillCast() {
    const outcome = pendingSkillOutcome;
    setSkillCastOpen(false);
    setPendingSkillOutcome(null);
    if (!outcome) return;

    if (outcome.isGameOver) {
      setActiveQuestion(null);
      setPhase("GAME_OVER");
      return;
    }
    if (outcome.isBossDefeated) {
      setQuizFeedback({
        isCorrect: true,
        isTimeout: false,
        correctIndex: 0,
        explanation: "",
        damageDealt: outcome.damageDealt,
        damageTaken: 0,
        isCritical: outcome.isCritical,
        expGained: outcome.expGained,
        coinsGained: outcome.coinsGained,
        leveledUp: outcome.leveledUp,
        levelsGained: outcome.levelsGained,
        monsterDefeated: true,
        isBossDefeated: true,
        isGameOver: false,
      });
      void handleStageClear();
      return;
    }
    if (outcome.monsterDefeated) {
      setActiveQuestion(null);
      setPhase("VICTORY_ENCOUNTER");
      window.setTimeout(() => {
        clearMonster();
        setPhase("EXPLORING");
      }, 460);
      return;
    }
    // Monster masih hidup -> ambil soal berikutnya dengan buff baru aktif
    const nextDiff = currentMonster?.isBoss ? "boss" : "normal";
    setActiveQuestion(null);
    void fetchNextQuestion(nextDiff);
  }

  useEffect(() => {
    if (phase !== "COMBAT_TURN" || !activeQuestion) return;
    const node = quizWrapperRef.current;
    if (!node) return;
    const raf = window.requestAnimationFrame(() => {
      const rect = node.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 8) {
        node.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [phase, activeQuestion]);

  return (
    <div className="space-y-2.5">
      <AdventureHUD
        studyMode={studyMode}
        updatingStudyMode={updatingStudyMode}
        onChangeStudyMode={(mode) => void handleChangeStudyMode(mode)}
        onOpenBriefing={() => {
          setPaused(true);
          setBriefingOpen(true);
        }}
        onOpenSave={() => setSaveModalOpen(true)}
        onTogglePause={() => setPaused(!isPaused)}
      />

      <PixiStage
        jlptLevel={jlptLevel}
        heroId={character.heroId}
        gender={character.gender}
        manifest={manifest}
        slashAuraColor={slashAuraColor}
      />

      {/* Panel Kuis Tersemat di bawah kanvas agar animasi combat tetap terlihat */}
      {phase === "COMBAT_TURN" && activeQuestion ? (
        <div ref={quizWrapperRef}>
          <QuizModal
            key={activeQuestion.id}
            question={activeQuestion}
            submitting={submittingAnswer}
            feedback={quizFeedback}
            errorMessage={quizError}
            bonusTimeSec={bonusTimeSec}
            furiganaHint={activeFuriganaHint}
            consumables={consumables}
            usingItem={usingItem}
            canHeal={playerStats.hp < playerStats.maxHp}
            usedTimeScroll={usedTimeScrollThisTurn}
            usedFurigana={usedFuriganaThisTurn}
            overridingSrs={overridingSrs}
            spiritGauge={spiritGauge}
            heroSkillName={heroMeta.skillName}
            timerPaused={skillCastOpen}
            onOpenSkillCast={() => setSkillCastOpen(true)}
            onUseConsumable={(itemId) => void handleUseConsumable(itemId)}
            onSrsOverride={handleSrsOverride}
            onSubmitAnswer={handleSubmitAnswer}
            onContinue={handleContinueAfterFeedback}
          />
        </div>
      ) : (
        <div className="flex min-h-[104px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-night-900/60 px-4 py-5 text-center">
          {quizError ? (
            <p className="text-sm font-medium text-rose-300">{quizError}</p>
          ) : fetchingQuestion || preloadingAudio ? (
            <p className="text-sm font-medium text-gold-400">
              {preloadingAudio
                ? "Menyiapkan audio soal..."
                : "Menyiapkan soal pertempuran..."}
            </p>
          ) : phase === "EXPLORING" ? (
            isPaused && pausedByTabHidden ? (
              <div className="flex flex-col items-center gap-2.5">
                <p className="text-sm font-bold text-amber-200">
                  Petualangan dijeda otomatis saat kamu keluar tab
                </p>
                <p className="text-xs text-slate-400">
                  Render &amp; audio dihentikan sementara agar hemat baterai dan
                  karakter tetap aman.
                </p>
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2 text-xs font-bold text-white shadow-md shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500"
                >
                  Lanjutkan Petualangan
                </button>
              </div>
            ) : (
              <>
                <p className="text-sm font-semibold text-slate-200">
                  {isPaused
                    ? "Petualangan dijeda. Tekan Lanjut untuk berlari kembali."
                    : `${character.name} sedang menjelajahi jalur JLPT ${jlptLevel}...`}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Monster muncul di 25%, 65%, dan 82%. Gerbang Jalan Pintas
                  menanti di 50%.
                </p>
              </>
            )
          ) : phase === "ENCOUNTER" ? (
            <p className="text-sm font-bold text-rose-300">
              {currentMonster?.name ?? "Monster"} menghadang jalurmu! Bersiap
              menjawab...
            </p>
          ) : phase === "VICTORY_ENCOUNTER" ? (
            <p className="text-sm font-bold text-emerald-300">
              Monster dikalahkan! Melanjutkan perjalanan...
            </p>
          ) : (
            <p className="text-sm text-slate-400">
              Ikuti pilihan pada dialog untuk melanjutkan petualangan.
            </p>
          )}
        </div>
      )}

      <ShortcutGateModal
        open={phase === "SHORTCUT_GATE" && !activeQuestion}
        loading={fetchingQuestion}
        onTakeShortcut={handleTakeShortcut}
        onTakeNormalPath={handleSkipShortcut}
      />

      <CheckpointModal
        open={phase === "CHECKPOINT_REACHED" && !saveModalOpen}
        saving={savingCheckpoint}
        jlptLevel={jlptLevel}
        stageNumber={currentStage}
        checkpointNumber={currentCheckpoint}
        currentHp={playerStats.hp}
        maxHp={playerStats.maxHp}
        healedAmount={checkpointHealed}
        errorMessage={checkpointError}
        onContinue={() => resetForNextSegment()}
        onOpenManualSave={() => setSaveModalOpen(true)}
      />

      <StageClearModal
        open={phase === "STAGE_CLEAR"}
        jlptLevel={jlptLevel}
        bossName={lastStageClearInfo?.bossName ?? "Penjaga Stage"}
        enderTier={lastStageClearInfo?.enderTier ?? "mega_boss"}
        unlockedStage={lastStageClearInfo?.unlockedStage ?? currentStage}
        coinsGained={lastStageClearInfo?.coinsGained ?? 100}
        maxHp={playerStats.maxHp}
        onContinue={() => {
          resetForNextSegment();
          setPaused(true);
          setBriefingOpen(true);
        }}
      />

      <StageBriefingModal
        open={briefingOpen && !combatTipOpen && phase === "EXPLORING"}
        briefing={briefing}
        loadingStage={loadingStage}
        stageError={stageSelectError}
        onSelectStage={(target) => void handleSelectStage(target)}
        onStartAdventure={() => {
          setBriefingOpen(false);
          setPaused(false);
        }}
      />

      <GameOverModal
        open={phase === "GAME_OVER"}
        respawning={respawning}
        checkpointNumber={currentCheckpoint}
        jlptLevel={jlptLevel}
        monstersDefeated={sessionStats.monstersDefeated}
        questionsCorrect={sessionStats.questionsCorrect}
        questionsWrong={sessionStats.questionsWrong}
        wrongQuestions={sessionStats.wrongQuestionsList}
        onRespawn={() => void handleRespawn()}
      />

      <SaveLoadModal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        jlptLevel={jlptLevel}
        stageNumber={currentStage}
        checkpointNumber={currentCheckpoint}
        sessionMeta={{
          startedFromCheckpoint,
          monstersDefeated: sessionStats.monstersDefeated,
          questionsCorrect: sessionStats.questionsCorrect,
          questionsWrong: sessionStats.questionsWrong,
        }}
      />

      <SkillCastPanel
        open={skillCastOpen}
        jlptLevel={jlptLevel}
        heroId={character.heroId}
        onClose={handleCloseSkillCast}
        onResolved={handleSkillResolved}
      />

      <CombatQuickTipModal
        open={combatTipOpen}
        onDone={() => setCombatTipOpen(false)}
      />

      <MissionToastBanner
        missions={missionToast}
        onDismiss={() => setMissionToast([])}
      />
    </div>
  );
}
