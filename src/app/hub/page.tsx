import { HubClient } from "@/components/hub/HubClient";
import {
  getHubProgressBundle,
  requireCharacterPage,
} from "@/lib/character-service";

export default async function HubPage() {
  const { session, character } = await requireCharacterPage();
  const bundle = await getHubProgressBundle(character.id);

  return (
    <HubClient
      userEmail={session.user.email}
      character={character}
      stageProgress={bundle.stageProgress}
      dojoSummary={bundle.dojoSummary}
      saveSlotCount={bundle.saveSlotCount}
      adventureLogCount={bundle.adventureLogCount}
    />
  );
}
