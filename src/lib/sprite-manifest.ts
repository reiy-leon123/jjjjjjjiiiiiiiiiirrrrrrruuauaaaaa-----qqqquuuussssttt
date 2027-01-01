import fs from "node:fs";
import path from "node:path";
import type { CharacterGender, HeroId, JlptLevel } from "@/db/schema";
import staticManifest from "./asset-manifest.generated.json";
import { getAssetBaseUrl, resolveAssetUrl } from "./asset-url";

export interface CharacterSpriteManifest {
  portrait: string | null;
  idle: string[];
  run: string[];
  attack: string[];
  hurt: string[];
  jump: string[];
  skill: string[];
  fx: string[];
}

export const HERO_SPRITE_FOLDERS: Record<
  HeroId,
  { dir: string; prefix: string }
> = {
  kenji: { dir: "male", prefix: "male" },
  yuki: { dir: "female", prefix: "female" },
  fist: { dir: "fist", prefix: "fist" },
  onmyouji: { dir: "onmyouji", prefix: "onmyouji" },
};

const EMPTY_CHARACTER_SPRITE_MANIFEST: CharacterSpriteManifest = {
  portrait: null,
  idle: [],
  run: [],
  attack: [],
  hurt: [],
  jump: [],
  skill: [],
  fx: [],
};

function normalizeManifestHeroId(
  heroOrGender: HeroId | CharacterGender,
): HeroId {
  if (
    heroOrGender === "kenji" ||
    heroOrGender === "yuki" ||
    heroOrGender === "fist" ||
    heroOrGender === "onmyouji"
  ) {
    return heroOrGender;
  }
  return heroOrGender === "female" ? "yuki" : "kenji";
}

export interface AdventureAssetManifest {
  character: CharacterSpriteManifest;
  monsters: string[];
  miniBosses: string[];
  captain: string | null;
  boss: string | null;
  bosses: string[];
  backgrounds: {
    far?: string;
    mid?: string;
    ground?: string;
  };
}

const IMAGE_EXTENSIONS = new Set([".webp", ".png"]);
const AUDIO_EXTENSIONS = new Set([".mp3", ".ogg", ".wav"]);
const PUBLIC_ROOT = path.join(process.cwd(), "public");

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

interface CandidateFile {
  publicPath: string;
  baseName: string;
  mtimeMs: number;
}

function readDeduplicatedImages(
  dirAbs: string,
  urlPrefix: string,
): CandidateFile[] {
  if (!fs.existsSync(dirAbs)) return [];
  const byBase = new Map<string, CandidateFile>();

  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) continue;

    const baseName = path.basename(entry.name, ext).toLowerCase();
    const absPath = path.join(dirAbs, entry.name);
    const stat = fs.statSync(absPath);
    const existing = byBase.get(baseName);

    // Pilih berkas terbaru agar sprite baru (.png/.webp) langsung aktif tanpa perlu ubah kode
    if (
      !existing ||
      stat.mtimeMs > existing.mtimeMs ||
      (stat.mtimeMs === existing.mtimeMs && ext === ".webp")
    ) {
      byBase.set(baseName, {
        publicPath: `${urlPrefix}/${entry.name}`,
        baseName,
        mtimeMs: stat.mtimeMs,
      });
    }
  }

  return [...byBase.values()].sort((a, b) =>
    naturalCompare(a.baseName, b.baseName),
  );
}

function matchFrames(files: CandidateFile[], pattern: RegExp): string[] {
  return files.filter((f) => pattern.test(f.baseName)).map((f) => f.publicPath);
}

function mapCharacterManifest(
  manifest: CharacterSpriteManifest,
  baseUrl?: string,
): CharacterSpriteManifest {
  const mapUrl = (p: string) => resolveAssetUrl(p, baseUrl);
  return {
    portrait: manifest.portrait ? mapUrl(manifest.portrait) : null,
    idle: manifest.idle.map(mapUrl),
    run: manifest.run.map(mapUrl),
    attack: manifest.attack.map(mapUrl),
    hurt: manifest.hurt.map(mapUrl),
    jump: manifest.jump.map(mapUrl),
    skill: (manifest.skill ?? []).map(mapUrl),
    fx: (manifest.fx ?? []).map(mapUrl),
  };
}

function mapAdventureManifest(
  manifest: AdventureAssetManifest,
  baseUrl?: string,
): AdventureAssetManifest {
  const mapUrl = (p: string) => resolveAssetUrl(p, baseUrl);
  return {
    character: mapCharacterManifest(manifest.character, baseUrl),
    monsters: manifest.monsters.map(mapUrl),
    miniBosses: manifest.miniBosses.map(mapUrl),
    captain: manifest.captain ? mapUrl(manifest.captain) : null,
    boss: manifest.boss ? mapUrl(manifest.boss) : null,
    bosses: manifest.bosses.map(mapUrl),
    backgrounds: {
      ...(manifest.backgrounds.far
        ? { far: mapUrl(manifest.backgrounds.far) }
        : {}),
      ...(manifest.backgrounds.mid
        ? { mid: mapUrl(manifest.backgrounds.mid) }
        : {}),
      ...(manifest.backgrounds.ground
        ? { ground: mapUrl(manifest.backgrounds.ground) }
        : {}),
    },
  };
}

function isSpecialMonsterBaseName(baseName: string): boolean {
  return (
    baseName.startsWith("boss") ||
    baseName.startsWith("miniboss") ||
    baseName.startsWith("captain")
  );
}

function sortBossFiles(files: CandidateFile[]): string[] {
  return files
    .filter((f) => f.baseName.startsWith("boss"))
    .sort((a, b) => {
      const aPrimary = a.baseName.startsWith("boss-") ? 0 : 1;
      const bPrimary = b.baseName.startsWith("boss-") ? 0 : 1;
      if (aPrimary !== bPrimary) return aPrimary - bPrimary;
      return naturalCompare(a.baseName, b.baseName);
    })
    .map((f) => f.publicPath);
}

function getStaticHeroSpriteData(heroId: HeroId): CharacterSpriteManifest {
  const withHeroes = staticManifest as {
    heroes?: Partial<Record<HeroId, Partial<CharacterSpriteManifest>>>;
    character: Record<CharacterGender, Partial<CharacterSpriteManifest>>;
  };
  const fromHeroes = withHeroes.heroes?.[heroId];
  if (fromHeroes) {
    return {
      portrait: fromHeroes.portrait ?? null,
      idle: fromHeroes.idle ?? [],
      run: fromHeroes.run ?? [],
      attack: fromHeroes.attack ?? [],
      hurt: fromHeroes.hurt ?? [],
      jump: fromHeroes.jump ?? [],
      skill: fromHeroes.skill ?? [],
      fx: fromHeroes.fx ?? [],
    };
  }
  if (heroId === "kenji" || heroId === "yuki") {
    const legacy = withHeroes.character[heroId === "yuki" ? "female" : "male"];
    return {
      portrait: legacy?.portrait ?? null,
      idle: legacy?.idle ?? [],
      run: legacy?.run ?? [],
      attack: legacy?.attack ?? [],
      hurt: legacy?.hurt ?? [],
      jump: legacy?.jump ?? [],
      skill: legacy?.skill ?? [],
      fx: legacy?.fx ?? [],
    };
  }
  return EMPTY_CHARACTER_SPRITE_MANIFEST;
}

function resolveStaticAdventureManifest(
  heroId: HeroId,
  jlptLevel: JlptLevel,
  baseUrl?: string,
): AdventureAssetManifest {
  const charData = getStaticHeroSpriteData(heroId);
  const zoneData = staticManifest.zones[jlptLevel] as {
    monsters: string[];
    miniBosses?: string[];
    captain?: string | null;
    boss: string | null;
    bosses?: string[];
    backgrounds: AdventureAssetManifest["backgrounds"];
  };
  const bosses =
    zoneData.bosses && zoneData.bosses.length > 0
      ? zoneData.bosses
      : zoneData.boss
        ? [zoneData.boss]
        : [];
  return mapAdventureManifest(
    {
      character: charData,
      monsters: zoneData.monsters,
      miniBosses: zoneData.miniBosses ?? [],
      captain: zoneData.captain ?? null,
      boss: zoneData.boss ?? bosses[0] ?? null,
      bosses,
      backgrounds: zoneData.backgrounds,
    },
    baseUrl,
  );
}

export function resolveAdventureAssetManifest(
  heroOrGender: HeroId | CharacterGender,
  jlptLevel: JlptLevel,
  baseUrlOverride?: string,
): AdventureAssetManifest {
  const heroId = normalizeManifestHeroId(heroOrGender);
  const baseUrl = getAssetBaseUrl(baseUrlOverride);
  // Bila memakai Cloudflare R2 atau folder public/ tidak menyertakan aset lokal (mis. di Vercel pasca-migrasi R2),
  // gunakan manifest statis hasil `bun run assets:manifest`.
  if (baseUrl) {
    return resolveStaticAdventureManifest(heroId, jlptLevel, baseUrl);
  }

  const { dir, prefix } = HERO_SPRITE_FOLDERS[heroId];
  const charDir = path.join(PUBLIC_ROOT, "character", dir);
  const charFiles = readDeduplicatedImages(charDir, `/character/${dir}`);

  const portrait =
    charFiles.find((f) => f.baseName === prefix)?.publicPath ?? null;

  // Jangan fallback ke sprite Kenji bila folder hero baru (fist/onmyouji) belum diisi;
  // kembalikan array kosong agar AssetLoader memakai placeholder prosedural unik tanpa 404.
  const character: CharacterSpriteManifest =
    charFiles.length === 0
      ? heroId === "kenji" || heroId === "yuki"
        ? getStaticHeroSpriteData(heroId)
        : EMPTY_CHARACTER_SPRITE_MANIFEST
      : {
          portrait,
          idle: matchFrames(charFiles, new RegExp(`^${prefix}_idle\\d*$`)),
          run: matchFrames(charFiles, new RegExp(`^${prefix}_run\\d*$`)),
          attack: matchFrames(charFiles, new RegExp(`^${prefix}_att\\d*$`)),
          hurt: matchFrames(charFiles, new RegExp(`^${prefix}_hurt\\d*$`)),
          jump: matchFrames(charFiles, new RegExp(`^${prefix}_jump\\d*$`)),
          skill: matchFrames(charFiles, new RegExp(`^${prefix}_skill\\d*$`)),
          fx: matchFrames(charFiles, new RegExp(`^${prefix}_fx\\d*$`)),
        };

  const levelSlug = jlptLevel.toLowerCase();
  const levelMonsterDir = path.join(PUBLIC_ROOT, "monsters", levelSlug);
  const sharedMonsterDir = path.join(PUBLIC_ROOT, "monsters");
  const levelMonsterFiles = readDeduplicatedImages(
    levelMonsterDir,
    `/monsters/${levelSlug}`,
  );
  const sharedMonsterFiles = readDeduplicatedImages(
    sharedMonsterDir,
    "/monsters",
  );

  const regularLevelMonsters = levelMonsterFiles
    .filter((f) => !isSpecialMonsterBaseName(f.baseName))
    .map((f) => f.publicPath);
  const regularSharedMonsters = sharedMonsterFiles
    .filter((f) => !isSpecialMonsterBaseName(f.baseName))
    .map((f) => f.publicPath);
  const monsters =
    regularLevelMonsters.length > 0
      ? regularLevelMonsters
      : regularSharedMonsters;

  const miniBosses = levelMonsterFiles
    .filter((f) => f.baseName.startsWith("miniboss"))
    .map((f) => f.publicPath);

  const captain =
    levelMonsterFiles.find((f) => f.baseName.startsWith("captain"))
      ?.publicPath ?? null;

  const levelBosses = sortBossFiles(levelMonsterFiles);
  const sharedBosses = sortBossFiles(sharedMonsterFiles);
  const bosses = levelBosses.length > 0 ? levelBosses : sharedBosses;
  const boss = bosses[0] ?? null;

  const bgDir = path.join(PUBLIC_ROOT, "backgrounds", levelSlug);
  const bgFiles = readDeduplicatedImages(bgDir, `/backgrounds/${levelSlug}`);
  const backgrounds: AdventureAssetManifest["backgrounds"] = {
    far: bgFiles.find((f) => f.baseName === "far")?.publicPath,
    mid: bgFiles.find((f) => f.baseName === "mid")?.publicPath,
    ground: bgFiles.find((f) => f.baseName === "ground")?.publicPath,
  };

  return mapAdventureManifest(
    { character, monsters, miniBosses, captain, boss, bosses, backgrounds },
    baseUrl,
  );
}

export function resolveAvailableAudioTracks(): string[] {
  const audioDir = path.join(PUBLIC_ROOT, "assets", "audio");
  if (!fs.existsSync(audioDir)) {
    return [...staticManifest.audioTracks];
  }
  const tracks: string[] = [];
  for (const entry of fs.readdirSync(audioDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!AUDIO_EXTENSIONS.has(ext)) continue;
    tracks.push(entry.name);
  }
  if (tracks.length === 0) {
    return [...staticManifest.audioTracks];
  }
  return tracks.sort(naturalCompare);
}
