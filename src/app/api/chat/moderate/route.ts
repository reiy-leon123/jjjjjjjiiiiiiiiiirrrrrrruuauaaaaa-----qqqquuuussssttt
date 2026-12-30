import { z } from "zod";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { isChatModeratorEmail } from "@/lib/chat-moderation";
import { applyModeratorChatSanction } from "@/lib/chat-service";
import {
  resolveMultiplayerSecret,
  signInternalMultiplayerPayload,
} from "@/lib/mp-internal-guard";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";

const moderateRequestSchema = z
  .object({
    targetCharacterId: z.string().trim().min(1).max(120),
    action: z.enum(["mute", "ban", "unmute"]),
    durationMinutes: z.number().int().min(1).max(43_200).optional(),
    reason: z.string().trim().min(3).max(240),
  })
  .strict();

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const authResult = await requireOwnedCharacter(request);
  if (!authResult.ok) return authResult.response;

  if (
    !isChatModeratorEmail(
      authResult.user.email,
      process.env.CHAT_MODERATOR_EMAILS,
    )
  ) {
    return apiError(
      403,
      "FORBIDDEN",
      "Aksi ini hanya tersedia untuk moderator chat.",
    );
  }

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.chatModerate,
    subject: authResult.user.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request, 4_096);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = moderateRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Payload moderasi chat tidak valid.",
    );
  }

  if (
    parsed.data.targetCharacterId === authResult.character.id &&
    parsed.data.action !== "unmute"
  ) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Moderator tidak dapat membisukan atau memblokir karakter sendiri.",
    );
  }

  const outcome = await applyModeratorChatSanction({
    targetCharacterId: parsed.data.targetCharacterId,
    action: parsed.data.action,
    durationMinutes: parsed.data.durationMinutes,
    reason: parsed.data.reason,
    moderatorEmail: authResult.user.email,
  });

  if (!outcome.ok) {
    return apiError(404, "NOT_FOUND", "Karakter target tidak ditemukan.");
  }

  const mpWsUrl = (process.env.NEXT_PUBLIC_MP_WS_URL ?? "").trim();
  const secret = resolveMultiplayerSecret();
  if (mpWsUrl && secret) {
    const mpBase = mpWsUrl
      .replace(/^wss:\/\//i, "https://")
      .replace(/^ws:\/\//i, "http://")
      .replace(/\/+$/, "");
    const rawBody = JSON.stringify({
      characterId: parsed.data.targetCharacterId,
      action: parsed.data.action,
      mutedUntil: outcome.sanction.mutedUntil,
      isChatBanned: outcome.sanction.isPermanentBan,
      reason: outcome.sanction.lastReason,
    });
    const ts = Date.now();
    const signature = signInternalMultiplayerPayload(ts, rawBody, secret);
    try {
      const syncRes = await fetch(`${mpBase}/internal/global-chat/sanction`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-MP-Timestamp": String(ts),
          "X-MP-Signature": signature,
        },
        body: rawBody,
        signal: AbortSignal.timeout(4_000),
      });
      if (!syncRes.ok) {
        console.error(
          `[chat-moderate] Gagal sinkronisasi sanksi realtime (${syncRes.status}).`,
        );
      }
    } catch (error) {
      console.error(
        "[chat-moderate] Koneksi sinkronisasi sanksi realtime gagal:",
        error,
      );
    }
  }

  return noStoreJson({ ok: true, sanction: outcome.sanction });
}
