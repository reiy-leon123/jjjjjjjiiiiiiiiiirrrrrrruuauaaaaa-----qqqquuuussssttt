import type { CharacterGender, HeroId, JlptLevel } from "@/db/schema";
import type { EquippedCosmeticsSnapshot } from "./mp-cosmetics";

export type GlobalChatChannel = "umum" | "cari-party";
export type ChatDifficulty = "normal" | "hard" | "extreme";

export interface ChatSenderView {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  titleLabel: string | null;
  titleBadgeClass: string | null;
  frameId: string | null;
  frameMeta: EquippedCosmeticsSnapshot["frameMeta"];
  isModerator?: boolean;
}

export interface GlobalChatInviteCard {
  roomCode: string;
  roomType: "coop" | "versus_friendly";
  jlptLevel: JlptLevel;
  label: string;
  difficulty: ChatDifficulty;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
  expiresAt: number;
}

export interface GlobalChatMessageItem {
  id: string;
  channel: GlobalChatChannel;
  kind: "text" | "invite" | "system";
  sender: ChatSenderView | null;
  text: string;
  invite?: GlobalChatInviteCard;
  sentAt: number;
}

export interface GlobalChatSanctionState {
  canGlobalChat: boolean;
  isModerator: boolean;
  mutedUntil: number | null;
  isChatBanned: boolean;
  reason?: string | null;
}

export type GlobalChatServerMessage =
  | { type: "PONG"; ts: number }
  | {
      type: "GLOBAL_CHAT_INIT";
      channels: Record<GlobalChatChannel, GlobalChatMessageItem[]>;
      onlineCount: number;
      sanction: GlobalChatSanctionState;
    }
  | { type: "GLOBAL_CHAT_MESSAGE"; message: GlobalChatMessageItem }
  | {
      type: "GLOBAL_CHAT_MESSAGE_DELETED";
      channel: GlobalChatChannel;
      messageId: string;
      reason: "moderator" | "community_report";
    }
  | { type: "GLOBAL_CHAT_ONLINE"; onlineCount: number }
  | { type: "CHAT_SANCTION_UPDATED"; sanction: GlobalChatSanctionState }
  | {
      type: "REPORT_ACK";
      messageId: string;
      ok: boolean;
      message: string;
    }
  | { type: "CHAT_ERROR"; message: string; retryAfterMs?: number };

export interface RoomChatMessageItem {
  id: string;
  kind: "text" | "system";
  sender: ChatSenderView | null;
  text: string;
  sentAt: number;
}

export interface VoteKickStateView {
  targetCharacterId: string;
  targetName: string;
  voterIds: string[];
  requiredVotes: number;
  startedAt: number;
  expiresAt: number;
}

export interface RoomKickedNotice {
  reason: string;
  by: "host" | "vote";
}

export interface BlockedCharacterItem {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  blockedAt: number;
}

export type GlobalChatRouteMode = "hidden" | "compact" | "full" | "arena";

const FULL_ROUTE_EXACT = new Set([
  "/hub",
  "/multiplayer",
  "/multiplayer/leaderboard",
  "/multiplayer/shop",
  "/shop",
  "/history",
]);

const FULL_ROUTE_PREFIXES = ["/shop/", "/history/"] as const;
const COMPACT_ROUTE_PREFIXES = ["/adventure", "/dojo", "/practice"] as const;

export function resolveGlobalChatRouteMode(
  pathname: string | null | undefined,
): GlobalChatRouteMode {
  if (!pathname) return "hidden";
  const trimmed = pathname.trim();
  if (!trimmed.startsWith("/")) return "hidden";
  const clean =
    trimmed.length > 1 && trimmed.endsWith("/")
      ? trimmed.slice(0, -1)
      : trimmed;

  if (
    clean === "/multiplayer/coop" ||
    clean.startsWith("/multiplayer/coop/") ||
    clean === "/multiplayer/versus" ||
    clean.startsWith("/multiplayer/versus/")
  ) {
    return "arena";
  }

  if (
    FULL_ROUTE_EXACT.has(clean) ||
    FULL_ROUTE_PREFIXES.some((prefix) => clean.startsWith(prefix))
  ) {
    return "full";
  }

  if (
    COMPACT_ROUTE_PREFIXES.some(
      (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
    )
  ) {
    return "compact";
  }

  return "hidden";
}

export function formatChatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  if (totalSec < 60) {
    return `${totalSec}d`;
  }
  const totalMin = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (totalMin < 60) {
    return sec > 0 ? `${totalMin}m ${sec}d` : `${totalMin}m`;
  }
  const hours = Math.floor(totalMin / 60);
  const min = totalMin % 60;
  return min > 0 ? `${hours}j ${min}m` : `${hours}j`;
}

export function extractCharacterIdFromTicket(ticket: string): string | null {
  const parts = ticket.split(".");
  if (parts.length < 2) return null;
  const payloadSegment = parts[1];
  if (!payloadSegment) return null;

  try {
    const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary =
      typeof atob === "function"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("binary");
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as { characterId?: unknown };
    return typeof parsed.characterId === "string" &&
      parsed.characterId.length > 0
      ? parsed.characterId
      : null;
  } catch {
    return null;
  }
}
