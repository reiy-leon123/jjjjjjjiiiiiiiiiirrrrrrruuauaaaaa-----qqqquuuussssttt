import { notFound } from "next/navigation";
import { VersusArenaClient } from "@/components/multiplayer/VersusArenaClient";
import { requireCharacterPage } from "@/lib/character-service";
import { getCharacterMultiplayerSummary } from "@/lib/mp-service";

export const dynamic = "force-dynamic";

const ROOM_CODE_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;

interface VersusRoomPageProps {
  params: Promise<{ code: string }>;
}

export default async function VersusRoomPage({ params }: VersusRoomPageProps) {
  const { character } = await requireCharacterPage();
  const { code: rawCode } = await params;
  const code = rawCode.trim().toUpperCase();

  if (!ROOM_CODE_RE.test(code)) {
    notFound();
  }

  const summary = await getCharacterMultiplayerSummary(character.id);
  const wsUrl = (process.env.NEXT_PUBLIC_MP_WS_URL ?? "").trim() || null;

  return (
    <VersusArenaClient
      code={code}
      character={{
        id: character.id,
        name: character.name,
        heroId: character.heroId,
        gender: character.gender,
        level: character.level,
      }}
      unlockedEmotePacks={summary.cosmetics.unlockedEmotePacks}
      wsUrl={wsUrl}
    />
  );
}
