import { LeaderboardClient } from "@/components/multiplayer/LeaderboardClient";
import { requireCharacterPage } from "@/lib/character-service";
import {
  getCharacterMultiplayerSummary,
  getMultiplayerLeaderboard,
} from "@/lib/mp-service";

export const dynamic = "force-dynamic";

export default async function MultiplayerLeaderboardPage() {
  const { character } = await requireCharacterPage();
  const [initialData, summary] = await Promise.all([
    getMultiplayerLeaderboard({
      jlptLevel: "N5",
      scope: "weekly",
      characterId: character.id,
    }),
    getCharacterMultiplayerSummary(character.id),
  ]);

  return (
    <LeaderboardClient
      initialData={initialData}
      honorTokens={summary.honorTokens}
      characterId={character.id}
    />
  );
}
