import { z } from "zod";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import {
  blockCharacter,
  listBlockedCharacters,
  MAX_BLOCKED_USERS_PER_CHARACTER,
  unblockCharacter,
} from "@/lib/chat-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";

const blockTargetSchema = z
  .object({
    targetCharacterId: z.string().trim().min(1).max(120),
  })
  .strict();

export async function GET(request: Request) {
  const authResult = await requireOwnedCharacter(request);
  if (!authResult.ok) return authResult.response;

  const blockedCharacters = await listBlockedCharacters(
    authResult.character.id,
  );
  return noStoreJson({ blockedCharacters });
}

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const authResult = await requireOwnedCharacter(request);
  if (!authResult.ok) return authResult.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.chatBlocks,
    subject: authResult.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request, 4_096);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = blockTargetSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "ID karakter target tidak valid.");
  }

  const result = await blockCharacter(
    authResult.character.id,
    parsed.data.targetCharacterId,
  );

  if (!result.ok) {
    if (result.reason === "self") {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Tidak dapat memblokir karakter sendiri.",
      );
    }
    if (result.reason === "not_found") {
      return apiError(404, "NOT_FOUND", "Karakter target tidak ditemukan.");
    }
    return apiError(
      409,
      "CONFLICT",
      `Daftar blokir sudah mencapai batas maksimal ${MAX_BLOCKED_USERS_PER_CHARACTER} pemain.`,
    );
  }

  return noStoreJson(
    { ok: true, targetCharacterId: result.targetCharacterId },
    201,
  );
}

export async function DELETE(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const authResult = await requireOwnedCharacter(request);
  if (!authResult.ok) return authResult.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.chatBlocks,
    subject: authResult.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request, 4_096);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = blockTargetSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "ID karakter target tidak valid.");
  }

  await unblockCharacter(
    authResult.character.id,
    parsed.data.targetCharacterId,
  );

  return noStoreJson({
    ok: true,
    targetCharacterId: parsed.data.targetCharacterId,
  });
}
