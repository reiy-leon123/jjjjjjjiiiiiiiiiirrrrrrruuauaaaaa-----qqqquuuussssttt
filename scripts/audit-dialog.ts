/**
 * Audit permukaan dialog: cegah overlay `fixed inset-0` buatan tangan yang
 * melewati `<Modal>` bersama atau `<dialog>` native.
 *
 * DILARANG menambah daftar pengecualian palsu.
 */
import fs from "node:fs";
import path from "node:path";
import { collectFiles, heading, ROOT_DIR, relPath } from "./lib/scan";

const TARGET_DIRS = [
  path.join(ROOT_DIR, "src/app"),
  path.join(ROOT_DIR, "src/components"),
];

heading("Audit Permukaan Dialog — wajib <Modal> atau <dialog>");

const tsxFiles = TARGET_DIRS.flatMap((d) =>
  collectFiles(d, (p) => p.endsWith(".tsx")),
);

if (tsxFiles.length === 0) {
  console.log("  Belum ada berkas TSX di src/ (pra-Fase 1). Siap menjaga.");
  process.exit(0);
}

let total = 0;
const findings: Array<{ file: string; line: number; hint: string }> = [];

for (const abs of tsxFiles) {
  const file = relPath(abs);
  if (file === "src/components/ui/Modal.tsx") continue;
  const source = fs.readFileSync(abs, "utf8");

  for (const m of source.matchAll(/fixed inset-0/g)) {
    if (m.index === undefined) continue;
    const tagStart = source.lastIndexOf("<", m.index);
    if (tagStart === -1) continue;
    const tagName = source.slice(tagStart + 1, tagStart + 9);
    if (tagName.startsWith("dialog")) continue;

    total++;
    const fullTag = source.slice(tagStart, m.index + 400);
    if (/role=["']dialog["']/.test(fullTag)) continue;

    const block = source.slice(m.index, m.index + 1600);
    const hasHeading = /<h[1-4]\b/.test(block);
    const hasClose = /Tutup|Batal|aria-label=["'][^"']*[Tt]utup/.test(block);
    if (!hasHeading && !hasClose) continue;

    findings.push({
      file,
      line: source.slice(0, m.index).split("\n").length,
      hint: [hasHeading ? "judul" : null, hasClose ? "tombol tutup" : null]
        .filter(Boolean)
        .join(" + "),
    });
  }
}

console.log(`  Overlay layar penuh : ${total}`);
console.log(`  Tanpa semantik      : ${findings.length}`);

if (findings.length > 0) {
  heading("Pelanggaran");
  for (const f of findings) {
    console.log(`  ❌ ${f.file}:${f.line} (${f.hint})`);
  }
  console.error(
    "\n❌ Gunakan <Modal> dari @/components/ui/Modal atau <dialog> native.\n",
  );
  process.exit(1);
}

console.log("\n🎉 Setiap dialog memakai <Modal> atau <dialog> native.\n");
