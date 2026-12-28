import { NextResponse } from "next/server";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getShopCatalogForCharacter } from "@/lib/shop-service";

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const catalog = await getShopCatalogForCharacter(
    auth.character.id,
    auth.character.coins,
  );
  return NextResponse.json(catalog);
}
