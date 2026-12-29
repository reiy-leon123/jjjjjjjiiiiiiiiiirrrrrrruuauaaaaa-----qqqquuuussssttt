import { HubClient } from "@/components/hub/HubClient";
import {
  getHubProgressBundle,
  requireCharacterPage,
} from "@/lib/character-service";
import { getWeeklyRaidBoss } from "@/lib/mp-raid-rotation";
import { getCharacterMultiplayerSummary } from "@/lib/mp-service";
import { getEquippedBonuses } from "@/lib/shop-service";

export default async function HubPage() {
  const { session, character } = await requireCharacterPage();
  const [bundle, bonuses, mpSummary] = await Promise.all([
    getHubProgressBundle(character.id),
    getEquippedBonuses(character.id),
    getCharacterMultiplayerSummary(character.id),
  ]);
  const weeklyRaidBoss = getWeeklyRaidBoss();

  return (
    <HubClient
      userEmail={session.user.email}
      character={character}
      stageProgress={bundle.stageProgress}
      dojoSummary={bundle.dojoSummary}
      saveSlotCount={bundle.saveSlotCount}
      adventureLogCount={bundle.adventureLogCount}
      bonuses={bonuses}
      mpSummary={{
        honorTokens: mpSummary.honorTokens,
        rankName: mpSummary.highestRank.name,
        rankKanji: mpSummary.highestRank.kanji,
        rankBadgeClass: mpSummary.highestRank.badgeClass,
        weeklyBossName: weeklyRaidBoss.name,
        weeklyBossTitle: weeklyRaidBoss.title,
      }}
    />
  );
}
