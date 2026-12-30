/**
 * Runner gabungan seluruh gerbang audit Aruji Quest (`bun run audit:all`).
 */
import path from "node:path";

const GATES = [
  "audit-route-auth.ts",
  "audit-route-guard.ts",
  "audit-page-guard.ts",
  "audit-body-limit.ts",
  "audit-list-bound.ts",
  "audit-silent-catch.ts",
  "audit-anti-cheat.ts",
  "audit-ui-guard.ts",
  "audit-dialog.ts",
  "audit-a11y.ts",
];

let failed = 0;

for (const gate of GATES) {
  const proc = Bun.spawnSync(["bun", path.join(import.meta.dir, gate)], {
    stdout: "inherit",
    stderr: "inherit",
  });
  if (proc.exitCode !== 0) failed++;
}

if (failed > 0) {
  console.error(`\n❌ ${failed}/${GATES.length} gerbang audit GAGAL.\n`);
  process.exit(1);
}

console.log(`\n✅ Semua ${GATES.length} gerbang audit LULUS.\n`);
