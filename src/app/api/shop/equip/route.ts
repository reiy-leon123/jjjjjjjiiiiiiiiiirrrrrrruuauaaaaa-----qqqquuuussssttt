import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { characterInventory, db, shopItems } from "@/db";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { getShopCatalogForCharacter } from "@/lib/shop-service";
import { equipShopItemSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "Format JSON tidak valid.");
  }

  const parsed = equipShopItemSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Permintaan equip tidak valid.",
    );
  }

  const { itemId, equip } = parsed.data;
  const character = auth.character;

  const [item] = await db
    .select()
    .from(shopItems)
    .where(eq(shopItems.id, itemId))
    .limit(1);

  if (!item) {
    return apiError(404, "NOT_FOUND", "Item tidak ditemukan.");
  }
  if (item.type !== "weapon" && item.type !== "armor") {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Hanya senjata dan zirah yang dapat dipasang.",
    );
  }

  const txResult = await db.transaction(async (tx) => {
    const [owned] = await tx
      .select()
      .from(characterInventory)
      .where(
        and(
          eq(characterInventory.characterId, character.id),
          eq(characterInventory.itemId, item.id),
        ),
      )
      .limit(1);

    if (!owned || owned.quantity <= 0) {
      return {
        ok: false as const,
        status: 404,
        code: "NOT_FOUND" as const,
        message: "Anda belum memiliki perlengkapan ini.",
      };
    }

    if (equip) {
      const sameTypeItems = await tx
        .select({ id: shopItems.id })
        .from(shopItems)
        .where(eq(shopItems.type, item.type))
        .limit(50);

      const sameTypeIds = sameTypeItems.map((entry) => entry.id);
      if (sameTypeIds.length > 0) {
        await tx
          .update(characterInventory)
          .set({ isEquipped: false })
          .where(
            and(
              eq(characterInventory.characterId, character.id),
              inArray(characterInventory.itemId, sameTypeIds),
            ),
          );
      }

      await tx
        .update(characterInventory)
        .set({ isEquipped: true })
        .where(eq(characterInventory.id, owned.id));
    } else {
      await tx
        .update(characterInventory)
        .set({ isEquipped: false })
        .where(eq(characterInventory.id, owned.id));
    }

    return { ok: true as const };
  });

  if (!txResult.ok) {
    return apiError(txResult.status, txResult.code, txResult.message);
  }

  const catalog = await getShopCatalogForCharacter(
    character.id,
    character.coins,
  );
  return NextResponse.json(catalog);
}
