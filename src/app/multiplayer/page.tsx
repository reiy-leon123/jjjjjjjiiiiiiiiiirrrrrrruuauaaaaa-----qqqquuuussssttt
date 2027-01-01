import { MultiplayerHubClient } from "@/components/multiplayer/MultiplayerHubClient";
import { requireCharacterPage } from "@/lib/character-service";
import { getWeeklyRaidBoss } from "@/lib/mp-raid-rotation";
import { getCharacterMultiplayerSummary } from "@/lib/mp-service";

export const dynamic = "force-dynamic";

interface MultiplayerPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function MultiplayerPage({
  searchParams,
}: MultiplayerPageProps) {
  const { character } = await requireCharacterPage();
  const [{ tab }, summary, weeklyBoss] = await Promise.all([
    searchParams,
    getCharacterMultiplayerSummary(character.id),
    Promise.resolve(getWeeklyRaidBoss()),
  ]);
  const wsUrl = (process.env.NEXT_PUBLIC_MP_WS_URL ?? "").trim() || null;

  return (
    <MultiplayerHubClient
      character={{
        id: character.id,
        name: character.name,
        heroId: character.heroId,
        gender: character.gender,
        level: character.level,
      }}
      summary={summary}
      weeklyBoss={weeklyBoss}
      wsUrl={wsUrl}
      initialTab={tab === "versus" ? "versus" : "coop"}
    />
  );
}
