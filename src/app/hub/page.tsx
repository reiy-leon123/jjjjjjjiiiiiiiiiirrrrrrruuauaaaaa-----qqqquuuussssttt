import { HubClient } from "@/components/hub/HubClient";
import {
  getHubProgressBundle,
  requireCharacterPage,
} from "@/lib/character-service";
import { getEquippedBonuses } from "@/lib/shop-service";

export default async function HubPage() {
  const { session, character } = await requireCharacterPage();
  const [bundle, bonuses] = await Promise.all([
    getHubProgressBundle(character.id),
    getEquippedBonuses(character.id),
  ]);

  return (
    <HubClient
      userEmail={session.user.email}
      character={character}
      stageProgress={bundle.stageProgress}
      dojoSummary={bundle.dojoSummary}
      saveSlotCount={bundle.saveSlotCount}
      adventureLogCount={bundle.adventureLogCount}
      bonuses={bonuses}
    />
  );
}
