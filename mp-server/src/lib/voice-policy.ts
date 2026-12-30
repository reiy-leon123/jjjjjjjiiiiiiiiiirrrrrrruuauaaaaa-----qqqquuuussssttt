import type {
  MultiplayerChatClaims,
  VoiceActiveSession,
  VoicePolicySnapshot,
  VoiceRoomType,
} from "../types";

export const VOICE_DEFAULT_MONTHLY_CAP_GB = 800;
export const VOICE_BYTES_PER_GB = 1_000_000_000;
export const VOICE_ESTIMATED_BYTES_PER_LISTENER_SEC = 3_500;
export const VOICE_SESSION_STALE_MS = 15 * 60_000;

export function resolveMonthlyCapBytes(capGbEnv?: string): number {
  const trimmed = (capGbEnv ?? "").trim();
  if (!trimmed) {
    return VOICE_DEFAULT_MONTHLY_CAP_GB * VOICE_BYTES_PER_GB;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return VOICE_DEFAULT_MONTHLY_CAP_GB * VOICE_BYTES_PER_GB;
  }
  if (parsed === 0) return 0;
  return Math.floor(parsed * VOICE_BYTES_PER_GB);
}

export function getVoiceMonthKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function estimateVoiceEgressBytes(
  durationSec: number,
  activeListenerCount: number,
): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  if (!Number.isFinite(activeListenerCount) || activeListenerCount <= 0) {
    return 0;
  }
  return Math.round(
    durationSec * activeListenerCount * VOICE_ESTIMATED_BYTES_PER_LISTENER_SEC,
  );
}

export function isMonthlyVoiceCapReached(
  estimatedBytes: number,
  capBytes: number,
): boolean {
  if (!Number.isFinite(capBytes) || capBytes <= 0) return true;
  if (!Number.isFinite(estimatedBytes) || estimatedBytes < 0) return false;
  return estimatedBytes >= capBytes;
}

export function isVoiceAllowedInRoom(
  roomType: VoiceRoomType,
  isVoiceConfiguredFlag: boolean,
): boolean {
  if (!isVoiceConfiguredFlag) return false;
  return roomType !== "versus_ranked";
}

export type SpeakBlockReason =
  | "ranked_disabled"
  | "chat_banned"
  | "chat_muted"
  | "host_muted"
  | "public_coop_gate";

export interface EvaluateSpeakInput {
  roomType: VoiceRoomType;
  isPublicCoop: boolean;
  mutedByHost: boolean;
  chatClaims?: MultiplayerChatClaims;
  freshSanction?: Pick<
    VoicePolicySnapshot,
    "mutedUntil" | "isPermanentBan"
  > | null;
  nowMs?: number;
}

export type SpeakPermissionResult =
  | { canSpeak: true; reason: null; message: null }
  | { canSpeak: false; reason: SpeakBlockReason; message: string };

export function evaluateVoiceSpeakPermission(
  input: EvaluateSpeakInput,
): SpeakPermissionResult {
  const nowMs = input.nowMs ?? Date.now();

  if (input.roomType === "versus_ranked") {
    return {
      canSpeak: false,
      reason: "ranked_disabled",
      message: "Live Voice tidak tersedia di mode Versus Ranked.",
    };
  }

  const isPermanentBan = input.freshSanction
    ? input.freshSanction.isPermanentBan
    : Boolean(input.chatClaims?.isChatBanned);
  const mutedUntil = input.freshSanction
    ? input.freshSanction.mutedUntil
    : (input.chatClaims?.mutedUntil ?? null);

  if (isPermanentBan) {
    return {
      canSpeak: false,
      reason: "chat_banned",
      message: "Akunmu sedang terkena sanksi larangan bicara permanen.",
    };
  }

  if (mutedUntil !== null && mutedUntil > nowMs) {
    return {
      canSpeak: false,
      reason: "chat_muted",
      message: "Akunmu sedang dibisukan sementara oleh sistem moderasi.",
    };
  }

  if (input.mutedByHost) {
    return {
      canSpeak: false,
      reason: "host_muted",
      message: "Mikrofonmu sedang dibisukan oleh Host room.",
    };
  }

  if (
    input.roomType === "coop" &&
    input.isPublicCoop &&
    input.chatClaims?.canGlobalChat !== true
  ) {
    return {
      canSpeak: false,
      reason: "public_coop_gate",
      message:
        "Capai Level 2 atau selesaikan 1 aktivitas belajar untuk memakai mikrofon di Co-op Publik.",
    };
  }

  return { canSpeak: true, reason: null, message: null };
}

export function areCharactersMutuallyBlocked(
  charA: string,
  charB: string,
  blocksByCharacter: ReadonlyMap<string, ReadonlySet<string>>,
): boolean {
  if (!charA || !charB || charA === charB) return false;
  return (
    Boolean(blocksByCharacter.get(charA)?.has(charB)) ||
    Boolean(blocksByCharacter.get(charB)?.has(charA))
  );
}

export function filterSubscribableVoiceTargets(
  subscriberId: string,
  candidateIds: readonly string[],
  blocksByCharacter: ReadonlyMap<string, ReadonlySet<string>>,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const candidateId of candidateIds) {
    if (!candidateId || candidateId === subscriberId) continue;
    if (seen.has(candidateId)) continue;
    seen.add(candidateId);
    if (
      areCharactersMutuallyBlocked(subscriberId, candidateId, blocksByCharacter)
    ) {
      continue;
    }
    result.push(candidateId);
  }

  return result;
}

export interface VoiceQuotaState {
  monthKey: string;
  estimatedBytes: number;
  activeSessions: Record<string, VoiceActiveSession>;
}

function isValidVoiceActiveSession(raw: unknown): raw is VoiceActiveSession {
  if (!raw || typeof raw !== "object") return false;
  const s = raw as Record<string, unknown>;
  return (
    typeof s.characterId === "string" &&
    s.characterId.length > 0 &&
    (s.roomType === "coop" || s.roomType === "versus") &&
    typeof s.roomCode === "string" &&
    s.roomCode.length > 0 &&
    typeof s.sfuSessionId === "string" &&
    typeof s.claimedAt === "number" &&
    Number.isFinite(s.claimedAt) &&
    typeof s.lastSeenAt === "number" &&
    Number.isFinite(s.lastSeenAt)
  );
}

export function parseActiveVoiceSessions(
  rawJson: string,
): Record<string, VoiceActiveSession> {
  if (!rawJson.trim()) return {};
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, VoiceActiveSession> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (key && isValidVoiceActiveSession(value)) {
        clean[key] = value;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function pruneStaleVoiceSessions(
  sessions: Record<string, VoiceActiveSession>,
  nowMs: number,
  staleMs = VOICE_SESSION_STALE_MS,
): Record<string, VoiceActiveSession> {
  const fresh: Record<string, VoiceActiveSession> = {};
  for (const [characterId, session] of Object.entries(sessions)) {
    if (nowMs - session.lastSeenAt < staleMs) {
      fresh[characterId] = session;
    }
  }
  return fresh;
}

export type ClaimVoiceSessionResult =
  | {
      allowed: true;
      previousSfuSessionId: string | null;
      nextState: VoiceQuotaState;
    }
  | {
      allowed: false;
      reason: "monthly_cap_reached";
      nextState: VoiceQuotaState;
    }
  | {
      allowed: false;
      reason: "session_already_active";
      activeRoomCode: string;
      activeRoomType: "coop" | "versus";
      nextState: VoiceQuotaState;
    };

export function claimVoiceSession(
  state: VoiceQuotaState,
  params: {
    characterId: string;
    roomType: "coop" | "versus";
    roomCode: string;
    sfuSessionId?: string;
    capBytes: number;
    nowMs?: number;
  },
): ClaimVoiceSessionResult {
  const nowMs = params.nowMs ?? Date.now();
  const activeSessions = pruneStaleVoiceSessions(state.activeSessions, nowMs);
  const prunedState: VoiceQuotaState = {
    monthKey: state.monthKey,
    estimatedBytes: state.estimatedBytes,
    activeSessions,
  };

  if (isMonthlyVoiceCapReached(prunedState.estimatedBytes, params.capBytes)) {
    return {
      allowed: false,
      reason: "monthly_cap_reached",
      nextState: prunedState,
    };
  }

  const existing = activeSessions[params.characterId];
  if (
    existing &&
    (existing.roomCode !== params.roomCode ||
      existing.roomType !== params.roomType)
  ) {
    return {
      allowed: false,
      reason: "session_already_active",
      activeRoomCode: existing.roomCode,
      activeRoomType: existing.roomType,
      nextState: prunedState,
    };
  }

  const nextSessions: Record<string, VoiceActiveSession> = {
    ...activeSessions,
    [params.characterId]: {
      characterId: params.characterId,
      roomType: params.roomType,
      roomCode: params.roomCode,
      sfuSessionId: params.sfuSessionId ?? existing?.sfuSessionId ?? "",
      claimedAt: existing?.claimedAt ?? nowMs,
      lastSeenAt: nowMs,
    },
  };

  return {
    allowed: true,
    previousSfuSessionId:
      existing && existing.sfuSessionId.length > 0
        ? existing.sfuSessionId
        : null,
    nextState: {
      monthKey: state.monthKey,
      estimatedBytes: state.estimatedBytes,
      activeSessions: nextSessions,
    },
  };
}

export function recordVoiceUsage(
  state: VoiceQuotaState,
  params: {
    characterId?: string;
    roomType?: "coop" | "versus";
    roomCode?: string;
    durationSec: number;
    activeListeners: number;
    capBytes: number;
    nowMs?: number;
  },
): { nextState: VoiceQuotaState; addedBytes: number; capReached: boolean } {
  const nowMs = params.nowMs ?? Date.now();
  const activeSessions = pruneStaleVoiceSessions(state.activeSessions, nowMs);
  const addedBytes = estimateVoiceEgressBytes(
    params.durationSec,
    params.activeListeners,
  );
  const nextEstimatedBytes = state.estimatedBytes + addedBytes;

  if (params.characterId) {
    const existing = activeSessions[params.characterId];
    if (
      existing &&
      (!params.roomCode || existing.roomCode === params.roomCode) &&
      (!params.roomType || existing.roomType === params.roomType)
    ) {
      activeSessions[params.characterId] = {
        ...existing,
        lastSeenAt: nowMs,
      };
    }
  }

  return {
    nextState: {
      monthKey: state.monthKey,
      estimatedBytes: nextEstimatedBytes,
      activeSessions,
    },
    addedBytes,
    capReached: isMonthlyVoiceCapReached(nextEstimatedBytes, params.capBytes),
  };
}

export function releaseVoiceSession(
  state: VoiceQuotaState,
  params: {
    characterId: string;
    roomType?: "coop" | "versus";
    roomCode?: string;
    durationSec?: number;
    activeListeners?: number;
    capBytes: number;
    nowMs?: number;
  },
): {
  nextState: VoiceQuotaState;
  released: boolean;
  addedBytes: number;
  capReached: boolean;
} {
  const nowMs = params.nowMs ?? Date.now();
  const activeSessions = pruneStaleVoiceSessions(state.activeSessions, nowMs);
  const addedBytes =
    params.durationSec && params.activeListeners
      ? estimateVoiceEgressBytes(params.durationSec, params.activeListeners)
      : 0;
  const nextEstimatedBytes = state.estimatedBytes + addedBytes;

  const existing = activeSessions[params.characterId];
  let released = false;
  if (
    existing &&
    (!params.roomCode || existing.roomCode === params.roomCode) &&
    (!params.roomType || existing.roomType === params.roomType)
  ) {
    delete activeSessions[params.characterId];
    released = true;
  }

  return {
    nextState: {
      monthKey: state.monthKey,
      estimatedBytes: nextEstimatedBytes,
      activeSessions,
    },
    released,
    addedBytes,
    capReached: isMonthlyVoiceCapReached(nextEstimatedBytes, params.capBytes),
  };
}
