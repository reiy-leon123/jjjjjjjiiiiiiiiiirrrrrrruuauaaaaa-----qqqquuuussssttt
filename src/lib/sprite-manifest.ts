import fs from "node:fs";
import path from "node:path";
import type { CharacterGender, JlptLevel } from "@/db/schema";

export interface CharacterSpriteManifest {
  portrait: string | null;
  idle: string[];
  run: string[];
  attack: string[];
  hurt: string[];
  jump: string[];
}

export interface AdventureAssetManifest {
  character: CharacterSpriteManifest;
  monsters: string[];
  backgrounds: {
    far?: string;
    mid?: string;
    ground?: string;
  };
}

const IMAGE_EXTENSIONS = new Set([".webp", ".png"]);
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

export function resolveAdventureAssetManifest(
  gender: CharacterGender,
  jlptLevel: JlptLevel,
): AdventureAssetManifest {
  const prefix = gender === "male" ? "male" : "female";
  const charDir = path.join(PUBLIC_ROOT, "character", gender);
  const charFiles = readDeduplicatedImages(charDir, `/character/${gender}`);

  const portrait =
    charFiles.find((f) => f.baseName === prefix)?.publicPath ?? null;

  const character: CharacterSpriteManifest = {
    portrait,
    idle: matchFrames(charFiles, new RegExp(`^${prefix}_idle\\d*$`)),
    run: matchFrames(charFiles, new RegExp(`^${prefix}_run\\d*$`)),
    attack: matchFrames(charFiles, new RegExp(`^${prefix}_att\\d*$`)),
    hurt: matchFrames(charFiles, new RegExp(`^${prefix}_hurt\\d*$`)),
    jump: matchFrames(charFiles, new RegExp(`^${prefix}_jump\\d*$`)),
  };

  const levelSlug = jlptLevel.toLowerCase();
  const levelMonsterDir = path.join(PUBLIC_ROOT, "monsters", levelSlug);
  const sharedMonsterDir = path.join(PUBLIC_ROOT, "monsters");
  const levelMonsters = readDeduplicatedImages(
    levelMonsterDir,
    `/monsters/${levelSlug}`,
  );
  const monsters =
    levelMonsters.length > 0
      ? levelMonsters.map((f) => f.publicPath)
      : readDeduplicatedImages(sharedMonsterDir, "/monsters").map(
          (f) => f.publicPath,
        );

  const bgDir = path.join(PUBLIC_ROOT, "backgrounds", levelSlug);
  const bgFiles = readDeduplicatedImages(bgDir, `/backgrounds/${levelSlug}`);
  const backgrounds: AdventureAssetManifest["backgrounds"] = {
    far: bgFiles.find((f) => f.baseName === "far")?.publicPath,
    mid: bgFiles.find((f) => f.baseName === "mid")?.publicPath,
    ground: bgFiles.find((f) => f.baseName === "ground")?.publicPath,
  };

  return { character, monsters, backgrounds };
}
