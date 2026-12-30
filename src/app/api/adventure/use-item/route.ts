import { and, eq, gte, sql } from "drizzle-orm";
import {
  adventureEncounters,
  characterInventory,
  db,
  lessons,
  questions,
  shopItems,
  stageProgress,
} from "@/db";
import { apiError, noStoreJson, parseJsonBodySafe } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import {
  type ChallengeTokenPayload,
  createChallengeToken,
  unsealAnswerData,
  verifyChallengeToken,
} from "@/lib/challenge-token";
import { assertSameOriginMutation } from "@/lib/origin-guard";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { buildFuriganaHint, parseShopEffect } from "@/lib/shop-service";
import { useConsumableSchema } from "@/lib/validators";

const MAX_TIME_LIMIT_AFTER_SCROLL_MS = 60_000;

export async function POST(request: Request) {
  const originErr = assertSameOriginMutation(request);
  if (originErr) return originErr;

  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const rateErr = await enforceRateLimit({
    policy: RATE_LIMIT_POLICIES.adventureUseItem,
    subject: auth.character.id,
  });
  if (rateErr) return rateErr;

  const bodyResult = await parseJsonBodySafe(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = useConsumableSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ??
        "Permintaan penggunaan item tidak valid.",
    );
  }

  const { itemId, jlptLevel, questionId, challengeToken } = parsed.data;
  const character = auth.character;

  const [item] = await db
    .select()
    .from(shopItems)
    .where(eq(shopItems.id, itemId))
    .limit(1);

  if (item?.type !== "consumable") {
    return apiError(404, "NOT_FOUND", "Item pakai tidak ditemukan.");
  }

  const effect = parseShopEffect(item.effectJson);
  const effectKind = effect.consumableEffect;
  if (!effectKind) {
    return apiError(400, "VALIDATION_ERROR", "Efek item tidak dikenali.");
  }

  let stageRow: typeof stageProgress.$inferSelect | null = null;
  let verifiedTokenPayload: ChallengeTokenPayload | null = null;
  let safeQuestionRow: {
    id: string;
    jlptLevel: typeof jlptLevel;
    category: "hiragana" | "katakana" | "kanji" | "vocab" | "grammar";
    prompt: string;
    subPrompt: string | null;
    lessonId: string | null;
  } | null = null;
  let lessonRow: {
    symbol: string;
    reading: string;
    meaning: string;
    visualHint: string;
  } | null = null;
  let sealedFuriganaHint: string | null = null;

  if (effectKind === "heal_hp") {
    const [stage] = await db
      .select()
      .from(stageProgress)
      .where(
        and(
          eq(stageProgress.characterId, character.id),
          eq(stageProgress.jlptLevel, jlptLevel),
        ),
      )
      .limit(1);

    if (!stage) {
      return apiError(404, "NOT_FOUND", "Progres zona JLPT tidak ditemukan.");
    }
    if (stage.currentHp >= character.maxHp) {
      return apiError(409, "CONFLICT", "HP Anda sudah penuh.");
    }
    stageRow = stage;
  } else if (effectKind === "add_time") {
    if (!questionId || !challengeToken) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Gulungan Waktu hanya bisa dipakai saat kuis aktif.",
      );
    }
    const check = verifyChallengeToken(challengeToken, {
      characterId: character.id,
      questionId,
    });
    if (!check.valid || !check.payload.challengeId) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Token soal tidak valid atau sudah kedaluwarsa.",
      );
    }
    const [activeEnc] = await db
      .select({ activeChallengeId: adventureEncounters.activeChallengeId })
      .from(adventureEncounters)
      .where(
        and(
          eq(adventureEncounters.characterId, character.id),
          eq(adventureEncounters.jlptLevel, jlptLevel),
        ),
      )
      .limit(1);

    if (activeEnc?.activeChallengeId !== check.payload.challengeId) {
      return apiError(
        409,
        "CONFLICT",
        "Soal ini sudah tidak aktif sehingga Gulungan Waktu tidak dapat dipakai.",
      );
    }
    if (check.payload.timeLimitMs >= MAX_TIME_LIMIT_AFTER_SCROLL_MS) {
      return apiError(
        409,
        "CONFLICT",
        "Batas tambahan waktu untuk soal ini sudah maksimal.",
      );
    }
    verifiedTokenPayload = check.payload;
  } else if (effectKind === "reveal_furigana") {
    if (!questionId) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Kacamata Furigana hanya bisa dipakai saat kuis aktif.",
      );
    }
    let usedSealed = false;
    if (challengeToken) {
      const check = verifyChallengeToken(challengeToken, {
        characterId: character.id,
        questionId,
      });
      if (check.valid && check.payload.sealedAnswer) {
        const sealed = unsealAnswerData(check.payload.sealedAnswer);
        if (sealed) {
          usedSealed = true;
          sealedFuriganaHint = sealed.furiganaHint ?? null;
          if (!sealedFuriganaHint && sealed.lessonId) {
            const [lesson] = await db
              .select({
                symbol: lessons.symbol,
                reading: lessons.reading,
                meaning: lessons.meaning,
                visualHint: lessons.visualHint,
              })
              .from(lessons)
              .where(eq(lessons.id, sealed.lessonId))
              .limit(1);
            lessonRow = lesson ?? null;
          }
        }
      }
    }

    if (!usedSealed && !questionId.startsWith("dyn:")) {
      const [q] = await db
        .select({
          id: questions.id,
          jlptLevel: questions.jlptLevel,
          category: questions.category,
          prompt: questions.prompt,
          subPrompt: questions.subPrompt,
          lessonId: questions.lessonId,
        })
        .from(questions)
        .where(eq(questions.id, questionId))
        .limit(1);

      if (!q) {
        return apiError(404, "NOT_FOUND", "Soal tidak ditemukan.");
      }
      safeQuestionRow = q;

      if (q.lessonId) {
        const [lesson] = await db
          .select({
            symbol: lessons.symbol,
            reading: lessons.reading,
            meaning: lessons.meaning,
            visualHint: lessons.visualHint,
          })
          .from(lessons)
          .where(eq(lessons.id, q.lessonId))
          .limit(1);
        lessonRow = lesson ?? null;
      }
    } else if (!usedSealed) {
      return apiError(
        400,
        "VALIDATION_ERROR",
        "Token soal dinamis tidak valid.",
      );
    }
  }

  const now = Date.now();
  const txResult = await db.transaction(async (tx) => {
    const [updatedInv] = await tx
      .update(characterInventory)
      .set({
        quantity: sql`${characterInventory.quantity} - 1`,
      })
      .where(
        and(
          eq(characterInventory.characterId, character.id),
          eq(characterInventory.itemId, item.id),
          gte(characterInventory.quantity, 1),
        ),
      )
      .returning({ quantity: characterInventory.quantity });

    if (!updatedInv) {
      return {
        ok: false as const,
        status: 409,
        code: "CONFLICT" as const,
        message: "Stok item ini habis.",
      };
    }

    if (effectKind === "heal_hp" && stageRow) {
      const healAmount = effect.amount ?? 40;
      const nextHp = Math.min(character.maxHp, stageRow.currentHp + healAmount);
      await tx
        .update(stageProgress)
        .set({
          currentHp: nextHp,
          updatedAt: now,
        })
        .where(eq(stageProgress.id, stageRow.id));

      return {
        ok: true as const,
        payload: {
          effect: "heal_hp" as const,
          itemId: item.id,
          healedAmount: Math.max(0, nextHp - stageRow.currentHp),
          updatedStageHp: nextHp,
          remainingQuantity: updatedInv.quantity,
        },
      };
    }

    if (effectKind === "add_time" && verifiedTokenPayload) {
      const baseSeconds = effect.amount ?? 5;
      const addedSeconds =
        verifiedTokenPayload.difficulty === "boss_rage"
          ? baseSeconds * 2
          : baseSeconds;
      const updatedTimeLimitMs = Math.min(
        MAX_TIME_LIMIT_AFTER_SCROLL_MS,
        verifiedTokenPayload.timeLimitMs + addedSeconds * 1000,
      );
      const updatedChallengeToken = createChallengeToken({
        ...verifiedTokenPayload,
        timeLimitMs: updatedTimeLimitMs,
      });

      return {
        ok: true as const,
        payload: {
          effect: "add_time" as const,
          itemId: item.id,
          addedSeconds,
          updatedChallengeToken,
          remainingQuantity: updatedInv.quantity,
        },
      };
    }

    return {
      ok: true as const,
      payload: {
        effect: "reveal_furigana" as const,
        itemId: item.id,
        furiganaHint: sealedFuriganaHint
          ? sealedFuriganaHint
          : safeQuestionRow
            ? buildFuriganaHint(safeQuestionRow, lessonRow)
            : lessonRow
              ? `Bacaan ${lessonRow.symbol}: ${lessonRow.reading} · ${lessonRow.visualHint}`
              : "Perhatikan konteks kalimat dan partikel pada soal.",
        remainingQuantity: updatedInv.quantity,
      },
    };
  });

  if (!txResult.ok) {
    return apiError(txResult.status, txResult.code, txResult.message);
  }

  return noStoreJson(txResult.payload);
}
