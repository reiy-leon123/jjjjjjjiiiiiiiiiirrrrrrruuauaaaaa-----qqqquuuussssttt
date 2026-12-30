import { z } from "zod";
import { apiError, noStoreJson, toApiErrorResponse } from "@/lib/api-response";
import { isChatModeratorEmail } from "@/lib/chat-moderation";
import {
  applyAutoChatSanction,
  applyModeratorChatSanction,
} from "@/lib/chat-service";
import { INTERNAL_MP_MAX_BYTES, readBoundedTextBody } from "@/lib/http-body";
import { requireInternalMultiplayerHmac } from "@/lib/mp-internal-guard";

const chatSanctionSchema = z
  .object({
    characterId: z.string().trim().min(1).max(120),
    kind: z.enum(["auto_spam", "community_report", "moderator"]),
    action: z.enum(["mute", "ban", "unmute"]).optional(),
    durationMs: z
      .number()
      .int()
      .min(60_000)
      .max(30 * 24 * 60 * 60_000)
      .optional(),
    reason: z.string().trim().min(2).max(240),
    moderatorEmail: z.string().trim().email().max(160).optional(),
  })
  .strict();

export async function POST(request: Request) {
  let rawBody: string;
  try {
    rawBody = await readBoundedTextBody(request, INTERNAL_MP_MAX_BYTES);
  } catch (error) {
    return toApiErrorResponse(error);
  }

  const guard = requireInternalMultiplayerHmac(request, rawBody);
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return apiError(400, "VALIDATION_ERROR", "Format JSON tidak valid.");
  }

  const parsed = chatSanctionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Payload sanksi chat tidak valid.",
    );
  }

  if (parsed.data.kind === "moderator") {
    if (!parsed.data.action) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Aksi moderator wajib diisi untuk sanksi manual.",
      );
    }
    if (
      !isChatModeratorEmail(
        parsed.data.moderatorEmail,
        process.env.CHAT_MODERATOR_EMAILS,
      )
    ) {
      return apiError(
        403,
        "FORBIDDEN",
        "Email moderator tidak terdaftar pada konfigurasi server.",
      );
    }

    const outcome = await applyModeratorChatSanction({
      targetCharacterId: parsed.data.characterId,
      action: parsed.data.action,
      durationMinutes: parsed.data.durationMs
        ? Math.ceil(parsed.data.durationMs / 60_000)
        : undefined,
      reason: parsed.data.reason,
      moderatorEmail: parsed.data.moderatorEmail as string,
    });

    if (!outcome.ok) {
      return apiError(404, "NOT_FOUND", "Karakter target tidak ditemukan.");
    }

    return noStoreJson({ ok: true, sanction: outcome.sanction });
  }

  const outcome = await applyAutoChatSanction({
    characterId: parsed.data.characterId,
    kind: parsed.data.kind,
    reason: parsed.data.reason,
    durationMsOverride: parsed.data.durationMs,
  });

  if (!outcome.ok) {
    return apiError(404, "NOT_FOUND", "Karakter target tidak ditemukan.");
  }

  return noStoreJson({ ok: true, sanction: outcome.sanction });
}
