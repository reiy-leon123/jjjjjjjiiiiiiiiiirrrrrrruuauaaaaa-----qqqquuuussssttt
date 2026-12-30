import type { GamePhase } from "@/stores/useGameStore";

export interface PixiPerfProfile {
  isMobileOrTouch: boolean;
  preference: "webgl";
  powerPreference: "low-power";
  activeMaxFPS: number;
  idleMaxFPS: number;
  resolution: number;
  antialias: boolean;
}

export interface PixiPerfEnvironment {
  isMobileOrTouch?: boolean;
  devicePixelRatio?: number;
}

export function detectMobileOrTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  const coarsePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const touchCapable =
    typeof navigator !== "undefined" &&
    (navigator.maxTouchPoints ?? 0) > 0 &&
    window.innerWidth <= 1024;
  return coarsePointer || touchCapable;
}

/**
 * Profil render adaptif PixiJS v8:
 * - Default WebGL low-power agar RAM GPU laptop & HP jauh lebih hemat dibanding WebGPU.
 * - Mobile/touch: cap 30 FPS & DPR maks 1.5, tanpa MSAA antialias.
 * - Desktop/laptop: cap 60 FPS (cegah 90/120Hz drain) & DPR maks 2, antialias hanya di DPR < 2.
 */
export function resolvePixiPerfProfile(
  env?: PixiPerfEnvironment,
): PixiPerfProfile {
  const isMobileOrTouch = env?.isMobileOrTouch ?? detectMobileOrTouchDevice();
  const rawDpr =
    env?.devicePixelRatio ??
    (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
  const safeDpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1;

  const resolution = isMobileOrTouch
    ? Math.min(safeDpr, 1.5)
    : Math.min(safeDpr, 2);

  return {
    isMobileOrTouch,
    preference: "webgl",
    powerPreference: "low-power",
    activeMaxFPS: isMobileOrTouch ? 30 : 60,
    idleMaxFPS: 15,
    resolution,
    antialias: !isMobileOrTouch && safeDpr < 2,
  };
}

export interface AdventureTickerPolicyInput {
  hidden: boolean;
  isPaused: boolean;
  phase: GamePhase;
  hasActiveEffects: boolean;
  profile: Pick<PixiPerfProfile, "activeMaxFPS" | "idleMaxFPS">;
}

export interface TickerPolicyDecision {
  running: boolean;
  maxFPS: number;
}

/**
 * Menentukan apakah loop render PixiJS Adventure harus jalan penuh,
 * diturunkan ke FPS hemat saat menunggu jawaban kuis, atau dihentikan total (0 FPS).
 */
export function resolveAdventureTickerPolicy(
  input: AdventureTickerPolicyInput,
): TickerPolicyDecision {
  if (input.hidden) {
    return { running: false, maxFPS: input.profile.idleMaxFPS };
  }

  if (input.hasActiveEffects) {
    return { running: true, maxFPS: input.profile.activeMaxFPS };
  }

  if (input.isPaused) {
    return { running: false, maxFPS: input.profile.idleMaxFPS };
  }

  if (
    input.phase === "CHECKPOINT_REACHED" ||
    input.phase === "STAGE_CLEAR" ||
    input.phase === "GAME_OVER"
  ) {
    return { running: false, maxFPS: input.profile.idleMaxFPS };
  }

  if (input.phase === "EXPLORING" || input.phase === "ENCOUNTER") {
    return { running: true, maxFPS: input.profile.activeMaxFPS };
  }

  return { running: true, maxFPS: input.profile.idleMaxFPS };
}

export interface MultiplayerTickerPolicyInput {
  hidden: boolean;
  hasActiveEffects: boolean;
  profile: Pick<PixiPerfProfile, "activeMaxFPS" | "idleMaxFPS">;
}

export function resolveMultiplayerTickerPolicy(
  input: MultiplayerTickerPolicyInput,
): TickerPolicyDecision {
  if (input.hidden) {
    return { running: false, maxFPS: input.profile.idleMaxFPS };
  }

  return {
    running: true,
    maxFPS: input.hasActiveEffects
      ? input.profile.activeMaxFPS
      : input.profile.idleMaxFPS,
  };
}
