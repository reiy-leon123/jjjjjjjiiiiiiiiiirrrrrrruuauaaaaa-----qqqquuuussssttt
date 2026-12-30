import { z } from "zod";
import { apiError, noStoreJson, toApiErrorResponse } from "@/lib/api-response";
import { getVoicePoliciesForCharacters } from "@/lib/chat-service";
import { INTERNAL_MP_MAX_BYTES, readBoundedTextBody } from "@/lib/http-body";
import { requireInternalMultiplayerHmac } from "@/lib/mp-internal-guard";

const voicePolicyRequestSchema = z
  .object({
    characterIds: z.array(z.string().trim().min(1).max(120)).min(1).max(8),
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

  const parsed = voicePolicyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Parameter permintaan kebijakan voice tidak valid.",
    );
  }

  const policies = await getVoicePoliciesForCharacters(
    parsed.data.characterIds,
  );
  return noStoreJson({ ok: true, policies });
}
