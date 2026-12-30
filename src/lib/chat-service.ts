import { randomUUID } from "node:crypto";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import {
  adventureLogs,
  type CharacterGender,
  characters,
  chatSanctions,
  chatUserBlocks,
  db,
  learningHistory,
  lessonProgress,
  srsCards,
} from "@/db";
import {
  CHAT_MODERATION_CONFIG,
  calculateGlobalMuteDurationMs,
  isChatModeratorEmail,
} from "./chat-moderation";

export const MAX_BLOCKED_USERS_PER_CHARACTER = 100;

export interface CharacterChatStatus {
  canGlobalChat: boolean;
  isModerator: boolean;
  isPermanentBan: boolean;
  mutedUntil: number | null;
  strikeCount: number;
  lastReason: string | null;
}

export interface BlockedCharacterDTO {
  characterId: string;
  name: string;
  gender: CharacterGender;
  level: number;
  blockedAt: number;
}

export interface ChatSanctionDTO {
  characterId: string;
  strikeCount: number;
  mutedUntil: number | null;
  isPermanentBan: boolean;
  lastReason: string | null;
  updatedByEmail: string | null;
  updatedAt: number;
}

export interface CharacterVoicePolicyDTO {
  blockedCharacterIds: string[];
  mutedUntil: number | null;
  isPermanentBan: boolean;
}

export async function getVoicePoliciesForCharacters(
  characterIds: readonly string[],
  nowMs = Date.now(),
): Promise<Record<string, CharacterVoicePolicyDTO>> {
  const uniqueIds = [
    ...new Set(characterIds.map((id) => id.trim()).filter(Boolean)),
  ].slice(0, 8);
  if (uniqueIds.length === 0) return {};

  const policies: Record<string, CharacterVoicePolicyDTO> = {};
  for (const id of uniqueIds) {
    policies[id] = {
      blockedCharacterIds: [],
      mutedUntil: null,
      isPermanentBan: false,
    };
  }

  const [blockRows, sanctionRows] = await Promise.all([
    db
      .select({
        blockerCharacterId: chatUserBlocks.blockerCharacterId,
        blockedCharacterId: chatUserBlocks.blockedCharacterId,
      })
      .from(chatUserBlocks)
      .where(inArray(chatUserBlocks.blockerCharacterId, uniqueIds))
      .limit(uniqueIds.length * MAX_BLOCKED_USERS_PER_CHARACTER),
    db
      .select({
        characterId: chatSanctions.characterId,
        mutedUntil: chatSanctions.mutedUntil,
        isPermanentBan: chatSanctions.isPermanentBan,
      })
      .from(chatSanctions)
      .where(inArray(chatSanctions.characterId, uniqueIds))
      .limit(uniqueIds.length),
  ]);

  for (const row of blockRows) {
    const entry = policies[row.blockerCharacterId];
    if (!entry) continue;
    if (entry.blockedCharacterIds.length < MAX_BLOCKED_USERS_PER_CHARACTER) {
      entry.blockedCharacterIds.push(row.blockedCharacterId);
    }
  }

  for (const row of sanctionRows) {
    const entry = policies[row.characterId];
    if (!entry) continue;
    entry.mutedUntil =
      row.mutedUntil !== null && row.mutedUntil > nowMs ? row.mutedUntil : null;
    entry.isPermanentBan = Boolean(row.isPermanentBan);
  }

  return policies;
}

export async function getCharacterChatStatus(
  characterId: string,
  characterLevel: number,
  userEmail: string | null | undefined,
  nowMs = Date.now(),
): Promise<CharacterChatStatus> {
  const [sanctionRows, hasActivity] = await Promise.all([
    db
      .select()
      .from(chatSanctions)
      .where(eq(chatSanctions.characterId, characterId))
      .limit(1),
    characterLevel >= 2
      ? Promise.resolve(true)
      : Promise.all([
          db
            .select({ id: lessonProgress.id })
            .from(lessonProgress)
            .where(eq(lessonProgress.characterId, characterId))
            .limit(1),
          db
            .select({ id: adventureLogs.id })
            .from(adventureLogs)
            .where(eq(adventureLogs.characterId, characterId))
            .limit(1),
          db
            .select({ id: srsCards.id })
            .from(srsCards)
            .where(eq(srsCards.characterId, characterId))
            .limit(1),
          db
            .select({ id: learningHistory.id })
            .from(learningHistory)
            .where(eq(learningHistory.characterId, characterId))
            .limit(1),
        ]).then((results) => results.some((rows) => rows.length > 0)),
  ]);

  const sanction = sanctionRows[0];
  const rawMutedUntil = sanction?.mutedUntil ?? null;
  const mutedUntil =
    rawMutedUntil !== null && rawMutedUntil > nowMs ? rawMutedUntil : null;

  return {
    canGlobalChat: hasActivity,
    isModerator: isChatModeratorEmail(
      userEmail,
      process.env.CHAT_MODERATOR_EMAILS,
    ),
    isPermanentBan: Boolean(sanction?.isPermanentBan),
    mutedUntil,
    strikeCount: sanction?.strikeCount ?? 0,
    lastReason: sanction?.lastReason ?? null,
  };
}

export async function listBlockedCharacters(
  blockerCharacterId: string,
): Promise<BlockedCharacterDTO[]> {
  return db
    .select({
      characterId: characters.id,
      name: characters.name,
      gender: characters.gender,
      level: characters.level,
      blockedAt: chatUserBlocks.createdAt,
    })
    .from(chatUserBlocks)
    .innerJoin(characters, eq(chatUserBlocks.blockedCharacterId, characters.id))
    .where(eq(chatUserBlocks.blockerCharacterId, blockerCharacterId))
    .orderBy(desc(chatUserBlocks.createdAt))
    .limit(MAX_BLOCKED_USERS_PER_CHARACTER);
}

export type BlockCharacterResult =
  | { ok: true; targetCharacterId: string }
  | { ok: false; reason: "self" | "not_found" | "limit_reached" };

export async function blockCharacter(
  blockerCharacterId: string,
  targetCharacterId: string,
  nowMs = Date.now(),
): Promise<BlockCharacterResult> {
  if (blockerCharacterId === targetCharacterId) {
    return { ok: false, reason: "self" };
  }

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: characters.id })
      .from(characters)
      .where(eq(characters.id, targetCharacterId))
      .limit(1);

    if (!target) {
      return { ok: false, reason: "not_found" };
    }

    const [existing] = await tx
      .select({ id: chatUserBlocks.id })
      .from(chatUserBlocks)
      .where(
        and(
          eq(chatUserBlocks.blockerCharacterId, blockerCharacterId),
          eq(chatUserBlocks.blockedCharacterId, targetCharacterId),
        ),
      )
      .limit(1);

    if (existing) {
      return { ok: true, targetCharacterId };
    }

    const [totalRow] = await tx
      .select({ total: count() })
      .from(chatUserBlocks)
      .where(eq(chatUserBlocks.blockerCharacterId, blockerCharacterId));

    if ((totalRow?.total ?? 0) >= MAX_BLOCKED_USERS_PER_CHARACTER) {
      return { ok: false, reason: "limit_reached" };
    }

    await tx
      .insert(chatUserBlocks)
      .values({
        id: `cblk-${randomUUID()}`,
        blockerCharacterId,
        blockedCharacterId: targetCharacterId,
        createdAt: nowMs,
      })
      .onConflictDoNothing();

    return { ok: true, targetCharacterId };
  });
}

export async function unblockCharacter(
  blockerCharacterId: string,
  targetCharacterId: string,
): Promise<void> {
  await db
    .delete(chatUserBlocks)
    .where(
      and(
        eq(chatUserBlocks.blockerCharacterId, blockerCharacterId),
        eq(chatUserBlocks.blockedCharacterId, targetCharacterId),
      ),
    );
}

export async function applyAutoChatSanction(params: {
  characterId: string;
  kind: "auto_spam" | "community_report";
  reason: string;
  durationMsOverride?: number;
  nowMs?: number;
}): Promise<{ ok: true; sanction: ChatSanctionDTO } | { ok: false }> {
  const nowMs = params.nowMs ?? Date.now();
  const cleanReason = params.reason.trim().slice(0, 240);

  return db.transaction(async (tx) => {
    const [charRow] = await tx
      .select({ id: characters.id })
      .from(characters)
      .where(eq(characters.id, params.characterId))
      .limit(1);

    if (!charRow) return { ok: false };

    const [existing] = await tx
      .select()
      .from(chatSanctions)
      .where(eq(chatSanctions.characterId, params.characterId))
      .limit(1);

    let nextStrike: number;
    let durationMs: number;
    let updatedByEmail: string;

    if (params.kind === "auto_spam") {
      const isCurrentlyMuted =
        existing?.mutedUntil !== null &&
        existing?.mutedUntil !== undefined &&
        existing.mutedUntil > nowMs;
      const shouldResetStrikes =
        Boolean(existing) &&
        !existing?.isPermanentBan &&
        !isCurrentlyMuted &&
        nowMs - (existing?.updatedAt ?? 0) >
          CHAT_MODERATION_CONFIG.global.strikeResetWindowMs;
      const baseStrike = shouldResetStrikes ? 0 : (existing?.strikeCount ?? 0);
      nextStrike = baseStrike + 1;
      durationMs = calculateGlobalMuteDurationMs(nextStrike);
      updatedByEmail = "system:auto-spam";
    } else {
      nextStrike = (existing?.strikeCount ?? 0) + 1;
      durationMs = Math.max(
        60_000,
        Math.min(
          86_400_000,
          params.durationMsOverride ??
            CHAT_MODERATION_CONFIG.global.reportMuteDurationMs,
        ),
      );
      updatedByEmail = "system:community-report";
    }

    const nextMutedUntil = Math.max(
      existing?.mutedUntil ?? 0,
      nowMs + durationMs,
    );
    const isPermanentBan = Boolean(existing?.isPermanentBan);

    const record: ChatSanctionDTO = {
      characterId: params.characterId,
      strikeCount: nextStrike,
      mutedUntil: isPermanentBan ? null : nextMutedUntil,
      isPermanentBan,
      lastReason: cleanReason,
      updatedByEmail,
      updatedAt: nowMs,
    };

    await tx
      .insert(chatSanctions)
      .values(record)
      .onConflictDoUpdate({
        target: chatSanctions.characterId,
        set: {
          strikeCount: record.strikeCount,
          mutedUntil: record.mutedUntil,
          isPermanentBan: record.isPermanentBan,
          lastReason: record.lastReason,
          updatedByEmail: record.updatedByEmail,
          updatedAt: record.updatedAt,
        },
      });

    return { ok: true, sanction: record };
  });
}

export async function applyModeratorChatSanction(params: {
  targetCharacterId: string;
  action: "mute" | "ban" | "unmute";
  durationMinutes?: number;
  reason: string;
  moderatorEmail: string;
  nowMs?: number;
}): Promise<{ ok: true; sanction: ChatSanctionDTO } | { ok: false }> {
  const nowMs = params.nowMs ?? Date.now();
  const cleanReason = params.reason.trim().slice(0, 240);
  const cleanModEmail = params.moderatorEmail
    .trim()
    .toLowerCase()
    .slice(0, 160);

  return db.transaction(async (tx) => {
    const [charRow] = await tx
      .select({ id: characters.id })
      .from(characters)
      .where(eq(characters.id, params.targetCharacterId))
      .limit(1);

    if (!charRow) return { ok: false };

    const [existing] = await tx
      .select()
      .from(chatSanctions)
      .where(eq(chatSanctions.characterId, params.targetCharacterId))
      .limit(1);

    let strikeCount = existing?.strikeCount ?? 0;
    let mutedUntil: number | null = null;
    let isPermanentBan = false;

    if (params.action === "unmute") {
      strikeCount = 0;
      mutedUntil = null;
      isPermanentBan = false;
    } else if (params.action === "mute") {
      const clampedMinutes = Math.max(
        1,
        Math.min(43_200, Math.floor(params.durationMinutes ?? 15)),
      );
      strikeCount += 1;
      mutedUntil = nowMs + clampedMinutes * 60_000;
      isPermanentBan = false;
    } else {
      strikeCount += 1;
      mutedUntil = null;
      isPermanentBan = true;
    }

    const record: ChatSanctionDTO = {
      characterId: params.targetCharacterId,
      strikeCount,
      mutedUntil,
      isPermanentBan,
      lastReason: cleanReason,
      updatedByEmail: cleanModEmail,
      updatedAt: nowMs,
    };

    await tx
      .insert(chatSanctions)
      .values(record)
      .onConflictDoUpdate({
        target: chatSanctions.characterId,
        set: {
          strikeCount: record.strikeCount,
          mutedUntil: record.mutedUntil,
          isPermanentBan: record.isPermanentBan,
          lastReason: record.lastReason,
          updatedByEmail: record.updatedByEmail,
          updatedAt: record.updatedAt,
        },
      });

    return { ok: true, sanction: record };
  });
}
