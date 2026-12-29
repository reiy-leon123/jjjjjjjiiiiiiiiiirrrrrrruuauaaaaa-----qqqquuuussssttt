import { NextResponse } from "next/server";
import { z } from "zod";
import { JLPT_LEVELS } from "@/db/schema";
import { apiError } from "@/lib/api-response";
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
  const rawBody = await request.text();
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
  return NextResponse.json(result);
}
