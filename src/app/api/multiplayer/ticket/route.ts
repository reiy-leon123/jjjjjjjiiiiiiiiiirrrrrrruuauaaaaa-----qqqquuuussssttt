import { z } from "zod";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getCharacterChatStatus } from "@/lib/chat-service";
import { getCharacterMultiplayerSummary } from "@/lib/mp-service";
import { signMultiplayerTicket } from "@/lib/mp-ticket";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";

const ticketRequestSchema = z.object({}).strict();

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const authResult = await requireOwnedCharacter(request);
  if (!authResult.ok) return authResult.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.mpTicket,
    subject: authResult.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request, 4_096, {
    allowEmpty: true,
  });
  if (!bodyResult.ok) return bodyResult.response;

  const validated = ticketRequestSchema.safeParse(bodyResult.data);
  if (!validated.success) {
    return apiError(400, "VALIDATION_ERROR", "Payload tidak diizinkan.");
  }

  const { user, character } = authResult;
  const [summary, chatStatus] = await Promise.all([
    getCharacterMultiplayerSummary(character.id),
    getCharacterChatStatus(character.id, character.level, user.email),
  ]);
  const signed = signMultiplayerTicket({
    userId: user.id,
    characterId: character.id,
    name: character.name,
    heroId: character.heroId,
    gender: character.gender,
    level: character.level,
    weaponBonus: summary.weaponBonus,
    cosmetics: summary.cosmetics,
    consumables: summary.consumables,
    mmrByJlpt: summary.mmrByJlpt,
    chat: {
      canGlobalChat: chatStatus.canGlobalChat,
      isModerator: chatStatus.isModerator,
      mutedUntil: chatStatus.mutedUntil,
      isChatBanned: chatStatus.isPermanentBan,
    },
  });

  if (!signed) {
    return apiError(
      500,
      "INTERNAL_ERROR",
      "Layanan multiplayer belum dikonfigurasi pada server.",
    );
  }

  const wsUrl = (process.env.NEXT_PUBLIC_MP_WS_URL ?? "").trim() || null;

  return noStoreJson({
    ticket: signed.ticket,
    expiresAt: signed.expiresAt,
    wsUrl,
    summary,
    chatStatus,
  });
}
