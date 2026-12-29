import { MultiplayerHubClient } from "@/components/multiplayer/MultiplayerHubClient";
import { requireCharacterPage } from "@/lib/character-service";
import { getWeeklyRaidBoss } from "@/lib/mp-raid-rotation";
import { getCharacterMultiplayerSummary } from "@/lib/mp-service";

export const dynamic = "force-dynamic";

export default async function MultiplayerPage() {
  const { character } = await requireCharacterPage();
  const [summary, weeklyBoss] = await Promise.all([
    getCharacterMultiplayerSummary(character.id),
    Promise.resolve(getWeeklyRaidBoss()),
  ]);
  const wsUrl = (process.env.NEXT_PUBLIC_MP_WS_URL ?? "").trim() || null;

  return (
    <MultiplayerHubClient
      character={{
        id: character.id,
        name: character.name,
        gender: character.gender,
        level: character.level,
      }}
      summary={summary}
      weeklyBoss={weeklyBoss}
      wsUrl={wsUrl}
    />
  );
}
