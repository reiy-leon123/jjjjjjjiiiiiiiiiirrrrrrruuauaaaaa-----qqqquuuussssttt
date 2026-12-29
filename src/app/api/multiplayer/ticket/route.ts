import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getCharacterMultiplayerSummary } from "@/lib/mp-service";
import { signMultiplayerTicket } from "@/lib/mp-ticket";
import { assertSameOriginMutation } from "@/lib/origin-guard";

const ticketRequestSchema = z.object({}).strict();

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const authResult = await requireOwnedCharacter(request);
  if (!authResult.ok) return authResult.response;

  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return apiError(400, "VALIDATION_ERROR", "Format JSON tidak valid.");
    }
    const validated = ticketRequestSchema.safeParse(parsedJson);
    if (!validated.success) {
      return apiError(400, "VALIDATION_ERROR", "Payload tidak diizinkan.");
    }
  }

  const { user, character } = authResult;
  const summary = await getCharacterMultiplayerSummary(character.id);
  const signed = signMultiplayerTicket({
    userId: user.id,
    characterId: character.id,
    name: character.name,
    gender: character.gender,
    level: character.level,
    weaponBonus: summary.weaponBonus,
    cosmetics: summary.cosmetics,
    consumables: summary.consumables,
    mmrByJlpt: summary.mmrByJlpt,
  });

  if (!signed) {
    return apiError(
      500,
      "INTERNAL_ERROR",
      "Layanan multiplayer belum dikonfigurasi pada server.",
    );
  }

  const wsUrl = (process.env.NEXT_PUBLIC_MP_WS_URL ?? "").trim() || null;

  return NextResponse.json({
    ticket: signed.ticket,
    expiresAt: signed.expiresAt,
    wsUrl,
    summary,
  });
}
