import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { claimDailyMission } from "@/lib/goal-service";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { claimMissionSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.missionsClaim,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = claimMissionSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Payload klaim misi tidak valid.",
    );
  }

  const result = await claimDailyMission(
    auth.character.id,
    parsed.data.missionKey,
  );
  if (!result.ok) {
    return apiError(
      result.code === "ALREADY_CLAIMED" ? 409 : 400,
      result.code === "ALREADY_CLAIMED" ? "CONFLICT" : "VALIDATION_ERROR",
      result.message,
    );
  }

  return noStoreJson({
    claimed: true,
    missionKey: result.missionKey,
    rewardCoins: result.rewardCoins,
    coins: result.coins,
    dashboard: result.dashboard,
  });
}
