import { Preview3DClient } from "@/components/preview3d/Preview3DClient";
import { requireAuthenticatedPage } from "@/lib/character-service";
import { listAvailable3DModels } from "@/lib/models-3d";

export default async function Preview3DPage() {
  await requireAuthenticatedPage();
  const models = listAvailable3DModels();

  return <Preview3DClient models={models} />;
}
