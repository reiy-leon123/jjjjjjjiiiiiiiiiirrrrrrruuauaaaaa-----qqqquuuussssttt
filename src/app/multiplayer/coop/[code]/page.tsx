import { notFound } from "next/navigation";
import { CoopArenaClient } from "@/components/multiplayer/CoopArenaClient";
import { requireCharacterPage } from "@/lib/character-service";
import { getWeeklyRaidBoss } from "@/lib/mp-raid-rotation";
import { getCharacterMultiplayerSummary } from "@/lib/mp-service";

export const dynamic = "force-dynamic";

const ROOM_CODE_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;

interface CoopRoomPageProps {
  params: Promise<{ code: string }>;
}

export default async function CoopRoomPage({ params }: CoopRoomPageProps) {
  const { character } = await requireCharacterPage();
  const { code: rawCode } = await params;
  const code = rawCode.trim().toUpperCase();

  if (!ROOM_CODE_RE.test(code)) {
    notFound();
  }

  const [summary, weeklyBoss] = await Promise.all([
    getCharacterMultiplayerSummary(character.id),
    Promise.resolve(getWeeklyRaidBoss()),
  ]);
  const wsUrl = (process.env.NEXT_PUBLIC_MP_WS_URL ?? "").trim() || null;

  return (
    <CoopArenaClient
      code={code}
      character={{
        id: character.id,
        name: character.name,
        heroId: character.heroId,
        gender: character.gender,
        level: character.level,
      }}
      unlockedEmotePacks={summary.cosmetics.unlockedEmotePacks}
      weeklyBoss={weeklyBoss}
      wsUrl={wsUrl}
    />
  );
}
