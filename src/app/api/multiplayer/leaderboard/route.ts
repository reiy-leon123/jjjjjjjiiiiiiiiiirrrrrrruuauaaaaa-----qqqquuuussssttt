import { NextResponse } from "next/server";
import { z } from "zod";
import { JLPT_LEVELS } from "@/db/schema";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getMultiplayerLeaderboard } from "@/lib/mp-service";

const querySchema = z
  .object({
    jlpt: z.enum(JLPT_LEVELS).default("N5"),
    scope: z.enum(["weekly", "alltime"]).default("weekly"),
  })
  .strict();

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const rawInput: Record<string, string> = {};
  const jlptParam = searchParams.get("jlpt");
  const scopeParam = searchParams.get("scope");
  if (jlptParam !== null) rawInput.jlpt = jlptParam.toUpperCase();
  if (scopeParam !== null) rawInput.scope = scopeParam.toLowerCase();

  const parsed = querySchema.safeParse(rawInput);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Parameter filter leaderboard tidak valid.",
    );
  }

  const data = await getMultiplayerLeaderboard({
    jlptLevel: parsed.data.jlpt,
    scope: parsed.data.scope,
    characterId: auth.character.id,
  });

  return NextResponse.json(data);
}
