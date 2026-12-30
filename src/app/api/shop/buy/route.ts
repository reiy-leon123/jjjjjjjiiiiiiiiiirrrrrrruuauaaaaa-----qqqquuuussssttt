import { randomUUID } from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import { characterInventory, characters, db, shopItems } from "@/db";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { getShopCatalogForCharacter } from "@/lib/shop-service";
import { buyShopItemSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.shopBuy,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = buyShopItemSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Permintaan pembelian tidak valid.",
    );
  }

  const { itemId, quantity } = parsed.data;
  const character = auth.character;

  const [item] = await db
    .select()
    .from(shopItems)
    .where(eq(shopItems.id, itemId))
    .limit(1);

  if (!item) {
    return apiError(404, "NOT_FOUND", "Item tidak ditemukan di toko.");
  }

  const effectiveQty = item.type === "consumable" ? quantity : 1;
  const totalPrice = item.price * effectiveQty;
  const now = Date.now();

  const txResult = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(characterInventory)
      .where(
        and(
          eq(characterInventory.characterId, character.id),
          eq(characterInventory.itemId, item.id),
        ),
      )
      .limit(1);

    if (item.type !== "consumable" && existing && existing.quantity > 0) {
      return {
        ok: false as const,
        status: 409,
        code: "CONFLICT" as const,
        message: "Perlengkapan ini sudah Anda miliki.",
      };
    }

    const [debited] = await tx
      .update(characters)
      .set({
        coins: sql`${characters.coins} - ${totalPrice}`,
        updatedAt: now,
      })
      .where(
        and(eq(characters.id, character.id), gte(characters.coins, totalPrice)),
      )
      .returning({ coins: characters.coins });

    if (!debited) {
      return {
        ok: false as const,
        status: 409,
        code: "INSUFFICIENT_COINS" as const,
        message: "Koin Anda tidak mencukupi untuk membeli item ini.",
      };
    }

    if (existing) {
      await tx
        .update(characterInventory)
        .set({
          quantity: existing.quantity + effectiveQty,
        })
        .where(eq(characterInventory.id, existing.id));
    } else {
      await tx.insert(characterInventory).values({
        id: `inv-${randomUUID()}`,
        characterId: character.id,
        itemId: item.id,
        quantity: effectiveQty,
        isEquipped: false,
      });
    }

    return {
      ok: true as const,
      coinsAfter: debited.coins,
    };
  });

  if (!txResult.ok) {
    return apiError(txResult.status, txResult.code, txResult.message);
  }

  const catalog = await getShopCatalogForCharacter(
    character.id,
    txResult.coinsAfter,
  );
  return noStoreJson({
    ...catalog,
    purchasedItem: {
      id: item.id,
      name: item.name,
      quantity: effectiveQty,
      totalPrice,
    },
  });
}
