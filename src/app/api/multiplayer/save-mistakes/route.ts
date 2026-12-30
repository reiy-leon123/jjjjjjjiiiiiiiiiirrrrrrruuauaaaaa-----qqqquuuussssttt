import { z } from "zod";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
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

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = saveMistakesSchema.safeParse(bodyResult.data);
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

  return noStoreJson({
    matchId: result.matchId,
    savedCount: result.savedCount,
  });
}
