/**
 * bun run assets:strokes
 *
 * Mengunduh dataset resmi KanjiVG (CC BY-SA 3.0), mengekstrak kurva Bézier SVG
 * asli (viewBox 0 0 109 109) untuk seluruh materi Dojo di `SEED_LESSONS`, lalu
 * menulis ulang berkas modular di `src/db/strokes/*.ts`.
 *
 * Siap dipakai ulang saat ekspansi Kanji N2–N1 di masa depan.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { HIRAGANA_LESSONS } from "../src/db/lessons/hiragana";
import { KANJI_ADVANCED_LESSONS } from "../src/db/lessons/kanji-advanced";
import { KANJI_N2_LESSONS_A } from "../src/db/lessons/kanji-n2-a";
import { KANJI_N2_LESSONS_B } from "../src/db/lessons/kanji-n2-b";
import { KANJI_N2_LESSONS_C } from "../src/db/lessons/kanji-n2-c";
import { KANJI_N2_LESSONS_D } from "../src/db/lessons/kanji-n2-d";
import { KANJI_N2_LESSONS_E } from "../src/db/lessons/kanji-n2-e";
import { KANJI_N2_LESSONS_F } from "../src/db/lessons/kanji-n2-f";
import { KANJI_N3_LESSONS_A } from "../src/db/lessons/kanji-n3-a";
import { KANJI_N3_LESSONS_B } from "../src/db/lessons/kanji-n3-b";
import { KANJI_N3_LESSONS_C } from "../src/db/lessons/kanji-n3-c";
import { KANJI_N3_LESSONS_D } from "../src/db/lessons/kanji-n3-d";
import { KANJI_N3_LESSONS_E } from "../src/db/lessons/kanji-n3-e";
import { KANJI_N3_LESSONS_F } from "../src/db/lessons/kanji-n3-f";
import { KANJI_N4_LESSONS_A } from "../src/db/lessons/kanji-n4-a";
import { KANJI_N4_LESSONS_B } from "../src/db/lessons/kanji-n4-b";
import { KANJI_N4_LESSONS_C } from "../src/db/lessons/kanji-n4-c";
import { KANJI_N4_LESSONS_D } from "../src/db/lessons/kanji-n4-d";
import { KANJI_N5_LESSONS_A } from "../src/db/lessons/kanji-n5-a";
import { KANJI_N5_LESSONS_B } from "../src/db/lessons/kanji-n5-b";
import { KATAKANA_LESSONS } from "../src/db/lessons/katakana";
import type { SeedLesson } from "../src/db/lessons/types";

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const STROKES_DIR = path.join(ROOT_DIR, "src", "db", "strokes");
const KANJIVG_URL =
  "https://github.com/KanjiVG/kanjivg/releases/download/r20260714/kanjivg-20260714.xml.gz";
const CACHE_PATH = path.join(os.tmpdir(), "aruji-kanjivg-r20260714.xml.gz");

interface StrokeGroup {
  file: string;
  exportName: string;
  lessons: readonly SeedLesson[];
}

const GROUPS: readonly StrokeGroup[] = [
  {
    file: "hiragana.ts",
    exportName: "HIRAGANA_STROKE_DATA",
    lessons: HIRAGANA_LESSONS,
  },
  {
    file: "katakana.ts",
    exportName: "KATAKANA_STROKE_DATA",
    lessons: KATAKANA_LESSONS,
  },
  {
    file: "kanji-n5-a.ts",
    exportName: "KANJI_N5_STROKE_DATA_A",
    lessons: KANJI_N5_LESSONS_A,
  },
  {
    file: "kanji-n5-b.ts",
    exportName: "KANJI_N5_STROKE_DATA_B",
    lessons: KANJI_N5_LESSONS_B,
  },
  {
    file: "kanji-n4-a.ts",
    exportName: "KANJI_N4_STROKE_DATA_A",
    lessons: KANJI_N4_LESSONS_A,
  },
  {
    file: "kanji-n4-b.ts",
    exportName: "KANJI_N4_STROKE_DATA_B",
    lessons: KANJI_N4_LESSONS_B,
  },
  {
    file: "kanji-n4-c.ts",
    exportName: "KANJI_N4_STROKE_DATA_C",
    lessons: KANJI_N4_LESSONS_C,
  },
  {
    file: "kanji-n4-d.ts",
    exportName: "KANJI_N4_STROKE_DATA_D",
    lessons: KANJI_N4_LESSONS_D,
  },
  {
    file: "kanji-n3-a.ts",
    exportName: "KANJI_N3_STROKE_DATA_A",
    lessons: KANJI_N3_LESSONS_A,
  },
  {
    file: "kanji-n3-b.ts",
    exportName: "KANJI_N3_STROKE_DATA_B",
    lessons: KANJI_N3_LESSONS_B,
  },
  {
    file: "kanji-n3-c.ts",
    exportName: "KANJI_N3_STROKE_DATA_C",
    lessons: KANJI_N3_LESSONS_C,
  },
  {
    file: "kanji-n3-d.ts",
    exportName: "KANJI_N3_STROKE_DATA_D",
    lessons: KANJI_N3_LESSONS_D,
  },
  {
    file: "kanji-n3-e.ts",
    exportName: "KANJI_N3_STROKE_DATA_E",
    lessons: KANJI_N3_LESSONS_E,
  },
  {
    file: "kanji-n3-f.ts",
    exportName: "KANJI_N3_STROKE_DATA_F",
    lessons: KANJI_N3_LESSONS_F,
  },
  {
    file: "kanji-n2-a.ts",
    exportName: "KANJI_N2_STROKE_DATA_A",
    lessons: KANJI_N2_LESSONS_A,
  },
  {
    file: "kanji-n2-b.ts",
    exportName: "KANJI_N2_STROKE_DATA_B",
    lessons: KANJI_N2_LESSONS_B,
  },
  {
    file: "kanji-n2-c.ts",
    exportName: "KANJI_N2_STROKE_DATA_C",
    lessons: KANJI_N2_LESSONS_C,
  },
  {
    file: "kanji-n2-d.ts",
    exportName: "KANJI_N2_STROKE_DATA_D",
    lessons: KANJI_N2_LESSONS_D,
  },
  {
    file: "kanji-n2-e.ts",
    exportName: "KANJI_N2_STROKE_DATA_E",
    lessons: KANJI_N2_LESSONS_E,
  },
  {
    file: "kanji-n2-f.ts",
    exportName: "KANJI_N2_STROKE_DATA_F",
    lessons: KANJI_N2_LESSONS_F,
  },
  {
    file: "kanji-advanced.ts",
    exportName: "KANJI_ADVANCED_STROKE_DATA",
    lessons: KANJI_ADVANCED_LESSONS,
  },
];

async function loadKanjiVgXml(): Promise<string> {
  if (!fs.existsSync(CACHE_PATH)) {
    console.log(`Mengunduh KanjiVG dari ${KANJIVG_URL} ...`);
    const res = await fetch(KANJIVG_URL, {
      headers: { "User-Agent": "aruji-quest-stroke-sync" },
    });
    if (!res.ok) {
      throw new Error(`Gagal mengunduh KanjiVG (${res.status})`);
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    fs.writeFileSync(CACHE_PATH, buf);
    console.log(
      `Cache KanjiVG disimpan (${(buf.byteLength / 1024).toFixed(1)} KB) di ${CACHE_PATH}`,
    );
  }
  const gz = fs.readFileSync(CACHE_PATH);
  const xmlBytes = Bun.gunzipSync(gz);
  return new TextDecoder("utf-8").decode(xmlBytes);
}

function parseKanjiVgMap(xml: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const kanjiRe = /<kanji id="kvg:kanji_([0-9a-fA-F]+)">([\s\S]*?)<\/kanji>/g;
  const pathRe = /<path\b[^>]*\bd="([^"]+)"/g;

  for (const match of xml.matchAll(kanjiRe)) {
    const hex = (match[1] ?? "").toLowerCase().padStart(5, "0");
    const body = match[2] ?? "";
    const paths: string[] = [];
    for (const pm of body.matchAll(pathRe)) {
      const d = (pm[1] ?? "").replace(/\s+/g, " ").trim();
      if (d) paths.push(d);
    }
    if (paths.length > 0 && !map.has(hex)) {
      map.set(hex, paths);
    }
  }
  return map;
}

function symbolToKvgHex(symbol: string): string {
  const cp = symbol.codePointAt(0);
  if (cp === undefined) return "";
  return cp.toString(16).toLowerCase().padStart(5, "0");
}

function renderGroupFile(
  exportName: string,
  entries: Array<{ id: string; paths: string[] }>,
): string {
  const lines: string[] = [
    "// Data kurva Bézier KanjiVG (CC BY-SA 3.0) — viewBox 0 0 109 109.",
    "// Dibangkitkan otomatis oleh `bun run assets:strokes`.",
    'import type { LessonStrokeData } from "@/lib/srs";',
    "",
    `export const ${exportName}: Record<string, LessonStrokeData> = {`,
  ];

  for (const entry of entries) {
    lines.push(`  ${JSON.stringify(entry.id)}: [`);
    for (const d of entry.paths) {
      lines.push(`    ${JSON.stringify(d)},`);
    }
    lines.push("  ],");
  }

  lines.push("};");
  lines.push("");
  return lines.join("\n");
}

async function main() {
  const xml = await loadKanjiVgXml();
  const kvgMap = parseKanjiVgMap(xml);
  console.log(`KanjiVG terbaca: ${kvgMap.size} glif.`);

  const missing: string[] = [];
  let totalWritten = 0;

  for (const group of GROUPS) {
    const entries: Array<{ id: string; paths: string[] }> = [];
    for (const lesson of group.lessons) {
      const hex = symbolToKvgHex(lesson.symbol);
      const paths = kvgMap.get(hex);
      if (!paths || paths.length === 0) {
        missing.push(`${lesson.id} (${lesson.symbol}, U+${hex.toUpperCase()})`);
        continue;
      }
      entries.push({ id: lesson.id, paths });
    }
    if (missing.length === 0) {
      const outPath = path.join(STROKES_DIR, group.file);
      fs.writeFileSync(
        outPath,
        renderGroupFile(group.exportName, entries),
        "utf8",
      );
      totalWritten += entries.length;
    }
  }

  if (missing.length > 0) {
    console.error("Simbol tidak ditemukan di KanjiVG:", missing);
    process.exit(1);
  }

  console.log(
    `Selesai! ${totalWritten} materi Dojo diperbarui dengan kurva KanjiVG di src/db/strokes/*.ts`,
  );
}

main().catch((err: unknown) => {
  console.error("Gagal sinkronisasi KanjiVG:", err);
  process.exit(1);
});
