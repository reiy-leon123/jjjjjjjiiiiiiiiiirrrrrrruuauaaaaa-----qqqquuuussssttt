import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Model3DEntry } from "./models-3d-url";

export type { Model3DEntry } from "./models-3d-url";

const versionHashCache = new Map<string, { sig: string; hash: string }>();

function getShortFileVersion(abs: string, stat: fs.Stats): string {
  const sig = `${stat.size}:${stat.mtimeMs}`;
  const cached = versionHashCache.get(abs);
  if (cached && cached.sig === sig) return cached.hash;
  const hash = createHash("sha256")
    .update(fs.readFileSync(abs))
    .digest("hex")
    .slice(0, 8);
  versionHashCache.set(abs, { sig, hash });
  return hash;
}

/**
 * Fallback kanonik agar `/3d-preview` tetap menampilkan karakter utama
 * meskipun folder `public/3D/` kelak dipindahkan sepenuhnya ke Cloudflare R2.
 */
export const DEFAULT_3D_MODELS: readonly Model3DEntry[] = [
  {
    id: "chara/fist",
    label: "Fist (Petarung)",
    category: "chara",
    path: "/3D/chara/fist.glb",
    version: "v1",
  },
];

export function formatModelLabel(category: string, baseName: string): string {
  const words = baseName
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase());
  const readable = words.join(" ") || baseName;
  if (category === "chara" && baseName.toLowerCase() === "fist") {
    return "Fist (Petarung)";
  }
  return readable;
}

export function listAvailable3DModels(
  publicRoot = path.join(process.cwd(), "public"),
): Model3DEntry[] {
  const root3D = path.join(publicRoot, "3D");
  const byId = new Map<string, Model3DEntry>();

  if (fs.existsSync(root3D)) {
    const categories = fs
      .readdirSync(root3D, { withFileTypes: true })
      .filter(
        (entry) => entry.isDirectory() && entry.name.toLowerCase() !== "raw",
      )
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    for (const category of categories) {
      const catDir = path.join(root3D, category);
      for (const entry of fs.readdirSync(catDir, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        if (!entry.name.toLowerCase().endsWith(".glb")) continue;

        const baseName = path.basename(entry.name, path.extname(entry.name));
        const id = `${category}/${baseName}`;
        const abs = path.join(catDir, entry.name);
        const stat = fs.statSync(abs);

        byId.set(id, {
          id,
          label: formatModelLabel(category, baseName),
          category,
          path: `/3D/${category}/${entry.name}`,
          sizeBytes: stat.size,
          version: getShortFileVersion(abs, stat),
        });
      }
    }
  }

  for (const fallback of DEFAULT_3D_MODELS) {
    if (!byId.has(fallback.id)) {
      byId.set(fallback.id, { ...fallback });
    }
  }

  return [...byId.values()].sort((a, b) =>
    a.id.localeCompare(b.id, undefined, { numeric: true }),
  );
}
