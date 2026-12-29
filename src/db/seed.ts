import { count, sql } from "drizzle-orm";
import { SEED_HONOR_SHOP_ITEMS } from "./honor-shop-data";
import { db, honorShopItems, lessons, questions, shopItems } from "./index";
import { SEED_LESSONS, SEED_QUESTIONS, SEED_SHOP_ITEMS } from "./seed-data";
import { LESSON_STROKE_DATA } from "./stroke-data";

const SEED_CHUNK_SIZE = 50;

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function seed() {
  await db.transaction(async (tx) => {
    for (const chunk of chunkArray(SEED_LESSONS, SEED_CHUNK_SIZE)) {
      await tx
        .insert(lessons)
        .values(
          chunk.map((lesson) => {
            const strokes = LESSON_STROKE_DATA[lesson.id];
            return {
              id: lesson.id,
              category: lesson.category,
              jlptLevel: lesson.jlptLevel,
              symbol: lesson.symbol,
              reading: lesson.reading,
              meaning: lesson.meaning,
              mnemonicTrick: lesson.mnemonicTrick,
              visualHint: lesson.visualHint,
              strokeDataJson: strokes ? JSON.stringify(strokes) : null,
              orderIndex: lesson.orderIndex,
            };
          }),
        )
        .onConflictDoUpdate({
          target: lessons.id,
          set: {
            category: sql`excluded.category`,
            jlptLevel: sql`excluded.jlpt_level`,
            symbol: sql`excluded.symbol`,
            reading: sql`excluded.reading`,
            meaning: sql`excluded.meaning`,
            mnemonicTrick: sql`excluded.mnemonic_trick`,
            visualHint: sql`excluded.visual_hint`,
            strokeDataJson: sql`excluded.stroke_data_json`,
            orderIndex: sql`excluded.order_index`,
          },
        });
    }

    for (const chunk of chunkArray(SEED_QUESTIONS, SEED_CHUNK_SIZE)) {
      await tx
        .insert(questions)
        .values(
          chunk.map((q) => ({
            id: q.id,
            jlptLevel: q.jlptLevel,
            category: q.category,
            difficulty: q.difficulty,
            questionFormat: q.questionFormat ?? "mcq",
            prompt: q.prompt,
            subPrompt: q.subPrompt,
            optionsJson: JSON.stringify(q.options),
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            lessonId: q.lessonId,
            audioUrl: q.audioUrl,
          })),
        )
        .onConflictDoUpdate({
          target: questions.id,
          set: {
            jlptLevel: sql`excluded.jlpt_level`,
            category: sql`excluded.category`,
            difficulty: sql`excluded.difficulty`,
            questionFormat: sql`excluded.question_format`,
            prompt: sql`excluded.prompt`,
            subPrompt: sql`excluded.sub_prompt`,
            optionsJson: sql`excluded.options_json`,
            correctIndex: sql`excluded.correct_index`,
            explanation: sql`excluded.explanation`,
            lessonId: sql`excluded.lesson_id`,
            audioUrl: sql`excluded.audio_url`,
          },
        });
    }

    for (const item of SEED_SHOP_ITEMS) {
      await tx
        .insert(shopItems)
        .values({
          id: item.id,
          name: item.name,
          type: item.type,
          price: item.price,
          effectJson: JSON.stringify(item.effect),
        })
        .onConflictDoUpdate({
          target: shopItems.id,
          set: {
            name: sql`excluded.name`,
            type: sql`excluded.type`,
            price: sql`excluded.price`,
            effectJson: sql`excluded.effect_json`,
          },
        });
    }

    for (const honorItem of SEED_HONOR_SHOP_ITEMS) {
      await tx
        .insert(honorShopItems)
        .values({
          id: honorItem.id,
          name: honorItem.name,
          type: honorItem.type,
          priceTokens: honorItem.priceTokens,
          assetMetaJson: JSON.stringify(honorItem.assetMeta),
        })
        .onConflictDoUpdate({
          target: honorShopItems.id,
          set: {
            name: sql`excluded.name`,
            type: sql`excluded.type`,
            priceTokens: sql`excluded.price_tokens`,
            assetMetaJson: sql`excluded.asset_meta_json`,
          },
        });
    }
  });

  const [lessonTotal] = await db.select({ value: count() }).from(lessons);
  const [questionTotal] = await db.select({ value: count() }).from(questions);
  const [shopTotal] = await db.select({ value: count() }).from(shopItems);
  const [honorTotal] = await db.select({ value: count() }).from(honorShopItems);

  console.log(
    `Seed Aruji Quest selesai: ${lessonTotal?.value ?? 0} materi Dojo, ${questionTotal?.value ?? 0} soal JLPT (N5–N1), ${shopTotal?.value ?? 0} item Toko, ${honorTotal?.value ?? 0} item Honor Shop.`,
  );
}

seed()
  .then(() => {
    process.exit(0);
  })
  .catch((err: unknown) => {
    console.error("Gagal menjalankan seed:", err);
    process.exit(1);
  });
