import { and, desc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import {
  type CharacterGender,
  db,
  HERO_IDS,
  type HeroId,
  honorShopItems,
  type JlptLevel,
  shadowRecordings,
} from "@/db";
import { getHeroGender, resolveHeroId } from "./assets";
import {
  EMPTY_EQUIPPED_COSMETICS,
  type EquippedCosmeticsSnapshot,
  parseHonorAssetMeta,
} from "./mp-cosmetics";
import { getRankByMmr, type MpRankTier } from "./mp-ranking";

export interface GhostRoundTiming {
  correct: boolean;
  answerMs: number;
}

export interface GhostOpponentProfile {
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  jlptLevel: JlptLevel;
  mmr: number;
  isSynthetic: boolean;
  cosmetics: EquippedCosmeticsSnapshot;
  roundTimings: GhostRoundTiming[];
}

const SYNTHETIC_CALIBRATION: Record<
  MpRankTier["id"],
  { name: string; accuracy: number; baseMs: number }
> = {
  minarai: { name: "Kage Minarai", accuracy: 0.55, baseMs: 5500 },
  genin: { name: "Kage Genin", accuracy: 0.63, baseMs: 4800 },
  chunin: { name: "Kage Chunin", accuracy: 0.7, baseMs: 4100 },
  jonin: { name: "Kage Jonin", accuracy: 0.78, baseMs: 3400 },
  shogun: { name: "Kage Shogun", accuracy: 0.84, baseMs: 2800 },
  aruji: { name: "Kage Aruji", accuracy: 0.9, baseMs: 2200 },
};

function createSeededRng(seed: number): () => number {
  let state = Math.floor(Math.abs(seed)) >>> 0 || 1337;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

/**
 * Menghasilkan profil Shadow NPC deterministik untuk cold-start Ranked 1v1
 * agar antrean tidak pernah kosong bahkan pada hari pertama rilis.
 */
export function buildSyntheticGhostProfile(
  jlptLevel: JlptLevel,
  mmr: number,
  seed = 1,
): GhostOpponentProfile {
  const safeMmr = Math.max(0, Math.floor(mmr));
  const tier = getRankByMmr(safeMmr);
  const cal = SYNTHETIC_CALIBRATION[tier.id];
  const safeSeed = Math.max(1, Math.floor(Math.abs(seed)));
  const rng = createSeededRng(
    safeSeed * 97 + safeMmr + jlptLevel.charCodeAt(1),
  );
  const heroId: HeroId = HERO_IDS[safeSeed % HERO_IDS.length] ?? "kenji";
  const gender: CharacterGender = getHeroGender(heroId);

  const roundTimings: GhostRoundTiming[] = [];
  for (let i = 0; i < 11; i += 1) {
    const correct = rng() < cal.accuracy;
    const spread = Math.round((rng() - 0.5) * 1600);
    const answerMs = Math.max(1200, Math.min(9000, cal.baseMs + spread));
    roundTimings.push({ correct, answerMs });
  }

  return {
    characterId: `shadow-npc-${tier.id}-${safeSeed}`,
    name: cal.name,
    heroId,
    gender,
    jlptLevel,
    mmr: safeMmr,
    isSynthetic: true,
    cosmetics: { ...EMPTY_EQUIPPED_COSMETICS, unlockedEmotePacks: [] },
    roundTimings,
  };
}

function parseRoundTimings(raw: string): GhostRoundTiming[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length < 5) return null;
    const out: GhostRoundTiming[] = [];
    for (const item of parsed) {
      if (
        !item ||
        typeof item !== "object" ||
        typeof (item as GhostRoundTiming).correct !== "boolean" ||
        typeof (item as GhostRoundTiming).answerMs !== "number" ||
        !Number.isFinite((item as GhostRoundTiming).answerMs)
      ) {
        return null;
      }
      out.push({
        correct: (item as GhostRoundTiming).correct,
        answerMs: Math.max(
          900,
          Math.min(12_000, Math.round((item as GhostRoundTiming).answerMs)),
        ),
      });
    }
    return out;
  } catch {
    return null;
  }
}

async function hydrateCosmeticsFromJson(
  raw: string,
): Promise<EquippedCosmeticsSnapshot> {
  const base: EquippedCosmeticsSnapshot = {
    ...EMPTY_EQUIPPED_COSMETICS,
    unlockedEmotePacks: [],
  };
  let parsed: {
    titleId?: string | null;
    frameId?: string | null;
    auraId?: string | null;
  };
  try {
    parsed = JSON.parse(raw) as typeof parsed;
  } catch {
    return base;
  }

  const ids = [parsed.titleId, parsed.frameId, parsed.auraId].filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
  if (ids.length === 0) return base;

  const items = await db
    .select({
      id: honorShopItems.id,
      type: honorShopItems.type,
      assetMetaJson: honorShopItems.assetMetaJson,
    })
    .from(honorShopItems)
    .where(inArray(honorShopItems.id, ids))
    .limit(10);

  for (const row of items) {
    const meta = parseHonorAssetMeta(row.assetMetaJson);
    if (row.type === "title" && parsed.titleId === row.id) {
      base.titleId = row.id;
      base.titleLabel = meta.label ?? row.id;
      base.titleBadgeClass =
        meta.badgeClass ?? "border-slate-600/70 bg-slate-800/80 text-slate-100";
    } else if (row.type === "frame" && parsed.frameId === row.id) {
      base.frameId = row.id;
      base.frameMeta = {
        borderClass: meta.borderClass ?? "border-gold-400/70",
        ringClass: meta.ringClass ?? "ring-2 ring-gold-400/40",
        glowHex: meta.glowHex ?? "#fbbf24",
      };
    } else if (row.type === "aura" && parsed.auraId === row.id) {
      base.auraId = row.id;
      base.auraColorHex = meta.colorHex ?? "#fbbf24";
    }
  }

  return base;
}

export async function selectGhostOpponent(params: {
  jlptLevel: JlptLevel;
  mmr: number;
  excludeCharacterId: string;
  rng?: () => number;
}): Promise<{
  source: "recording" | "synthetic";
  ghost: GhostOpponentProfile;
}> {
  const rng = params.rng ?? Math.random;
  const safeMmr = Math.max(0, Math.floor(params.mmr));

  const queryRange = async (radius: number) =>
    db
      .select({
        characterId: shadowRecordings.characterId,
        characterName: shadowRecordings.characterName,
        heroId: shadowRecordings.heroId,
        gender: shadowRecordings.gender,
        jlptLevel: shadowRecordings.jlptLevel,
        mmrSnapshot: shadowRecordings.mmrSnapshot,
        equippedCosmeticsJson: shadowRecordings.equippedCosmeticsJson,
        roundTimingsJson: shadowRecordings.roundTimingsJson,
      })
      .from(shadowRecordings)
      .where(
        and(
          eq(shadowRecordings.jlptLevel, params.jlptLevel),
          ne(shadowRecordings.characterId, params.excludeCharacterId),
          gte(shadowRecordings.mmrSnapshot, Math.max(0, safeMmr - radius)),
          lte(shadowRecordings.mmrSnapshot, safeMmr + radius),
        ),
      )
      .orderBy(desc(shadowRecordings.createdAt))
      .limit(20);

  let candidates = await queryRange(200);
  if (candidates.length === 0) {
    candidates = await queryRange(500);
  }

  const valid = candidates
    .map((row) => {
      const timings = parseRoundTimings(row.roundTimingsJson);
      return timings ? { row, timings } : null;
    })
    .filter(
      (
        entry,
      ): entry is {
        row: (typeof candidates)[number];
        timings: GhostRoundTiming[];
      } => entry !== null,
    );

  if (valid.length === 0) {
    const seed = Math.max(1, Math.floor(rng() * 10_000));
    return {
      source: "synthetic",
      ghost: buildSyntheticGhostProfile(params.jlptLevel, safeMmr, seed),
    };
  }

  const pickIdx = Math.min(
    valid.length - 1,
    Math.max(0, Math.floor(rng() * valid.length)),
  );
  const picked = valid[pickIdx] ?? valid[0];
  if (!picked) {
    return {
      source: "synthetic",
      ghost: buildSyntheticGhostProfile(params.jlptLevel, safeMmr, 1),
    };
  }

  const cosmetics = await hydrateCosmeticsFromJson(
    picked.row.equippedCosmeticsJson,
  );
  return {
    source: "recording",
    ghost: {
      characterId: `shadow-${picked.row.characterId}`,
      name: `Kage ${picked.row.characterName}`,
      heroId: resolveHeroId(picked.row.heroId, picked.row.gender),
      gender: picked.row.gender,
      jlptLevel: picked.row.jlptLevel,
      mmr: picked.row.mmrSnapshot,
      isSynthetic: false,
      cosmetics,
      roundTimings: picked.timings,
    },
  };
}
