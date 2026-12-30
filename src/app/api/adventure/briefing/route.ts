import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, stageProgress } from "@/db";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getHighestUnlockedStage } from "@/lib/combat";
import { getStageBriefingData } from "@/lib/stage-curriculum";
import { briefingQuerySchema } from "@/lib/validators";

function parseOptionalInt(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const num = Number.parseInt(raw, 10);
  return Number.isFinite(num) ? num : undefined;
}

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const parsed = briefingQuerySchema.safeParse({
    jlptLevel: (searchParams.get("jlptLevel") ?? "").trim().toUpperCase(),
    stage: parseOptionalInt(searchParams.get("stage")),
  });

  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Parameter briefing stage tidak valid.",
    );
  }

  const { jlptLevel, stage: requestedStage } = parsed.data;
  const [stageRow] = await db
    .select()
    .from(stageProgress)
    .where(
      and(
        eq(stageProgress.characterId, auth.character.id),
        eq(stageProgress.jlptLevel, jlptLevel),
      ),
    )
    .limit(1);

  const currentStage = stageRow?.currentStage ?? 1;
  const highestUnlockedStage = Math.max(
    currentStage,
    getHighestUnlockedStage(stageRow?.highestCheckpoint ?? 0),
  );
  const targetStage = requestedStage ?? currentStage;

  if (targetStage > highestUnlockedStage) {
    return apiError(
      403,
      "FORBIDDEN",
      `Stage ${targetStage} belum terbuka. Selesaikan Stage ${highestUnlockedStage} terlebih dahulu.`,
    );
  }

  const briefing = await getStageBriefingData({
    characterId: auth.character.id,
    jlptLevel,
    stage: targetStage,
    highestUnlockedStage,
  });

  return NextResponse.json({ briefing });
}
