import { z } from "zod";
import { JLPT_LEVELS, MULTIPLAYER_MODES, STUDY_MODES } from "@/db/schema";
import { apiError, noStoreJson, toApiErrorResponse } from "@/lib/api-response";
import { INTERNAL_MP_MAX_BYTES, readBoundedTextBody } from "@/lib/http-body";
import { requireInternalMultiplayerHmac } from "@/lib/mp-internal-guard";
import { finalizeMultiplayerMatch } from "@/lib/mp-service";

const verifiedMistakeSchema = z
  .object({
    cardKey: z.string().min(1).max(160),
    sourceType: z.enum(["question", "lesson"]),
    sourceId: z.string().min(1).max(120),
    direction: z.enum(STUDY_MODES),
    jlptLevel: z.enum(JLPT_LEVELS),
    prompt: z.string().min(1).max(400),
    subPrompt: z.string().max(400).nullable(),
    revealedAnswerText: z.string().min(1).max(300),
    explanation: z.string().max(600),
  })
  .strict();

const participantSchema = z
  .object({
    characterId: z.string().min(1).max(120),
    won: z.boolean(),
    draw: z.boolean().optional(),
    correctCount: z.number().int().min(0).max(50),
    wrongCount: z.number().int().min(0).max(50),
    totalDamage: z.number().int().min(0).max(100_000).optional(),
    hasMvpAward: z.boolean().optional(),
    mvpLabel: z.string().max(80).nullable().optional(),
    isShadowOpponent: z.boolean().optional(),
    isWalkover: z.boolean().optional(),
    opponentMmr: z.number().int().min(0).max(10_000).optional(),
    suspiciousSpeedFlag: z.boolean().optional(),
    usedConsumables: z
      .object({
        onigiri: z.number().int().min(0).max(2).optional(),
        timeScroll: z.number().int().min(0).max(2).optional(),
      })
      .strict()
      .optional(),
    mistakes: z.array(verifiedMistakeSchema).max(25).optional(),
    roundTimings: z
      .array(
        z
          .object({
            correct: z.boolean(),
            answerMs: z.number().int().min(0).max(60_000),
          })
          .strict(),
      )
      .max(20)
      .optional(),
  })
  .strict();

const finalizeRequestSchema = z
  .object({
    matchId: z.string().min(4).max(120),
    mode: z.enum(MULTIPLAYER_MODES),
    jlptLevel: z.enum(JLPT_LEVELS),
    difficulty: z.enum(["normal", "hard", "extreme"]).optional(),
    roundsPlayed: z.number().int().min(0).max(25),
    isPracticeSubset: z.boolean().optional(),
    participants: z.array(participantSchema).min(1).max(4),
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

  const parsed = finalizeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Payload finalisasi pertandingan tidak valid.",
    );
  }

  const outcome = await finalizeMultiplayerMatch(parsed.data);
  return noStoreJson(outcome);
}
