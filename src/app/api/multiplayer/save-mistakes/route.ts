import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { saveMatchMistakesToFsrs } from "@/lib/mp-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";

const saveMistakesSchema = z
  .object({
    matchId: z.string().trim().min(4).max(120),
  })
  .strict();

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const authResult = await requireOwnedCharacter(request);
  if (!authResult.ok) return authResult.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "Format JSON tidak valid.");
  }

  const parsed = saveMistakesSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "ID pertandingan tidak valid.");
  }

  const result = await saveMatchMistakesToFsrs(
    authResult.character.id,
    parsed.data.matchId,
  );

  if (!result.ok) {
    return apiError(
      404,
      "NOT_FOUND",
      "Catatan pertandingan tidak ditemukan untuk karakter ini.",
    );
  }

  return NextResponse.json({
    matchId: result.matchId,
    savedCount: result.savedCount,
  });
}
