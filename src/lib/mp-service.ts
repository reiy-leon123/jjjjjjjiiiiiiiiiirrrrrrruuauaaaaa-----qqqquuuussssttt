import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import {
  characterCosmetics,
  characterInventory,
  characterMpMeta,
  characters,
  db,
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
import { calculateExpAndLevelUp, calculateSrsNextReview } from "./combat";
import { scheduleFsrsCard } from "./fsrs";
import {
  EMPTY_EQUIPPED_COSMETICS,
  type EquippedCosmeticsSnapshot,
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

export const COOP_ONIGIRI_ITEM_ID = "item-consumable-onigiri";
export const COOP_TIME_SCROLL_ITEM_ID = "item-consumable-time-scroll";
const SHADOW_MAX_PER_JLPT = 200;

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
  roundsPlayed: number;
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
      const isDailyFirstClear =
        payload.mode === "coop_raid" &&
        p.won &&
        existingMeta?.dailyRaidFirstClearDate !== wibDate;

      const reward = calculateMultiplayerRewards({
        mode: payload.mode,
        jlptLevel: payload.jlptLevel,
        won: p.won,
        correctCount: p.correctCount,
        isDailyFirstClear,
        hasMvpAward: Boolean(p.hasMvpAward),
        isShadowOpponent: Boolean(p.isShadowOpponent),
        isWalkover: Boolean(p.isWalkover),
        dailyFriendlyRewardCount: dailyFriendlyCount,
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
          coins: charRow.coins + reward.coinsGained,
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
