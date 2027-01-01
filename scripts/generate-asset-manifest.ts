/**
 * bun run assets:manifest
 *
 * Membangkitkan manifest statis `src/lib/asset-manifest.generated.json` dari
 * aset produksi di `public/`. Manifest ini membuat Aruji Quest tetap mengetahui
 * daftar sprite, background, dan 74 track audio meskipun aset `public/` dipindah
 * ke Cloudflare R2 dan dikecualikan dari deployment Vercel.
 */

import fs from "node:fs";
import path from "node:path";
import {
  type CharacterGender,
  HERO_IDS,
  type HeroId,
  type JlptLevel,
} from "../src/db/schema";
import {
  JAPANESE_VOICE_PACK_IDS,
  type JapaneseVoicePack,
} from "../src/lib/dojo-audio";
import {
  type AdventureAssetManifest,
  type CharacterSpriteManifest,
  HERO_SPRITE_FOLDERS,
} from "../src/lib/sprite-manifest";
import { collectProductionAssets } from "./lib/production-assets";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const OUTPUT_PATH = path.join(
  ROOT_DIR,
  "src",
  "lib",
  "asset-manifest.generated.json",
);
const HERO_SPRITES_OUTPUT_PATH = path.join(
  ROOT_DIR,
  "src",
  "lib",
  "hero-sprites.generated.json",
);

const IMAGE_EXTENSIONS = new Set([".webp", ".png"]);
const AUDIO_EXTENSIONS = new Set([".mp3", ".ogg", ".wav"]);
const LEVELS: readonly JlptLevel[] = ["N5", "N4", "N3", "N2", "N1"];

interface StaticAssetManifestFile {
  character: Record<CharacterGender, CharacterSpriteManifest>;
  heroes: Record<HeroId, CharacterSpriteManifest>;
  zones: Record<
    JlptLevel,
    Pick<
      AdventureAssetManifest,
      "monsters" | "miniBosses" | "captain" | "boss" | "bosses" | "backgrounds"
    >
  >;
  audioTracks: string[];
  jaAudioFiles: string[];
  jaVoicePacks: Record<JapaneseVoicePack, number>;
  jaReadingVoicePacks: Record<JapaneseVoicePack, number>;
  productionSummary: {
    fileCount: number;
    totalBytes: number;
  };
}

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

interface Candidate {
  publicPath: string;
  baseName: string;
  mtimeMs: number;
}

function scanImages(dirAbs: string, urlPrefix: string): Candidate[] {
  if (!fs.existsSync(dirAbs)) return [];
  const byBase = new Map<string, Candidate>();
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) continue;

    const baseName = path.basename(entry.name, ext).toLowerCase();
    const stat = fs.statSync(path.join(dirAbs, entry.name));
    const existing = byBase.get(baseName);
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

function matchFrames(files: Candidate[], pattern: RegExp): string[] {
  return files.filter((f) => pattern.test(f.baseName)).map((f) => f.publicPath);
}

function isSpecialMonsterBase(baseName: string): boolean {
  return (
    baseName.startsWith("boss") ||
    baseName.startsWith("miniboss") ||
    baseName.startsWith("captain")
  );
}

function sortBossCandidates(files: Candidate[]): string[] {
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

export function buildStaticAssetManifest(
  publicRoot = PUBLIC_DIR,
): StaticAssetManifestFile {
  const heroes = {} as Record<HeroId, CharacterSpriteManifest>;

  for (const heroId of HERO_IDS) {
    const { dir, prefix } = HERO_SPRITE_FOLDERS[heroId];
    const files = scanImages(
      path.join(publicRoot, "character", dir),
      `/character/${dir}`,
    );
    heroes[heroId] = {
      portrait: files.find((f) => f.baseName === prefix)?.publicPath ?? null,
      idle: matchFrames(files, new RegExp(`^${prefix}_idle\\d*$`)),
      run: matchFrames(files, new RegExp(`^${prefix}_run\\d*$`)),
      attack: matchFrames(files, new RegExp(`^${prefix}_att\\d*$`)),
      hurt: matchFrames(files, new RegExp(`^${prefix}_hurt\\d*$`)),
      jump: matchFrames(files, new RegExp(`^${prefix}_jump\\d*$`)),
      skill: matchFrames(files, new RegExp(`^${prefix}_skill\\d*$`)),
      fx: matchFrames(files, new RegExp(`^${prefix}_fx\\d*$`)),
    };
  }

  const character: Record<CharacterGender, CharacterSpriteManifest> = {
    male: heroes.kenji,
    female: heroes.yuki,
  };

  const sharedMonsters = scanImages(
    path.join(publicRoot, "monsters"),
    "/monsters",
  );
  const regularShared = sharedMonsters
    .filter((f) => !isSpecialMonsterBase(f.baseName))
    .map((f) => f.publicPath);
  const sharedBosses = sortBossCandidates(sharedMonsters);

  const zones = {} as StaticAssetManifestFile["zones"];
  for (const level of LEVELS) {
    const slug = level.toLowerCase();
    const levelMonsters = scanImages(
      path.join(publicRoot, "monsters", slug),
      `/monsters/${slug}`,
    );
    const regularLevel = levelMonsters
      .filter((f) => !isSpecialMonsterBase(f.baseName))
      .map((f) => f.publicPath);
    const miniBosses = levelMonsters
      .filter((f) => f.baseName.startsWith("miniboss"))
      .map((f) => f.publicPath);
    const captain =
      levelMonsters.find((f) => f.baseName.startsWith("captain"))?.publicPath ??
      null;
    const levelBosses = sortBossCandidates(levelMonsters);
    const bosses = levelBosses.length > 0 ? levelBosses : sharedBosses;
    const boss = bosses[0] ?? null;

    const bgFiles = scanImages(
      path.join(publicRoot, "backgrounds", slug),
      `/backgrounds/${slug}`,
    );
    zones[level] = {
      monsters: regularLevel.length > 0 ? regularLevel : regularShared,
      miniBosses,
      captain,
      boss,
      bosses,
      backgrounds: {
        ...(bgFiles.find((f) => f.baseName === "far")
          ? { far: bgFiles.find((f) => f.baseName === "far")?.publicPath }
          : {}),
        ...(bgFiles.find((f) => f.baseName === "mid")
          ? { mid: bgFiles.find((f) => f.baseName === "mid")?.publicPath }
          : {}),
        ...(bgFiles.find((f) => f.baseName === "ground")
          ? { ground: bgFiles.find((f) => f.baseName === "ground")?.publicPath }
          : {}),
      },
    };
  }

  const audioDir = path.join(publicRoot, "assets", "audio");
  const audioTracks: string[] = [];
  if (fs.existsSync(audioDir)) {
    for (const entry of fs.readdirSync(audioDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (!AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        continue;
      }
      audioTracks.push(entry.name);
    }
  }
  audioTracks.sort(naturalCompare);

  const jaAudioDir = path.join(audioDir, "ja");
  const jaAudioSet = new Set<string>();
  const jaVoicePacks: Record<JapaneseVoicePack, number> = {
    female: 0,
    male: 0,
    chibi: 0,
  };
  const jaReadingVoicePacks: Record<JapaneseVoicePack, number> = {
    female: 0,
    male: 0,
    chibi: 0,
  };

  const countMp3Files = (dir: string): number => {
    if (!fs.existsSync(dir)) return 0;
    let count = 0;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (path.extname(entry.name).toLowerCase() !== ".mp3") continue;
      count += 1;
    }
    return count;
  };

  const scanJaDir = (dir: string): number => {
    if (!fs.existsSync(dir)) return 0;
    let count = 0;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      if (path.extname(entry.name).toLowerCase() !== ".mp3") continue;
      jaAudioSet.add(entry.name);
      count += 1;
    }
    return count;
  };

  for (const pack of JAPANESE_VOICE_PACK_IDS) {
    jaVoicePacks[pack] = scanJaDir(path.join(jaAudioDir, pack));
    jaReadingVoicePacks[pack] = countMp3Files(
      path.join(jaAudioDir, pack, "rg"),
    );
  }
  scanJaDir(jaAudioDir);

  const jaAudioFiles = [...jaAudioSet].sort(naturalCompare);

  const prodAssets = collectProductionAssets(publicRoot);
  const totalBytes = prodAssets.reduce((sum, item) => sum + item.sizeBytes, 0);

  return {
    character,
    heroes,
    zones,
    audioTracks,
    jaAudioFiles,
    jaVoicePacks,
    jaReadingVoicePacks,
    productionSummary: {
      fileCount: prodAssets.length,
      totalBytes,
    },
  };
}

export function writeStaticAssetManifest(
  publicRoot = PUBLIC_DIR,
  outFile = OUTPUT_PATH,
  heroOutFile = HERO_SPRITES_OUTPUT_PATH,
): StaticAssetManifestFile {
  const manifest = buildStaticAssetManifest(publicRoot);
  fs.writeFileSync(outFile, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  fs.writeFileSync(
    heroOutFile,
    `${JSON.stringify(manifest.heroes, null, 2)}\n`,
    "utf8",
  );
  return manifest;
}

if (import.meta.main) {
  const manifest = writeStaticAssetManifest();
  const totalMb = (manifest.productionSummary.totalBytes / 1_048_576).toFixed(
    2,
  );
  console.log(
    `Manifest aset statis ditulis ke src/lib/asset-manifest.generated.json (${manifest.productionSummary.fileCount} berkas produksi, ${totalMb} MB, ${manifest.audioTracks.length} track audio game, ${manifest.jaAudioFiles.length} audio Jepang [female:${manifest.jaVoicePacks.female}, male:${manifest.jaVoicePacks.male}, chibi:${manifest.jaVoicePacks.chibi}], reading guides [female:${manifest.jaReadingVoicePacks.female}, male:${manifest.jaReadingVoicePacks.male}, chibi:${manifest.jaReadingVoicePacks.chibi}]).`,
  );
}
