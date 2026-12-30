import { z } from "zod";
import { JLPT_LEVELS } from "@/db/schema";
import { apiError, noStoreJson, toApiErrorResponse } from "@/lib/api-response";
import { INTERNAL_MP_MAX_BYTES, readBoundedTextBody } from "@/lib/http-body";
import { selectGhostOpponent } from "@/lib/mp-ghost";
import { requireInternalMultiplayerHmac } from "@/lib/mp-internal-guard";

const ghostRequestSchema = z
  .object({
    jlptLevel: z.enum(JLPT_LEVELS),
    mmr: z.number().int().min(0).max(10_000),
    excludeCharacterId: z.string().min(1).max(120),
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

  const parsed = ghostRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Parameter permintaan Shadow Opponent tidak valid.",
    );
  }

  const result = await selectGhostOpponent(parsed.data);
  return noStoreJson(result);
}
