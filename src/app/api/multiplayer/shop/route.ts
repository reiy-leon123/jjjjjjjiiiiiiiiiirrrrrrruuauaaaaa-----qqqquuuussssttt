import { z } from "zod";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import {
  buyHonorShopItem,
  equipHonorCosmetic,
  getHonorShopCatalog,
} from "@/lib/mp-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";

const buySchema = z
  .object({
    itemId: z.string().min(1).max(100),
  })
  .strict();

const equipSchema = z
  .object({
    type: z.enum(["title", "frame", "aura"]),
    itemId: z.string().min(1).max(100).nullable(),
  })
  .strict();

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const catalog = await getHonorShopCatalog(auth.character.id);
  return noStoreJson(catalog);
}

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.shopBuy,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = buySchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "ID item tidak valid.");
  }

  const result = await buyHonorShopItem(auth.character.id, parsed.data.itemId);
  if (!result.ok) {
    return apiError(result.status, result.code, result.message);
  }

  return noStoreJson(result);
}

export async function PATCH(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = equipSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Permintaan pemasangan kosmetik tidak valid.",
    );
  }

  const result = await equipHonorCosmetic(auth.character.id, parsed.data);
  if (!result.ok) {
    return apiError(result.status, result.code, result.message);
  }

  return noStoreJson(result);
}
