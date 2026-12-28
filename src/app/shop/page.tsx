import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ShopClient } from "@/components/shop/ShopClient";
import { AudioToggle } from "@/components/ui/AudioToggle";
import { requireCharacterPage } from "@/lib/character-service";
import { getShopCatalogForCharacter } from "@/lib/shop-service";

export const dynamic = "force-dynamic";

export default async function ShopPage() {
  const { character } = await requireCharacterPage();
  const catalog = await getShopCatalogForCharacter(
    character.id,
    character.coins,
  );

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/hub"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-night-900 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Hub Utama</span>
        </Link>
        <AudioToggle />
      </div>

      <ShopClient
        characterName={character.name}
        baseAtk={character.atk}
        baseDef={character.def}
        initialCatalog={catalog}
      />
    </main>
  );
}
