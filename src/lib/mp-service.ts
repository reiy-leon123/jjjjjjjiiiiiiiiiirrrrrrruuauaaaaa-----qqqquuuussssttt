import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, gte, inArray, sql } from "drizzle-orm";
import {
  type CharacterGender,
  characterCosmetics,
  characterInventory,
  characterMpMeta,
  characters,
  db,
  type HeroId,
  type HonorItemType,
  honorShopItems,
  type JlptLevel,
  learningHistory,
  type MultiplayerMode,
  multiplayerMatches,
  multiplayerRanks,
  type StudyMode,
  shadowRecordings,
  srsCards,
} from "@/db";
import { resolveHeroId } from "./assets";
import { calculateExpAndLevelUp, calculateSrsNextReview } from "./combat";
import { scheduleFsrsCard } from "./fsrs";
import {
  EMPTY_EQUIPPED_COSMETICS,
  type EquippedCosmeticsSnapshot,
  type HonorFrameMeta,
  type ParsedHonorAssetMeta,
  parseHonorAssetMeta,
} from "./mp-cosmetics";
import {
  applyLazyPeriodReset,
  calculateMultiplayerRewards,
  calculateRankedMmrDelta,
  getRankByMmr,
  getWibDateKey,
  getWibMonthlyPeriodKey,
  getWibWeeklyPeriodKey,
  type MpRankTier,
} from "./mp-ranking";
import type { MultiplayerConsumableSnapshot } from "./mp-ticket";
import { getEquippedBonuses } from "./shop-service";
import { getCachedHonorShopItems } from "./static-catalog-cache";

export const COOP_ONIGIRI_ITEM_ID = "item-consumable-onigiri";
export const COOP_TIME_SCROLL_ITEM_ID = "item-consumable-time-scroll";
const SHADOW_MAX_PER_JLPT = 200;

/**
 * Pengambilan ringan (1 query DB + cache katalog Honor Shop) khusus warna Slash Aura
 * untuk halaman Adventure agar tidak memicu 5 query ringkasan multiplayer.
 */
export async function getEquippedAuraColorHex(
  characterId: string,
): Promise<string | null> {
  const [meta] = await db
    .select({ equippedAuraId: characterMpMeta.equippedAuraId })
    .from(characterMpMeta)
    .where(eq(characterMpMeta.characterId, characterId))
    .limit(1);

  if (!meta?.equippedAuraId) return null;
  const items = await getCachedHonorShopItems();
  const auraItem = items.find(
    (item) => item.id === meta.equippedAuraId && item.type === "aura",
  );
  if (!auraItem) return null;
  const parsed = parseHonorAssetMeta(auraItem.assetMetaJson);
  return parsed.colorHex ?? "#fbbf24";
}

export interface JlptRankSummary {
  mmr: number;
  wins: number;
  losses: number;
  winStreak: number;
  rank: MpRankTier;
}

export interface CharacterMultiplayerSummary {
  honorTokens: number;
  highestRank: MpRankTier;
  highestMmr: number;
  mmrByJlpt: Record<JlptLevel, number>;
  ranksByJlpt: Record<JlptLevel, JlptRankSummary>;
  dailyFirstClearDone: boolean;
  cosmetics: EquippedCosmeticsSnapshot;
  consumables: MultiplayerConsumableSnapshot;
  weaponBonus: number;
}

export async function getCharacterMultiplayerSummary(
  characterId: string,
  nowMs = Date.now(),
): Promise<CharacterMultiplayerSummary> {
  const [metaRows, rankRows, cosmeticRows, invRows, bonuses] =
    await Promise.all([
      db
        .select()
        .from(characterMpMeta)
        .where(eq(characterMpMeta.characterId, characterId))
        .limit(1),
      db
        .select()
        .from(multiplayerRanks)
        .where(eq(multiplayerRanks.characterId, characterId))
        .limit(10),
      db
        .select({
          itemId: honorShopItems.id,
          type: honorShopItems.type,
          assetMetaJson: honorShopItems.assetMetaJson,
        })
        .from(characterCosmetics)
        .innerJoin(
          honorShopItems,
          eq(characterCosmetics.itemId, honorShopItems.id),
        )
        .where(eq(characterCosmetics.characterId, characterId))
        .limit(100),
      db
        .select({
          itemId: characterInventory.itemId,
          quantity: characterInventory.quantity,
        })
        .from(characterInventory)
        .where(
          and(
            eq(characterInventory.characterId, characterId),
            inArray(characterInventory.itemId, [
              COOP_ONIGIRI_ITEM_ID,
              COOP_TIME_SCROLL_ITEM_ID,
            ]),
          ),
        )
        .limit(20),
      getEquippedBonuses(characterId),
    ]);

  const meta = metaRows[0];
  const todayWib = getWibDateKey(nowMs);

  let highestMmr = 0;
  const mmrByJlpt: Record<JlptLevel, number> = {
    N5: 0,
    N4: 0,
    N3: 0,
    N2: 0,
    N1: 0,
  };
  const baseRankTier = getRankByMmr(0);
  const ranksByJlpt: Record<JlptLevel, JlptRankSummary> = {
    N5: { mmr: 0, wins: 0, losses: 0, winStreak: 0, rank: baseRankTier },
    N4: { mmr: 0, wins: 0, losses: 0, winStreak: 0, rank: baseRankTier },
    N3: { mmr: 0, wins: 0, losses: 0, winStreak: 0, rank: baseRankTier },
    N2: { mmr: 0, wins: 0, losses: 0, winStreak: 0, rank: baseRankTier },
    N1: { mmr: 0, wins: 0, losses: 0, winStreak: 0, rank: baseRankTier },
  };
  for (const row of rankRows) {
    const effective = applyLazyPeriodReset(row, nowMs);
    mmrByJlpt[row.jlptLevel] = effective.mmr;
    ranksByJlpt[row.jlptLevel] = {
      mmr: effective.mmr,
      wins: row.wins,
      losses: row.losses,
      winStreak: row.winStreak,
      rank: getRankByMmr(effective.mmr),
    };
    if (effective.mmr > highestMmr) highestMmr = effective.mmr;
  }

  const cosmetics: EquippedCosmeticsSnapshot = {
    ...EMPTY_EQUIPPED_COSMETICS,
    unlockedEmotePacks: [],
  };

  for (const row of cosmeticRows) {
    const parsed = parseHonorAssetMeta(row.assetMetaJson);
    if (row.type === "emote_pack") {
      cosmetics.unlockedEmotePacks.push(row.itemId);
    } else if (row.type === "title" && meta?.equippedTitleId === row.itemId) {
      cosmetics.titleId = row.itemId;
      cosmetics.titleLabel = parsed.label ?? row.itemId;
      cosmetics.titleBadgeClass =
        parsed.badgeClass ??
        "border-slate-600/70 bg-slate-800/80 text-slate-100";
    } else if (row.type === "frame" && meta?.equippedFrameId === row.itemId) {
      cosmetics.frameId = row.itemId;
      cosmetics.frameMeta = {
        borderClass: parsed.borderClass ?? "border-gold-400/70",
        ringClass: parsed.ringClass ?? "ring-2 ring-gold-400/40",
        glowHex: parsed.glowHex ?? "#fbbf24",
      };
    } else if (row.type === "aura" && meta?.equippedAuraId === row.itemId) {
      cosmetics.auraId = row.itemId;
      cosmetics.auraColorHex = parsed.colorHex ?? "#fbbf24";
    }
  }

  const invMap = new Map(invRows.map((r) => [r.itemId, r.quantity]));

  return {
    honorTokens: meta?.honorTokens ?? 0,
    highestRank: getRankByMmr(highestMmr),
    highestMmr,
    mmrByJlpt,
    ranksByJlpt,
    dailyFirstClearDone: meta?.dailyRaidFirstClearDate === todayWib,
    cosmetics,
    consumables: {
      onigiri: Math.max(0, invMap.get(COOP_ONIGIRI_ITEM_ID) ?? 0),
      timeScroll: Math.max(0, invMap.get(COOP_TIME_SCROLL_ITEM_ID) ?? 0),
    },
    weaponBonus: bonuses.weaponBonus,
  };
}

export interface VerifiedMatchMistake {
  cardKey: string;
  sourceType: "question" | "lesson";
  sourceId: string;
  direction: StudyMode;
  jlptLevel: JlptLevel;
  prompt: string;
  subPrompt: string | null;
  revealedAnswerText: string;
  explanation: string;
}

export interface FinalizeParticipantInput {
  characterId: string;
  won: boolean;
  draw?: boolean;
  correctCount: number;
  wrongCount: number;
  totalDamage?: number;
  hasMvpAward?: boolean;
  mvpLabel?: string | null;
  isShadowOpponent?: boolean;
  isWalkover?: boolean;
  opponentMmr?: number;
  suspiciousSpeedFlag?: boolean;
  usedConsumables?: {
    onigiri?: number;
    timeScroll?: number;
  };
  mistakes?: VerifiedMatchMistake[];
  roundTimings?: Array<{ correct: boolean; answerMs: number }>;
}

export interface FinalizeMatchPayload {
  matchId: string;
  mode: MultiplayerMode;
  jlptLevel: JlptLevel;
  difficulty?: "normal" | "hard" | "extreme";
  roundsPlayed: number;
  isPracticeSubset?: boolean;
  participants: FinalizeParticipantInput[];
}

export interface FinalizedParticipantResult {
  expGained: number;
  coinsGained: number;
  honorTokensGained: number;
  mvpBonusTokens: number;
  dailyFirstClearApplied: boolean;
  friendlyLimitReached: boolean;
  leveledUp: boolean;
  newLevel: number;
  mmrDelta: number;
  newMmr: number;
  rankName: string;
  promoted: boolean;
}

export async function finalizeMultiplayerMatch(
  payload: FinalizeMatchPayload,
  nowMs = Date.now(),
): Promise<{
  alreadyFinalized: boolean;
  results: Record<string, FinalizedParticipantResult>;
}> {
  const wibDate = getWibDateKey(nowMs);
  const wibWeek = getWibWeeklyPeriodKey(nowMs);
  const wibMonth = getWibMonthlyPeriodKey(nowMs);

  const mistakesByCharacter: Record<string, VerifiedMatchMistake[]> = {};
  let anySuspicious = false;
  for (const p of payload.participants) {
    if (p.suspiciousSpeedFlag) anySuspicious = true;
    mistakesByCharacter[p.characterId] = p.mistakes ?? [];
  }

  const summaryDoc = JSON.stringify({
    mode: payload.mode,
    jlptLevel: payload.jlptLevel,
    roundsPlayed: payload.roundsPlayed,
    suspiciousSpeedFlag: anySuspicious,
    mistakesByCharacter,
  });

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(multiplayerMatches)
      .values({
        id: payload.matchId,
        mode: payload.mode,
        jlptLevel: payload.jlptLevel,
        resultSummaryJson: summaryDoc,
        createdAt: nowMs,
      })
      .onConflictDoNothing()
      .returning({ id: multiplayerMatches.id });

    if (inserted.length === 0) {
      return { alreadyFinalized: true, results: {} };
    }

    const results: Record<string, FinalizedParticipantResult> = {};

    for (const p of payload.participants) {
      const [charRow] = await tx
        .select()
        .from(characters)
        .where(eq(characters.id, p.characterId))
        .limit(1);
      if (!charRow) continue;

      // Potong consumable secara atomik meski pemain sempat DC setelah memakainya
      const usedOnigiri = Math.max(
        0,
        Math.min(2, Math.floor(p.usedConsumables?.onigiri ?? 0)),
      );
      const usedTimeScroll = Math.max(
        0,
        Math.min(2, Math.floor(p.usedConsumables?.timeScroll ?? 0)),
      );
      if (usedOnigiri > 0) {
        await tx
          .update(characterInventory)
          .set({
            quantity: sql`MAX(0, ${characterInventory.quantity} - ${usedOnigiri})`,
          })
          .where(
            and(
              eq(characterInventory.characterId, charRow.id),
              eq(characterInventory.itemId, COOP_ONIGIRI_ITEM_ID),
            ),
          );
      }
      if (usedTimeScroll > 0) {
        await tx
          .update(characterInventory)
          .set({
            quantity: sql`MAX(0, ${characterInventory.quantity} - ${usedTimeScroll})`,
          })
          .where(
            and(
              eq(characterInventory.characterId, charRow.id),
              eq(characterInventory.itemId, COOP_TIME_SCROLL_ITEM_ID),
            ),
          );
      }

      const [existingMeta] = await tx
        .select()
        .from(characterMpMeta)
        .where(eq(characterMpMeta.characterId, charRow.id))
        .limit(1);

      const dailyFriendlyCount =
        existingMeta?.dailyResetDate === wibDate
          ? existingMeta.dailyFriendlyRewardCount
          : 0;
      const isPracticeSubset =
        payload.mode === "coop_raid" && Boolean(payload.isPracticeSubset);
      const isDailyFirstClear =
        payload.mode === "coop_raid" &&
        !isPracticeSubset &&
        p.won &&
        existingMeta?.dailyRaidFirstClearDate !== wibDate;

      const reward = calculateMultiplayerRewards({
        mode: payload.mode,
        jlptLevel: payload.jlptLevel,
        difficulty: payload.difficulty,
        won: p.won,
        correctCount: p.correctCount,
        isDailyFirstClear,
        hasMvpAward: Boolean(p.hasMvpAward),
        isShadowOpponent: Boolean(p.isShadowOpponent),
        isWalkover: Boolean(p.isWalkover),
        dailyFriendlyRewardCount: dailyFriendlyCount,
        isPracticeSubset,
      });

      const expResult = calculateExpAndLevelUp(
        {
          level: charRow.level,
          exp: charRow.exp,
          maxHp: charRow.maxHp,
          atk: charRow.atk,
          def: charRow.def,
        },
        charRow.maxHp,
        reward.expGained,
      );

      await tx
        .update(characters)
        .set({
          level: expResult.level,
          exp: expResult.exp,
          maxHp: expResult.maxHp,
          atk: expResult.atk,
          def: expResult.def,
          coins: sql`${characters.coins} + ${reward.coinsGained}`,
          updatedAt: nowMs,
        })
        .where(eq(characters.id, charRow.id));

      const nextFriendlyCount =
        payload.mode === "versus_friendly" && !reward.friendlyLimitReached
          ? dailyFriendlyCount + 1
          : dailyFriendlyCount;

      const nextFirstClearAt = isDailyFirstClear
        ? nowMs
        : (existingMeta?.dailyRaidFirstClearAt ?? null);
      const nextFirstClearDate = isDailyFirstClear
        ? wibDate
        : (existingMeta?.dailyRaidFirstClearDate ?? null);

      await tx
        .insert(characterMpMeta)
        .values({
          characterId: charRow.id,
          honorTokens: reward.honorTokensGained,
          equippedTitleId: null,
          equippedFrameId: null,
          equippedAuraId: null,
          dailyRaidFirstClearAt: nextFirstClearAt,
          dailyRaidFirstClearDate: nextFirstClearDate,
          dailyFriendlyRewardCount: nextFriendlyCount,
          dailyResetDate: wibDate,
          updatedAt: nowMs,
        })
        .onConflictDoUpdate({
          target: characterMpMeta.characterId,
          set: {
            honorTokens: sql`${characterMpMeta.honorTokens} + ${reward.honorTokensGained}`,
            dailyRaidFirstClearAt: nextFirstClearAt,
            dailyRaidFirstClearDate: nextFirstClearDate,
            dailyFriendlyRewardCount: nextFriendlyCount,
            dailyResetDate: wibDate,
            updatedAt: nowMs,
          },
        });

      let mmrDelta = 0;
      let newMmr = 0;
      let rankName = getRankByMmr(0).name;
      let promoted = false;

      if (payload.mode === "versus_ranked") {
        const [existingRank] = await tx
          .select()
          .from(multiplayerRanks)
          .where(
            and(
              eq(multiplayerRanks.characterId, charRow.id),
              eq(multiplayerRanks.jlptLevel, payload.jlptLevel),
            ),
          )
          .limit(1);

        const baseRank = existingRank
          ? applyLazyPeriodReset(existingRank, nowMs)
          : {
              mmr: 0,
              peakMmr: 0,
              weeklyMmrGain: 0,
              weeklyPeriodKey: wibWeek,
              monthlyPeriodKey: wibMonth,
            };

        const mmrOutcome = p.draw ? "draw" : p.won ? "win" : "loss";
        const deltaResult = calculateRankedMmrDelta({
          currentMmr: baseRank.mmr,
          peakMmr: baseRank.peakMmr,
          winStreak: existingRank?.winStreak ?? 0,
          demotionShieldLeft: existingRank?.demotionShieldLeft ?? 0,
          opponentMmr: p.opponentMmr ?? baseRank.mmr,
          outcome: mmrOutcome,
          isShadowOpponent: Boolean(p.isShadowOpponent),
        });

        mmrDelta = deltaResult.mmrDelta;
        newMmr = deltaResult.mmrAfter;
        rankName = deltaResult.rankAfter.name;
        promoted = deltaResult.promoted;

        const nextWins = (existingRank?.wins ?? 0) + (p.won ? 1 : 0);
        const nextLosses =
          (existingRank?.losses ?? 0) + (!p.won && !p.draw ? 1 : 0);

        await tx
          .insert(multiplayerRanks)
          .values({
            id: existingRank?.id ?? `mpr-${randomUUID()}`,
            characterId: charRow.id,
            jlptLevel: payload.jlptLevel,
            mmr: deltaResult.mmrAfter,
            peakMmr: deltaResult.peakMmr,
            weeklyMmrGain: baseRank.weeklyMmrGain + Math.max(0, mmrDelta),
            weeklyPeriodKey: wibWeek,
            monthlyPeriodKey: wibMonth,
            wins: nextWins,
            losses: nextLosses,
            winStreak: deltaResult.nextWinStreak,
            demotionShieldLeft: deltaResult.nextDemotionShieldLeft,
            updatedAt: nowMs,
          })
          .onConflictDoUpdate({
            target: [multiplayerRanks.characterId, multiplayerRanks.jlptLevel],
            set: {
              mmr: deltaResult.mmrAfter,
              peakMmr: deltaResult.peakMmr,
              weeklyMmrGain: baseRank.weeklyMmrGain + Math.max(0, mmrDelta),
              weeklyPeriodKey: wibWeek,
              monthlyPeriodKey: wibMonth,
              wins: nextWins,
              losses: nextLosses,
              winStreak: deltaResult.nextWinStreak,
              demotionShieldLeft: deltaResult.nextDemotionShieldLeft,
              updatedAt: nowMs,
            },
          });

        // Simpan rekaman Shadow Opponent jika match valid & tanpa flag anti-bot
        if (
          payload.roundsPlayed >= 5 &&
          !p.suspiciousSpeedFlag &&
          p.roundTimings &&
          p.roundTimings.length >= 5
        ) {
          await tx.insert(shadowRecordings).values({
            id: `shd-${randomUUID()}`,
            characterId: charRow.id,
            characterName: charRow.name,
            heroId: resolveHeroId(charRow.heroId, charRow.gender),
            gender: charRow.gender,
            jlptLevel: payload.jlptLevel,
            mmrSnapshot: deltaResult.mmrAfter,
            equippedCosmeticsJson: JSON.stringify({
              titleId: existingMeta?.equippedTitleId ?? null,
              frameId: existingMeta?.equippedFrameId ?? null,
              auraId: existingMeta?.equippedAuraId ?? null,
            }),
            roundTimingsJson: JSON.stringify(p.roundTimings),
            createdAt: nowMs,
          });

          const overflowRows = await tx
            .select({ id: shadowRecordings.id })
            .from(shadowRecordings)
            .where(eq(shadowRecordings.jlptLevel, payload.jlptLevel))
            .orderBy(desc(shadowRecordings.createdAt))
            .limit(50)
            .offset(SHADOW_MAX_PER_JLPT);

          if (overflowRows.length > 0) {
            await tx.delete(shadowRecordings).where(
              inArray(
                shadowRecordings.id,
                overflowRows.map((r) => r.id),
              ),
            );
          }
        }
      }

      results[charRow.id] = {
        expGained: reward.expGained,
        coinsGained: reward.coinsGained,
        honorTokensGained: reward.honorTokensGained,
        mvpBonusTokens: reward.mvpBonusTokens,
        dailyFirstClearApplied: reward.dailyFirstClearApplied,
        friendlyLimitReached: reward.friendlyLimitReached,
        leveledUp: expResult.leveledUp,
        newLevel: expResult.level,
        mmrDelta,
        newMmr,
        rankName,
        promoted,
      };
    }

    return { alreadyFinalized: false, results };
  });
}

export async function saveMatchMistakesToFsrs(
  characterId: string,
  matchId: string,
  nowMs = Date.now(),
): Promise<{ ok: true; savedCount: number; matchId: string } | { ok: false }> {
  const [matchRow] = await db
    .select({
      id: multiplayerMatches.id,
      resultSummaryJson: multiplayerMatches.resultSummaryJson,
    })
    .from(multiplayerMatches)
    .where(eq(multiplayerMatches.id, matchId))
    .limit(1);

  if (!matchRow) return { ok: false };

  let mistakes: VerifiedMatchMistake[] = [];
  try {
    const parsed = JSON.parse(matchRow.resultSummaryJson) as {
      mistakesByCharacter?: Record<string, VerifiedMatchMistake[]>;
    };
    const rawList = parsed.mistakesByCharacter?.[characterId];
    if (Array.isArray(rawList)) {
      mistakes = rawList;
    }
  } catch {
    return { ok: false };
  }

  if (mistakes.length === 0) {
    return { ok: true, savedCount: 0, matchId };
  }

  const savedCount = await db.transaction(async (tx) => {
    let count = 0;
    const seenKeys = new Set<string>();

    for (const item of mistakes) {
      if (seenKeys.has(item.cardKey)) continue;
      seenKeys.add(item.cardKey);

      const [existingSrs] = await tx
        .select()
        .from(srsCards)
        .where(
          and(
            eq(srsCards.characterId, characterId),
            eq(srsCards.cardKey, item.cardKey),
          ),
        )
        .limit(1);

      const scheduled = scheduleFsrsCard(existingSrs ?? null, 1, nowMs);

      await tx
        .insert(srsCards)
        .values({
          id: existingSrs?.id ?? `srs-${randomUUID()}`,
          characterId,
          cardKey: item.cardKey,
          sourceType: item.sourceType,
          sourceId: item.sourceId,
          direction: item.direction,
          jlptLevel: item.jlptLevel,
          srsState: scheduled.srsState,
          stability: scheduled.stability,
          difficulty: scheduled.difficulty,
          elapsedDays: scheduled.elapsedDays,
          scheduledDays: scheduled.scheduledDays,
          reps: scheduled.reps,
          lapses: scheduled.lapses,
          lastRating: scheduled.lastRating,
          correctCount: existingSrs?.correctCount ?? 0,
          wrongCount: (existingSrs?.wrongCount ?? 0) + 1,
          nextReviewAt: scheduled.nextReviewAt,
          lastAnsweredAt: scheduled.lastAnsweredAt,
        })
        .onConflictDoUpdate({
          target: [srsCards.characterId, srsCards.cardKey],
          set: {
            srsState: scheduled.srsState,
            stability: scheduled.stability,
            difficulty: scheduled.difficulty,
            elapsedDays: scheduled.elapsedDays,
            scheduledDays: scheduled.scheduledDays,
            reps: scheduled.reps,
            lapses: scheduled.lapses,
            lastRating: scheduled.lastRating,
            wrongCount: (existingSrs?.wrongCount ?? 0) + 1,
            nextReviewAt: scheduled.nextReviewAt,
            lastAnsweredAt: scheduled.lastAnsweredAt,
          },
        });

      if (item.sourceType === "question") {
        const [existingHist] = await tx
          .select()
          .from(learningHistory)
          .where(
            and(
              eq(learningHistory.characterId, characterId),
              eq(learningHistory.questionId, item.sourceId),
            ),
          )
          .limit(1);

        const nextSrs = calculateSrsNextReview(
          nowMs,
          existingHist?.masteryScore ?? 0,
          false,
        );

        await tx
          .insert(learningHistory)
          .values({
            id: existingHist?.id ?? `lh-${randomUUID()}`,
            characterId,
            questionId: item.sourceId,
            correctCount: existingHist?.correctCount ?? 0,
            wrongCount: (existingHist?.wrongCount ?? 0) + 1,
            masteryScore: nextSrs.masteryScore,
            nextReviewAt: nextSrs.nextReviewAt,
            lastAnsweredAt: nowMs,
          })
          .onConflictDoUpdate({
            target: [learningHistory.characterId, learningHistory.questionId],
            set: {
              wrongCount: (existingHist?.wrongCount ?? 0) + 1,
              masteryScore: nextSrs.masteryScore,
              nextReviewAt: nextSrs.nextReviewAt,
              lastAnsweredAt: nowMs,
            },
          });
      }

      count += 1;
    }

    return count;
  });

  return { ok: true, savedCount, matchId };
}

// --- Leaderboard Mingguan (WIB) & All-Time (Tahap 6C.1) ---

export type LeaderboardScope = "weekly" | "alltime";

export interface LeaderboardEntryDTO {
  rankPosition: number | null;
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  mmr: number;
  peakMmr: number;
  weeklyMmrGain: number;
  wins: number;
  losses: number;
  winStreak: number;
  rank: MpRankTier;
  titleLabel: string | null;
  titleBadgeClass: string | null;
  frameMeta: HonorFrameMeta | null;
}

export interface LeaderboardResultDTO {
  jlptLevel: JlptLevel;
  scope: LeaderboardScope;
  weekKey: string;
  monthKey: string;
  entries: LeaderboardEntryDTO[];
  selfEntry: LeaderboardEntryDTO | null;
}

function hydrateTitleAndFrame(
  equippedTitleId: string | null | undefined,
  equippedFrameId: string | null | undefined,
  itemMap: Map<string, { type: HonorItemType; meta: ParsedHonorAssetMeta }>,
): {
  titleLabel: string | null;
  titleBadgeClass: string | null;
  frameMeta: HonorFrameMeta | null;
} {
  let titleLabel: string | null = null;
  let titleBadgeClass: string | null = null;
  let frameMeta: HonorFrameMeta | null = null;

  if (equippedTitleId) {
    const t = itemMap.get(equippedTitleId);
    if (t && t.type === "title") {
      titleLabel = t.meta.label ?? equippedTitleId;
      titleBadgeClass =
        t.meta.badgeClass ??
        "border-slate-600/70 bg-slate-800/80 text-slate-100";
    }
  }
  if (equippedFrameId) {
    const f = itemMap.get(equippedFrameId);
    if (f && f.type === "frame") {
      frameMeta = {
        borderClass: f.meta.borderClass ?? "border-gold-400/70",
        ringClass: f.meta.ringClass ?? "ring-2 ring-gold-400/40",
        glowHex: f.meta.glowHex ?? "#fbbf24",
      };
    }
  }

  return { titleLabel, titleBadgeClass, frameMeta };
}

export async function getMultiplayerLeaderboard(params: {
  jlptLevel: JlptLevel;
  scope: LeaderboardScope;
  characterId: string;
  nowMs?: number;
}): Promise<LeaderboardResultDTO> {
  const nowMs = params.nowMs ?? Date.now();
  const weekKey = getWibWeeklyPeriodKey(nowMs);
  const monthKey = getWibMonthlyPeriodKey(nowMs);

  const [shopRows, rawRankRows, selfCharRows, selfMetaRows, selfRankRows] =
    await Promise.all([
      db
        .select({
          id: honorShopItems.id,
          type: honorShopItems.type,
          assetMetaJson: honorShopItems.assetMetaJson,
        })
        .from(honorShopItems)
        .limit(100),
      params.scope === "weekly"
        ? db
            .select({
              characterId: multiplayerRanks.characterId,
              name: characters.name,
              heroId: characters.heroId,
              gender: characters.gender,
              level: characters.level,
              mmr: multiplayerRanks.mmr,
              peakMmr: multiplayerRanks.peakMmr,
              weeklyMmrGain: multiplayerRanks.weeklyMmrGain,
              weeklyPeriodKey: multiplayerRanks.weeklyPeriodKey,
              monthlyPeriodKey: multiplayerRanks.monthlyPeriodKey,
              wins: multiplayerRanks.wins,
              losses: multiplayerRanks.losses,
              winStreak: multiplayerRanks.winStreak,
              equippedTitleId: characterMpMeta.equippedTitleId,
              equippedFrameId: characterMpMeta.equippedFrameId,
            })
            .from(multiplayerRanks)
            .innerJoin(
              characters,
              eq(multiplayerRanks.characterId, characters.id),
            )
            .leftJoin(
              characterMpMeta,
              eq(multiplayerRanks.characterId, characterMpMeta.characterId),
            )
            .where(
              and(
                eq(multiplayerRanks.jlptLevel, params.jlptLevel),
                eq(multiplayerRanks.weeklyPeriodKey, weekKey),
                gt(multiplayerRanks.weeklyMmrGain, 0),
              ),
            )
            .orderBy(
              desc(multiplayerRanks.weeklyMmrGain),
              desc(multiplayerRanks.mmr),
            )
            .limit(50)
        : db
            .select({
              characterId: multiplayerRanks.characterId,
              name: characters.name,
              heroId: characters.heroId,
              gender: characters.gender,
              level: characters.level,
              mmr: multiplayerRanks.mmr,
              peakMmr: multiplayerRanks.peakMmr,
              weeklyMmrGain: multiplayerRanks.weeklyMmrGain,
              weeklyPeriodKey: multiplayerRanks.weeklyPeriodKey,
              monthlyPeriodKey: multiplayerRanks.monthlyPeriodKey,
              wins: multiplayerRanks.wins,
              losses: multiplayerRanks.losses,
              winStreak: multiplayerRanks.winStreak,
              equippedTitleId: characterMpMeta.equippedTitleId,
              equippedFrameId: characterMpMeta.equippedFrameId,
            })
            .from(multiplayerRanks)
            .innerJoin(
              characters,
              eq(multiplayerRanks.characterId, characters.id),
            )
            .leftJoin(
              characterMpMeta,
              eq(multiplayerRanks.characterId, characterMpMeta.characterId),
            )
            .where(eq(multiplayerRanks.jlptLevel, params.jlptLevel))
            .orderBy(desc(multiplayerRanks.mmr), desc(multiplayerRanks.wins))
            .limit(100),
      db
        .select({
          id: characters.id,
          name: characters.name,
          heroId: characters.heroId,
          gender: characters.gender,
          level: characters.level,
        })
        .from(characters)
        .where(eq(characters.id, params.characterId))
        .limit(1),
      db
        .select({
          equippedTitleId: characterMpMeta.equippedTitleId,
          equippedFrameId: characterMpMeta.equippedFrameId,
        })
        .from(characterMpMeta)
        .where(eq(characterMpMeta.characterId, params.characterId))
        .limit(1),
      db
        .select()
        .from(multiplayerRanks)
        .where(
          and(
            eq(multiplayerRanks.characterId, params.characterId),
            eq(multiplayerRanks.jlptLevel, params.jlptLevel),
          ),
        )
        .limit(1),
    ]);

  const itemMap = new Map<
    string,
    { type: HonorItemType; meta: ParsedHonorAssetMeta }
  >();
  for (const row of shopRows) {
    itemMap.set(row.id, {
      type: row.type,
      meta: parseHonorAssetMeta(row.assetMetaJson),
    });
  }

  const normalizedRows = rawRankRows.map((row) => {
    const effective = applyLazyPeriodReset(row, nowMs);
    const hydrated = hydrateTitleAndFrame(
      row.equippedTitleId,
      row.equippedFrameId,
      itemMap,
    );
    return {
      characterId: row.characterId,
      name: row.name,
      heroId: resolveHeroId(row.heroId, row.gender),
      gender: row.gender,
      level: row.level,
      mmr: effective.mmr,
      peakMmr: effective.peakMmr,
      weeklyMmrGain: effective.weeklyMmrGain,
      wins: row.wins,
      losses: row.losses,
      winStreak: row.winStreak,
      rank: getRankByMmr(effective.mmr),
      ...hydrated,
    };
  });

  if (params.scope === "alltime") {
    normalizedRows.sort((a, b) => {
      if (b.mmr !== a.mmr) return b.mmr - a.mmr;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.peakMmr - a.peakMmr;
    });
  } else {
    normalizedRows.sort((a, b) => {
      if (b.weeklyMmrGain !== a.weeklyMmrGain) {
        return b.weeklyMmrGain - a.weeklyMmrGain;
      }
      return b.mmr - a.mmr;
    });
  }

  const entries: LeaderboardEntryDTO[] = normalizedRows
    .slice(0, 50)
    .map((row, idx) => ({
      rankPosition: idx + 1,
      ...row,
    }));

  const selfInTop =
    entries.find((e) => e.characterId === params.characterId) ?? null;

  let selfEntry: LeaderboardEntryDTO | null = selfInTop;
  if (!selfEntry) {
    const selfChar = selfCharRows[0];
    if (selfChar) {
      const selfMeta = selfMetaRows[0];
      const selfRank = selfRankRows[0];
      const effective = selfRank
        ? applyLazyPeriodReset(selfRank, nowMs)
        : { mmr: 0, peakMmr: 0, weeklyMmrGain: 0 };
      const hydrated = hydrateTitleAndFrame(
        selfMeta?.equippedTitleId,
        selfMeta?.equippedFrameId,
        itemMap,
      );
      selfEntry = {
        rankPosition: null,
        characterId: selfChar.id,
        name: selfChar.name,
        heroId: resolveHeroId(selfChar.heroId, selfChar.gender),
        gender: selfChar.gender,
        level: selfChar.level,
        mmr: effective.mmr,
        peakMmr: effective.peakMmr,
        weeklyMmrGain: effective.weeklyMmrGain,
        wins: selfRank?.wins ?? 0,
        losses: selfRank?.losses ?? 0,
        winStreak: selfRank?.winStreak ?? 0,
        rank: getRankByMmr(effective.mmr),
        ...hydrated,
      };
    }
  }

  return {
    jlptLevel: params.jlptLevel,
    scope: params.scope,
    weekKey,
    monthKey,
    entries,
    selfEntry,
  };
}

// --- Honor Shop Kosmetik (Tahap 6C.2) ---

export interface HonorShopCatalogItemDTO {
  id: string;
  name: string;
  type: HonorItemType;
  priceTokens: number;
  assetMeta: ParsedHonorAssetMeta;
  owned: boolean;
  equipped: boolean;
}

export interface HonorShopCatalogResult {
  honorTokens: number;
  equipped: {
    titleId: string | null;
    frameId: string | null;
    auraId: string | null;
  };
  items: HonorShopCatalogItemDTO[];
}

export async function getHonorShopCatalog(
  characterId: string,
): Promise<HonorShopCatalogResult> {
  const [itemRows, ownedRows, metaRows] = await Promise.all([
    db.select().from(honorShopItems).limit(100),
    db
      .select({ itemId: characterCosmetics.itemId })
      .from(characterCosmetics)
      .where(eq(characterCosmetics.characterId, characterId))
      .limit(100),
    db
      .select({
        honorTokens: characterMpMeta.honorTokens,
        equippedTitleId: characterMpMeta.equippedTitleId,
        equippedFrameId: characterMpMeta.equippedFrameId,
        equippedAuraId: characterMpMeta.equippedAuraId,
      })
      .from(characterMpMeta)
      .where(eq(characterMpMeta.characterId, characterId))
      .limit(1),
  ]);

  const ownedSet = new Set(ownedRows.map((r) => r.itemId));
  const meta = metaRows[0];
  const equippedTitleId = meta?.equippedTitleId ?? null;
  const equippedFrameId = meta?.equippedFrameId ?? null;
  const equippedAuraId = meta?.equippedAuraId ?? null;

  const typeOrder: Record<HonorItemType, number> = {
    title: 0,
    frame: 1,
    aura: 2,
    emote_pack: 3,
  };

  const items: HonorShopCatalogItemDTO[] = itemRows
    .map((row) => {
      const owned = ownedSet.has(row.id);
      const equipped =
        (row.type === "title" && equippedTitleId === row.id) ||
        (row.type === "frame" && equippedFrameId === row.id) ||
        (row.type === "aura" && equippedAuraId === row.id);
      return {
        id: row.id,
        name: row.name,
        type: row.type,
        priceTokens: row.priceTokens,
        assetMeta: parseHonorAssetMeta(row.assetMetaJson),
        owned,
        equipped,
      };
    })
    .sort((a, b) => {
      if (typeOrder[a.type] !== typeOrder[b.type]) {
        return typeOrder[a.type] - typeOrder[b.type];
      }
      return a.priceTokens - b.priceTokens;
    });

  return {
    honorTokens: meta?.honorTokens ?? 0,
    equipped: {
      titleId: equippedTitleId,
      frameId: equippedFrameId,
      auraId: equippedAuraId,
    },
    items,
  };
}

export async function buyHonorShopItem(
  characterId: string,
  itemId: string,
  nowMs = Date.now(),
): Promise<
  | { ok: true; honorTokens: number; itemId: string }
  | {
      ok: false;
      status: 400 | 404 | 409;
      code: "VALIDATION_ERROR" | "NOT_FOUND" | "CONFLICT";
      message: string;
    }
> {
  return db.transaction(async (tx) => {
    const [item] = await tx
      .select()
      .from(honorShopItems)
      .where(eq(honorShopItems.id, itemId))
      .limit(1);

    if (!item) {
      return {
        ok: false,
        status: 404,
        code: "NOT_FOUND",
        message: "Item kosmetik tidak ditemukan.",
      };
    }

    const [alreadyOwned] = await tx
      .select({ id: characterCosmetics.id })
      .from(characterCosmetics)
      .where(
        and(
          eq(characterCosmetics.characterId, characterId),
          eq(characterCosmetics.itemId, itemId),
        ),
      )
      .limit(1);

    if (alreadyOwned) {
      return {
        ok: false,
        status: 409,
        code: "CONFLICT",
        message: "Kosmetik ini sudah dimiliki.",
      };
    }

    const debited = await tx
      .update(characterMpMeta)
      .set({
        honorTokens: sql`${characterMpMeta.honorTokens} - ${item.priceTokens}`,
        updatedAt: nowMs,
      })
      .where(
        and(
          eq(characterMpMeta.characterId, characterId),
          gte(characterMpMeta.honorTokens, item.priceTokens),
        ),
      )
      .returning({ honorTokens: characterMpMeta.honorTokens });

    const updatedMeta = debited[0];
    if (!updatedMeta) {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Honor Token tidak mencukupi.",
      };
    }

    await tx.insert(characterCosmetics).values({
      id: `cos-${randomUUID()}`,
      characterId,
      itemId,
      unlockedAt: nowMs,
    });

    return {
      ok: true,
      honorTokens: updatedMeta.honorTokens,
      itemId,
    };
  });
}

export async function equipHonorCosmetic(
  characterId: string,
  params: { type: "title" | "frame" | "aura"; itemId: string | null },
  nowMs = Date.now(),
): Promise<
  | { ok: true; cosmetics: EquippedCosmeticsSnapshot }
  | { ok: false; status: 400; code: "VALIDATION_ERROR"; message: string }
> {
  if (params.itemId !== null) {
    const [owned] = await db
      .select({
        itemId: honorShopItems.id,
        type: honorShopItems.type,
      })
      .from(characterCosmetics)
      .innerJoin(
        honorShopItems,
        eq(characterCosmetics.itemId, honorShopItems.id),
      )
      .where(
        and(
          eq(characterCosmetics.characterId, characterId),
          eq(characterCosmetics.itemId, params.itemId),
        ),
      )
      .limit(1);

    if (!owned || owned.type !== params.type) {
      return {
        ok: false,
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Kosmetik belum dimiliki atau tipe slot tidak sesuai.",
      };
    }
  }

  const wibDate = getWibDateKey(nowMs);
  const updateFields =
    params.type === "title"
      ? { equippedTitleId: params.itemId, updatedAt: nowMs }
      : params.type === "frame"
        ? { equippedFrameId: params.itemId, updatedAt: nowMs }
        : { equippedAuraId: params.itemId, updatedAt: nowMs };

  await db
    .insert(characterMpMeta)
    .values({
      characterId,
      honorTokens: 0,
      equippedTitleId: params.type === "title" ? params.itemId : null,
      equippedFrameId: params.type === "frame" ? params.itemId : null,
      equippedAuraId: params.type === "aura" ? params.itemId : null,
      dailyRaidFirstClearAt: null,
      dailyRaidFirstClearDate: null,
      dailyFriendlyRewardCount: 0,
      dailyResetDate: wibDate,
      updatedAt: nowMs,
    })
    .onConflictDoUpdate({
      target: characterMpMeta.characterId,
      set: updateFields,
    });

  const summary = await getCharacterMultiplayerSummary(characterId, nowMs);
  return { ok: true, cosmetics: summary.cosmetics };
}
