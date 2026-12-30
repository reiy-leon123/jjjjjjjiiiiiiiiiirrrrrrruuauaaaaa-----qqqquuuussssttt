import { asc, eq } from "drizzle-orm";
import { db, honorShopItems, lessons, questions, shopItems } from "@/db";
import type {
  HonorItemType,
  JlptLevel,
  LessonCategory,
  LessonJlptLevel,
  QuestionCategory,
  QuestionDifficulty,
  QuestionFormat,
  ShopItemType,
} from "@/db/schema";

export interface CachedLessonLight {
  id: string;
  category: LessonCategory;
  jlptLevel: LessonJlptLevel;
  symbol: string;
  reading: string;
  meaning: string;
  mnemonicTrick: string;
  visualHint: string;
  orderIndex: number;
}

export interface CachedQuestionRow {
  id: string;
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  questionFormat: QuestionFormat;
  prompt: string;
  subPrompt: string | null;
  optionsJson: string;
  correctIndex: number;
  explanation: string;
  lessonId: string | null;
  audioUrl: string | null;
}

export interface CachedShopItemRow {
  id: string;
  name: string;
  type: ShopItemType;
  price: number;
  effectJson: string;
}

export interface CachedHonorShopItemRow {
  id: string;
  name: string;
  type: HonorItemType;
  priceTokens: number;
  assetMetaJson: string;
}

interface CacheBox<T> {
  value: T;
  expiresAt: number;
}

const CATALOG_TTL_MS =
  process.env.NODE_ENV === "production" ? 10 * 60 * 1000 : 30 * 1000;
const MAX_STROKE_CACHE_ENTRIES = 600;

let lessonsCache: CacheBox<CachedLessonLight[]> | null = null;
const questionsByJlptCache = new Map<
  JlptLevel,
  CacheBox<CachedQuestionRow[]>
>();
let shopItemsCache: CacheBox<CachedShopItemRow[]> | null = null;
let honorShopItemsCache: CacheBox<CachedHonorShopItemRow[]> | null = null;
const strokeDataCache = new Map<string, CacheBox<string | null>>();

export function invalidateStaticCatalogCache(): void {
  lessonsCache = null;
  questionsByJlptCache.clear();
  shopItemsCache = null;
  honorShopItemsCache = null;
  strokeDataCache.clear();
}

/**
 * Mengambil seluruh katalog `lessons` ringan (tanpa `strokeDataJson`) dengan
 * cache memori TTL sehingga endpoint Adventure/Practice/Dojo tidak menarik
 * ribuan baris Turso berulang pada setiap request.
 */
export async function getCachedLessonsLight(
  nowMs = Date.now(),
): Promise<CachedLessonLight[]> {
  if (lessonsCache && lessonsCache.expiresAt > nowMs) {
    return lessonsCache.value;
  }

  const rows = await db
    .select({
      id: lessons.id,
      category: lessons.category,
      jlptLevel: lessons.jlptLevel,
      symbol: lessons.symbol,
      reading: lessons.reading,
      meaning: lessons.meaning,
      mnemonicTrick: lessons.mnemonicTrick,
      visualHint: lessons.visualHint,
      orderIndex: lessons.orderIndex,
    })
    .from(lessons)
    .orderBy(asc(lessons.orderIndex))
    .limit(2000);

  lessonsCache = { value: rows, expiresAt: nowMs + CATALOG_TTL_MS };
  return rows;
}

export async function getCachedQuestionsByJlpt(
  jlptLevel: JlptLevel,
  nowMs = Date.now(),
): Promise<CachedQuestionRow[]> {
  const existing = questionsByJlptCache.get(jlptLevel);
  if (existing && existing.expiresAt > nowMs) {
    return existing.value;
  }

  const rows = await db
    .select({
      id: questions.id,
      jlptLevel: questions.jlptLevel,
      category: questions.category,
      difficulty: questions.difficulty,
      questionFormat: questions.questionFormat,
      prompt: questions.prompt,
      subPrompt: questions.subPrompt,
      optionsJson: questions.optionsJson,
      correctIndex: questions.correctIndex,
      explanation: questions.explanation,
      lessonId: questions.lessonId,
      audioUrl: questions.audioUrl,
    })
    .from(questions)
    .where(eq(questions.jlptLevel, jlptLevel))
    .limit(1000);

  questionsByJlptCache.set(jlptLevel, {
    value: rows,
    expiresAt: nowMs + CATALOG_TTL_MS,
  });
  return rows;
}

export async function getCachedLessonStrokeData(
  lessonId: string,
  nowMs = Date.now(),
): Promise<{ found: boolean; strokeDataJson: string | null }> {
  const existing = strokeDataCache.get(lessonId);
  if (existing && existing.expiresAt > nowMs) {
    return { found: true, strokeDataJson: existing.value };
  }

  const [row] = await db
    .select({ strokeDataJson: lessons.strokeDataJson })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  if (!row) {
    return { found: false, strokeDataJson: null };
  }

  if (strokeDataCache.size >= MAX_STROKE_CACHE_ENTRIES) {
    const oldestKey = strokeDataCache.keys().next().value;
    if (oldestKey !== undefined) {
      strokeDataCache.delete(oldestKey);
    }
  }
  strokeDataCache.set(lessonId, {
    value: row.strokeDataJson,
    expiresAt: nowMs + CATALOG_TTL_MS,
  });
  return { found: true, strokeDataJson: row.strokeDataJson };
}

export async function getCachedShopItems(
  nowMs = Date.now(),
): Promise<CachedShopItemRow[]> {
  if (shopItemsCache && shopItemsCache.expiresAt > nowMs) {
    return shopItemsCache.value;
  }

  const rows = await db
    .select({
      id: shopItems.id,
      name: shopItems.name,
      type: shopItems.type,
      price: shopItems.price,
      effectJson: shopItems.effectJson,
    })
    .from(shopItems)
    .limit(200);

  shopItemsCache = { value: rows, expiresAt: nowMs + CATALOG_TTL_MS };
  return rows;
}

export async function getCachedHonorShopItems(
  nowMs = Date.now(),
): Promise<CachedHonorShopItemRow[]> {
  if (honorShopItemsCache && honorShopItemsCache.expiresAt > nowMs) {
    return honorShopItemsCache.value;
  }

  const rows = await db
    .select({
      id: honorShopItems.id,
      name: honorShopItems.name,
      type: honorShopItems.type,
      priceTokens: honorShopItems.priceTokens,
      assetMetaJson: honorShopItems.assetMetaJson,
    })
    .from(honorShopItems)
    .limit(200);

  honorShopItemsCache = { value: rows, expiresAt: nowMs + CATALOG_TTL_MS };
  return rows;
}
