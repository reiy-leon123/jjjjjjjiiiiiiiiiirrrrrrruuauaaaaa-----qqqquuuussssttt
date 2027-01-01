import type {
  CharacterGender,
  ChatSenderView,
  CoopRoomPhase,
  EquippedCosmeticsSnapshot,
  HeroId,
  VerifiedTicketPayload,
} from "../types";

export const GLOBAL_CHAT_MAX_HISTORY = 100;
export const ROOM_CHAT_MAX_HISTORY = 50;
export const ROOM_INVITE_COOLDOWN_MS = 30_000;
export const ROOM_INVITE_TTL_MS = 10 * 60_000;
export const ROOM_AFK_MISSED_ROUNDS_FOR_KICK = 2;
export const VOTE_KICK_TTL_MS = 45_000;
export const WS_CLOSE_KICKED = 4003;

export const MP_EMOTE_CHAT_META: Readonly<
  Record<string, { shortcode: string; text: string; jp: string }>
> = {
  yoroshiku: { shortcode: ":wave:", text: "Yoroshiku!", jp: "よろしく！" },
  sugoi: { shortcode: ":sparkles:", text: "Sugoi!", jp: "すごい！" },
  gomen: { shortcode: ":sweat:", text: "Gomen!", jp: "ごめん！" },
  ganbatte: { shortcode: ":muscle:", text: "Ganbatte!", jp: "頑張って！" },
  majika: { shortcode: ":shock:", text: "Maji ka?!", jp: "マジか？！" },
  otsukare: { shortcode: ":tea:", text: "Otsukare!", jp: "お疲れ！" },
  ikuzo: { shortcode: ":swords:", text: "Ikuzo!", jp: "行くぞ！" },
  migoto: { shortcode: ":hundred:", text: "Migoto!", jp: "見事！" },
  madamada: { shortcode: ":fire:", text: "Mada mada!", jp: "まだまだ！" },
  arigatou: { shortcode: ":pray:", text: "Arigatou!", jp: "ありがとう！" },
  yatta: { shortcode: ":party:", text: "Yatta!", jp: "やった！" },
  banzai: { shortcode: ":raised-hands:", text: "Banzai!", jp: "万歳！" },
  daijoubu: { shortcode: ":ok:", text: "Daijoubu!", jp: "大丈夫！" },
  kakkoii: { shortcode: ":cool:", text: "Kakkoii!", jp: "かっこいい！" },
};

export function formatMultiplayerEmoteChatText(emoteId: string): string | null {
  const meta = MP_EMOTE_CHAT_META[emoteId];
  if (!meta) return null;
  return `${meta.shortcode} ${meta.text} (${meta.jp})`;
}

export interface CommunityReportEntry {
  reporterId: string;
  messageId: string;
  reportedAt: number;
}

export function buildSenderFromCosmetics(input: {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  cosmetics: EquippedCosmeticsSnapshot;
  isModerator?: boolean;
}): ChatSenderView {
  return {
    characterId: input.characterId,
    name: input.name,
    ...(input.heroId ? { heroId: input.heroId } : {}),
    gender: input.gender,
    level: input.level,
    titleLabel: input.cosmetics.titleLabel ?? null,
    titleBadgeClass: input.cosmetics.titleBadgeClass ?? null,
    frameId: input.cosmetics.frameId ?? null,
    frameMeta: input.cosmetics.frameMeta ?? null,
    ...(input.isModerator ? { isModerator: true } : {}),
  };
}

export function buildSenderFromTicket(
  ticket: VerifiedTicketPayload,
): ChatSenderView {
  return buildSenderFromCosmetics({
    characterId: ticket.characterId,
    name: ticket.name,
    heroId: ticket.heroId,
    gender: ticket.gender,
    level: ticket.level,
    cosmetics: ticket.cosmetics,
    isModerator: Boolean(ticket.chat?.isModerator),
  });
}

export function appendCappedHistory<T>(
  list: readonly T[],
  item: T,
  maxItems: number,
): T[] {
  const next = [...list, item];
  if (next.length <= maxItems) return next;
  return next.slice(next.length - maxItems);
}

export function checkRoomInviteCooldown(
  lastSharedAt: number | null | undefined,
  nowMs: number,
  cooldownMs = ROOM_INVITE_COOLDOWN_MS,
): { allowed: true } | { allowed: false; retryAfterMs: number } {
  if (lastSharedAt === null || lastSharedAt === undefined) {
    return { allowed: true };
  }
  const elapsed = nowMs - lastSharedAt;
  if (elapsed >= cooldownMs) {
    return { allowed: true };
  }
  return {
    allowed: false,
    retryAfterMs: Math.max(500, cooldownMs - elapsed),
  };
}

export function canHostKickImmediately(input: {
  phase: CoopRoomPhase;
  isHost: boolean;
  isTargetHost: boolean;
  targetSpamFlagged: boolean;
  targetConnected: boolean;
  targetMissedRounds: number;
}): { allowed: true } | { allowed: false; message: string } {
  if (!input.isHost) {
    return {
      allowed: false,
      message: "Hanya Host yang dapat mengeluarkan pemain secara langsung.",
    };
  }
  if (input.isTargetHost) {
    return {
      allowed: false,
      message: "Host tidak dapat mengeluarkan dirinya sendiri.",
    };
  }
  if (input.phase === "LOBBY") {
    return { allowed: true };
  }
  if (input.phase === "MATCH_ENDED") {
    return {
      allowed: false,
      message: "Pertandingan sudah selesai.",
    };
  }
  const isAfk =
    !input.targetConnected ||
    input.targetMissedRounds >= ROOM_AFK_MISSED_ROUNDS_FOR_KICK;
  if (input.targetSpamFlagged || isAfk) {
    return { allowed: true };
  }
  return {
    allowed: false,
    message:
      "Saat pertarungan berlangsung, Host hanya dapat kick langsung pemain yang spam atau AFK. Gunakan Vote-Kick untuk kasus lain.",
  };
}

export function evaluateVoteKick(input: {
  phase: CoopRoomPhase;
  voterId: string;
  targetId: string;
  targetSpamFlagged: boolean;
  targetConnected: boolean;
  targetMissedRounds: number;
  activePlayers: ReadonlyArray<{
    characterId: string;
    dropped: boolean;
    connected: boolean;
  }>;
  existingVoterIds: readonly string[];
}):
  | {
      ok: true;
      voterIds: string[];
      requiredVotes: number;
      passed: boolean;
    }
  | { ok: false; message: string } {
  if (input.phase === "LOBBY" || input.phase === "MATCH_ENDED") {
    return {
      ok: false,
      message: "Vote-Kick hanya tersedia saat pertandingan berlangsung.",
    };
  }
  if (input.voterId === input.targetId) {
    return {
      ok: false,
      message: "Tidak dapat memulai Vote-Kick terhadap diri sendiri.",
    };
  }

  const voter = input.activePlayers.find(
    (p) => p.characterId === input.voterId,
  );
  if (!voter || voter.dropped || !voter.connected) {
    return {
      ok: false,
      message: "Hanya pemain aktif yang dapat memberi suara Vote-Kick.",
    };
  }

  const target = input.activePlayers.find(
    (p) => p.characterId === input.targetId,
  );
  if (!target || target.dropped) {
    return {
      ok: false,
      message: "Pemain target sudah tidak berada dalam pertandingan.",
    };
  }

  const eligibleVoters = input.activePlayers.filter(
    (p) => !p.dropped && p.connected && p.characterId !== input.targetId,
  );
  if (eligibleVoters.length === 0) {
    return {
      ok: false,
      message: "Tidak cukup pemain aktif untuk melakukan Vote-Kick.",
    };
  }

  const isTargetSpamOrAfk =
    input.targetSpamFlagged ||
    !input.targetConnected ||
    input.targetMissedRounds >= ROOM_AFK_MISSED_ROUNDS_FOR_KICK;

  if (eligibleVoters.length === 1 && !isTargetSpamOrAfk) {
    return {
      ok: false,
      message:
        "Pada tim 2 pemain, Vote-Kick hanya tersedia jika target terdeteksi spam atau AFK.",
    };
  }

  const requiredVotes =
    eligibleVoters.length === 1 ? 1 : Math.floor(eligibleVoters.length / 2) + 1;

  const eligibleSet = new Set(eligibleVoters.map((p) => p.characterId));
  const merged = new Set(
    input.existingVoterIds.filter((id) => eligibleSet.has(id)),
  );
  merged.add(input.voterId);
  const voterIds = Array.from(merged);

  return {
    ok: true,
    voterIds,
    requiredVotes,
    passed: voterIds.length >= requiredVotes,
  };
}

export function recordCommunityReport(input: {
  existingReports: readonly CommunityReportEntry[];
  reporterId: string;
  messageId: string;
  nowMs: number;
  windowMs: number;
  threshold: number;
}): {
  duplicate: boolean;
  reports: CommunityReportEntry[];
  count: number;
  thresholdReached: boolean;
} {
  const fresh = input.existingReports.filter(
    (entry) => input.nowMs - entry.reportedAt <= input.windowMs,
  );
  if (fresh.some((entry) => entry.reporterId === input.reporterId)) {
    const uniqueCount = new Set(fresh.map((e) => e.reporterId)).size;
    return {
      duplicate: true,
      reports: fresh,
      count: uniqueCount,
      thresholdReached: uniqueCount >= input.threshold,
    };
  }

  const reports: CommunityReportEntry[] = [
    ...fresh,
    {
      reporterId: input.reporterId,
      messageId: input.messageId,
      reportedAt: input.nowMs,
    },
  ];
  const uniqueCount = new Set(reports.map((e) => e.reporterId)).size;
  return {
    duplicate: false,
    reports,
    count: uniqueCount,
    thresholdReached: uniqueCount >= input.threshold,
  };
}
