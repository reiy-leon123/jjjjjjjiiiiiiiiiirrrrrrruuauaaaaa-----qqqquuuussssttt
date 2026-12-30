import { and, eq, gt } from "drizzle-orm";
import {
  characterInventory,
  db,
  type JlptLevel,
  type QuestionCategory,
  type ShopItemType,
  shopItems,
} from "@/db";
import { getCachedShopItems } from "./static-catalog-cache";
import { type ShopItemEffect, shopItemEffectSchema } from "./validators";

export type { ShopItemEffect };

export interface EquippedBonuses {
  weaponBonus: number;
  armorBonus: number;
  equippedWeaponId: string | null;
  equippedWeaponName: string | null;
  equippedArmorId: string | null;
  equippedArmorName: string | null;
}

export interface ShopCatalogItemDTO {
  id: string;
  name: string;
  type: ShopItemType;
  price: number;
  effect: ShopItemEffect;
  quantity: number;
  isEquipped: boolean;
}

export interface ShopCatalogDTO {
  coins: number;
  bonuses: EquippedBonuses;
  items: ShopCatalogItemDTO[];
}

export interface OwnedConsumableDTO {
  id: string;
  name: string;
  effect: ShopItemEffect;
  quantity: number;
}

const TYPE_ORDER: Record<ShopItemType, number> = {
  weapon: 0,
  armor: 1,
  consumable: 2,
};

export function parseShopEffect(raw: string): ShopItemEffect {
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const validated = shopItemEffectSchema.safeParse(parsedJson);
    if (validated.success) return validated.data;
  } catch {
    // Fallback ke deskripsi umum bila format JSON rusak
  }
  return { description: "Item petualangan." };
}

export async function getEquippedBonuses(
  characterId: string,
): Promise<EquippedBonuses> {
  const rows = await db
    .select({
      itemId: shopItems.id,
      name: shopItems.name,
      type: shopItems.type,
      effectJson: shopItems.effectJson,
    })
    .from(characterInventory)
    .innerJoin(shopItems, eq(characterInventory.itemId, shopItems.id))
    .where(
      and(
        eq(characterInventory.characterId, characterId),
        eq(characterInventory.isEquipped, true),
        gt(characterInventory.quantity, 0),
      ),
    )
    .limit(20);

  let weaponBonus = 0;
  let armorBonus = 0;
  let equippedWeaponId: string | null = null;
  let equippedWeaponName: string | null = null;
  let equippedArmorId: string | null = null;
  let equippedArmorName: string | null = null;

  for (const row of rows) {
    const effect = parseShopEffect(row.effectJson);
    if (row.type === "weapon") {
      weaponBonus += effect.atkBonus ?? 0;
      equippedWeaponId = row.itemId;
      equippedWeaponName = row.name;
    } else if (row.type === "armor") {
      armorBonus += effect.defBonus ?? 0;
      equippedArmorId = row.itemId;
      equippedArmorName = row.name;
    }
  }

  return {
    weaponBonus,
    armorBonus,
    equippedWeaponId,
    equippedWeaponName,
    equippedArmorId,
    equippedArmorName,
  };
}

export async function getShopCatalogForCharacter(
  characterId: string,
  coins: number,
): Promise<ShopCatalogDTO> {
  const [catalogRows, invRows] = await Promise.all([
    getCachedShopItems(),
    db
      .select()
      .from(characterInventory)
      .where(eq(characterInventory.characterId, characterId))
      .limit(100),
  ]);

  const invMap = new Map(invRows.map((row) => [row.itemId, row]));

  const items: ShopCatalogItemDTO[] = catalogRows
    .map((item) => {
      const inv = invMap.get(item.id);
      return {
        id: item.id,
        name: item.name,
        type: item.type,
        price: item.price,
        effect: parseShopEffect(item.effectJson),
        quantity: inv?.quantity ?? 0,
        isEquipped: Boolean(inv?.isEquipped && (inv?.quantity ?? 0) > 0),
      };
    })
    .sort((a, b) => {
      const typeDiff = TYPE_ORDER[a.type] - TYPE_ORDER[b.type];
      if (typeDiff !== 0) return typeDiff;
      return a.price - b.price;
    });

  let weaponBonus = 0;
  let armorBonus = 0;
  let equippedWeaponId: string | null = null;
  let equippedWeaponName: string | null = null;
  let equippedArmorId: string | null = null;
  let equippedArmorName: string | null = null;

  for (const item of items) {
    if (!item.isEquipped) continue;
    if (item.type === "weapon") {
      weaponBonus += item.effect.atkBonus ?? 0;
      equippedWeaponId = item.id;
      equippedWeaponName = item.name;
    } else if (item.type === "armor") {
      armorBonus += item.effect.defBonus ?? 0;
      equippedArmorId = item.id;
      equippedArmorName = item.name;
    }
  }

  return {
    coins,
    bonuses: {
      weaponBonus,
      armorBonus,
      equippedWeaponId,
      equippedWeaponName,
      equippedArmorId,
      equippedArmorName,
    },
    items,
  };
}

export async function getOwnedConsumables(
  characterId: string,
): Promise<OwnedConsumableDTO[]> {
  const [allShopRows, invRows] = await Promise.all([
    getCachedShopItems(),
    db
      .select()
      .from(characterInventory)
      .where(eq(characterInventory.characterId, characterId))
      .limit(100),
  ]);

  const consumableRows = allShopRows
    .filter((item) => item.type === "consumable")
    .sort((a, b) => a.price - b.price);

  const invMap = new Map(invRows.map((row) => [row.itemId, row]));

  return consumableRows.map((item) => ({
    id: item.id,
    name: item.name,
    effect: parseShopEffect(item.effectJson),
    quantity: invMap.get(item.id)?.quantity ?? 0,
  }));
}

export function buildFuriganaHint(
  question: {
    prompt: string;
    subPrompt: string | null;
    category: QuestionCategory;
    jlptLevel: JlptLevel;
  },
  lesson: {
    symbol: string;
    reading: string;
    meaning: string;
    visualHint: string;
  } | null,
): string {
  if (lesson) {
    if (/cara\s+baca|membaca/i.test(question.prompt)) {
      return `Petunjuk bentuk (${lesson.symbol}): ${lesson.visualHint} · Arti: ${lesson.meaning}`;
    }
    return `Bacaan (Furigana) ${lesson.symbol}: ${lesson.reading} · ${lesson.visualHint}`;
  }

  if (question.subPrompt) {
    const kanaMatch = question.subPrompt.match(
      /[（(]\s*([\u3040-\u30ff\s]+)\s*[)）]/,
    );
    if (kanaMatch?.[1]) {
      return `Bacaan (Furigana): ${kanaMatch[1].trim()} · Perhatikan konteks ${question.category.toUpperCase()} (${question.jlptLevel}).`;
    }
    return `Teks Jepang (${question.jlptLevel} · ${question.category}): ${question.subPrompt}`;
  }

  return `Kategori ${question.category.toUpperCase()} (${question.jlptLevel}) — perhatikan partikel dan konteks kalimat pada soal.`;
}
