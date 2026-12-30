import { z } from "zod";
import { JLPT_LEVELS } from "@/db/schema";
import { apiError, noStoreJson, toApiErrorResponse } from "@/lib/api-response";
import { INTERNAL_MP_MAX_BYTES, readBoundedTextBody } from "@/lib/http-body";
import { requireInternalMultiplayerHmac } from "@/lib/mp-internal-guard";
import {
  COOP_CATEGORIES,
  selectMultiplayerQuestions,
} from "@/lib/mp-questions";

const questionsRequestSchema = z
  .object({
    jlptLevel: z.enum(JLPT_LEVELS),
    category: z.enum(COOP_CATEGORIES).default("mixed"),
    count: z.number().int().min(1).max(20).default(12),
    difficulty: z.enum(["normal", "hard", "extreme"]).default("normal"),
    progressive: z.boolean().default(false),
    customLessonIds: z
      .array(z.string().min(1).max(80))
      .min(5)
      .max(400)
      .optional(),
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

  const parsed = questionsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Parameter permintaan soal tidak valid.",
    );
  }

  const items = await selectMultiplayerQuestions({
    jlptLevel: parsed.data.jlptLevel,
    category: parsed.data.category,
    count: parsed.data.count,
    difficulty: parsed.data.difficulty,
    progressive: parsed.data.progressive,
    customLessonIds: parsed.data.customLessonIds,
  });

  return noStoreJson({ questions: items });
}
