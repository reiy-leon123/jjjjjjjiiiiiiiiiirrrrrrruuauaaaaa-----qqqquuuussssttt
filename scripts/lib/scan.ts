import fs from "node:fs";
import path from "node:path";

export const ROOT_DIR = path.resolve(import.meta.dir, "../..");

export function heading(text: string) {
  console.log(`\n${"─".repeat(70)}\n${text}\n${"─".repeat(70)}`);
}

export function collectFiles(
  dir: string,
  predicate: (filePath: string) => boolean,
  out: string[] = [],
): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      collectFiles(full, predicate, out);
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

export function relPath(absPath: string): string {
  return path.relative(ROOT_DIR, absPath).split(path.sep).join("/");
}

/**
 * Mask komentar dan string literal dengan spasi sambil mempertahankan `\n`
 * agar regex tidak tertipu identifier di dalam komentar/string dan nomor baris tetap akurat.
 */
export function maskCommentsAndStrings(source: string): string {
  const chars = [...source];
  let i = 0;
  while (i < chars.length) {
    const c = chars[i];
    const next = chars[i + 1];
    if (c === "/" && next === "/") {
      chars[i] = " ";
      chars[i + 1] = " ";
      i += 2;
      while (i < chars.length && chars[i] !== "\n") {
        chars[i] = " ";
        i++;
      }
      continue;
    }
    if (c === "/" && next === "*") {
      chars[i] = " ";
      chars[i + 1] = " ";
      i += 2;
      while (i < chars.length && !(chars[i] === "*" && chars[i + 1] === "/")) {
        if (chars[i] !== "\n") chars[i] = " ";
        i++;
      }
      if (i < chars.length) {
        chars[i] = " ";
        if (i + 1 < chars.length) chars[i + 1] = " ";
        i += 2;
      }
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      const quote = c;
      chars[i] = " ";
      i++;
      while (i < chars.length && chars[i] !== quote) {
        if (chars[i] === "\\") {
          chars[i] = " ";
          if (i + 1 < chars.length && chars[i + 1] !== "\n") chars[i + 1] = " ";
          i += 2;
          continue;
        }
        if (chars[i] !== "\n") chars[i] = " ";
        i++;
      }
      if (i < chars.length) {
        chars[i] = " ";
        i++;
      }
      continue;
    }
    i++;
  }
  return chars.join("");
}

export function findMatchingBrace(masked: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < masked.length; i++) {
    if (masked[i] === "{") depth++;
    else if (masked[i] === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export interface RouteHandlerInfo {
  file: string;
  line: number;
  method: string;
  rawBody: string;
  maskedBody: string;
}

export function extractRouteHandlers(absPath: string): {
  handlers: RouteHandlerInfo[];
  constExports: string[];
  isBetterAuthBridge: boolean;
} {
  const raw = fs.readFileSync(absPath, "utf8");
  const masked = maskCommentsAndStrings(raw);
  const file = relPath(absPath);
  const isBetterAuthBridge =
    file === "src/app/api/auth/[...all]/route.ts" &&
    /\btoNextJsHandler\s*\(/.test(masked);

  const handlers: RouteHandlerInfo[] = [];
  const fnRe =
    /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\s*\([^)]*\)[^{]*\{/g;
  for (const m of masked.matchAll(fnRe)) {
    if (m.index === undefined) continue;
    const open = masked.indexOf("{", m.index + m[0].length - 1);
    const close = findMatchingBrace(masked, open);
    if (close === -1) continue;
    handlers.push({
      file,
      line: masked.slice(0, m.index).split("\n").length,
      method: m[1] as string,
      rawBody: raw.slice(open, close + 1),
      maskedBody: masked.slice(open, close + 1),
    });
  }

  const constExports: string[] = [];
  if (!isBetterAuthBridge) {
    const constRe = /export\s+const\s+(GET|POST|PUT|PATCH|DELETE)\b/g;
    for (const m of masked.matchAll(constRe)) {
      constExports.push(`${file} (${m[1]})`);
    }
  }

  return { handlers, constExports, isBetterAuthBridge };
}
