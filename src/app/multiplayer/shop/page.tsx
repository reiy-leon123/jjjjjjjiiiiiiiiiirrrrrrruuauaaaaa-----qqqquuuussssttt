import { HonorShopClient } from "@/components/multiplayer/HonorShopClient";
import { requireCharacterPage } from "@/lib/character-service";
import {
  getCharacterMultiplayerSummary,
  getHonorShopCatalog,
} from "@/lib/mp-service";

export const dynamic = "force-dynamic";

export default async function HonorShopPage() {
  const { character } = await requireCharacterPage();
  const [catalog, summary] = await Promise.all([
    getHonorShopCatalog(character.id),
    getCharacterMultiplayerSummary(character.id),
  ]);

  return (
    <HonorShopClient
      character={{
        id: character.id,
        name: character.name,
        heroId: character.heroId,
        gender: character.gender,
        level: character.level,
      }}
      initialCatalog={catalog}
      initialCosmetics={summary.cosmetics}
    />
  );
}
