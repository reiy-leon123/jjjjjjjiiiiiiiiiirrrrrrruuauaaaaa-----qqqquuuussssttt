export type ChatScope = "global" | "room";

export type ChatViolationCode =
  | "empty"
  | "too_long"
  | "too_many_lines"
  | "zalgo_flood"
  | "external_link"
  | "phone_number"
  | "char_flood"
  | "excessive_caps"
  | "too_many_emotes"
  | "profanity"
  | "spam_promo"
  | "duplicate"
  | "rate_cooldown"
  | "rate_window";

export type ChatViolationSeverity = "format" | "rate" | "spam";

export interface RecentChatMessage {
  text: string;
  sentAt: number;
}

export type ValidateChatMessageResult =
  | { ok: true; sanitizedText: string }
  | {
      ok: false;
      code: ChatViolationCode;
      severity: ChatViolationSeverity;
      shouldStrike: boolean;
      message: string;
      retryAfterMs?: number;
    };

export const CHAT_MODERATION_CONFIG = {
  global: {
    maxChars: 200,
    maxNewlines: 2,
    cooldownMs: 4_000,
    windowMs: 60_000,
    maxPerWindow: 6,
    duplicateWindowMs: 60_000,
    maxEmotes: 5,
    maxRepeatedCharRun: 6,
    capsMinLatinLetters: 12,
    maxCapsRatio: 0.75,
    escalationDurationsMs: [60_000, 300_000, 1_800_000, 86_400_000] as const,
    strikeResetWindowMs: 86_400_000,
    reportMuteThreshold: 3,
    reportWindowMs: 600_000,
    reportMuteDurationMs: 900_000,
  },
  room: {
    maxChars: 200,
    maxNewlines: 2,
    cooldownMs: 1_500,
    windowMs: 30_000,
    maxPerWindow: 8,
    duplicateWindowMs: 20_000,
    maxEmotes: 5,
    maxRepeatedCharRun: 8,
    capsMinLatinLetters: 16,
    maxCapsRatio: 0.85,
    escalationDurationsMs: [30_000, 120_000] as const,
  },
} as const;

const INVISIBLE_FORMAT_RE =
  /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]|\u034F/g;
const COMBINING_RUN_RE = /\p{Mn}{3,}/u;
const COMBINING_ALL_RE = /\p{Mn}/gu;

const PROTOCOL_OR_WWW_RE = /\b(?:https?|ftp):\/\/|\bwww\./i;
const INVITE_PATTERNS_RE =
  /\b(?:discord\.gg|discord\.com\/invite|t\.me\/|telegram\.me|wa\.me|chat\.whatsapp|bit\.ly|tinyurl|s\.id\/|linktr\.ee)\b/i;
const OBFUSCATED_TLD_RE =
  /[a-z0-9-]+\s*(?:\.|(?:\(|\[|\{)\s*dot\s*(?:\)|\]|\})|\s+dot\s+)\s*(?:co\.id|my\.id|web\.id|com|net|org|id|xyz|site|online|store|shop|vip|pro|gg|me|ly|to|io|app|link|click|top|bet|casino|win|live)(?![a-z0-9])/i;
const PHONE_CANDIDATE_RE = /(?:\+?\d[\d\s().-]{7,}\d)/g;

const EMOTE_SHORTCODE_RE = /:[a-z][a-z0-9-]{1,20}:/g;
const UNICODE_EMOJI_RE = /\p{Extended_Pictographic}/gu;

const LEET_MAP: Readonly<Record<string, string>> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
};

const SPAM_PROMO_PHRASES: readonly string[] = [
  "judol",
  "judi online",
  "slot gacor",
  "slot online",
  "slot88",
  "slot777",
  "situs slot",
  "link slot",
  "agen slot",
  "pola slot",
  "info slot",
  "main slot",
  "slot maxwin",
  "slot dana",
  "slot pulsa",
  "slot qris",
  "maxwin",
  "jp paus",
  "scatter hitam",
  "scatter gratis",
  "zeus gacor",
  "rtp live",
  "rtp gacor",
  "pinjol",
  "bandar togel",
  "togel online",
  "bo terpercaya",
  "deposit pulsa",
  "deposit dana",
  "withdraw cepat",
  "link alternatif",
  "open bo",
  "vcs murah",
  "jual akun",
  "joki mmr",
  "joki rank",
];

const LATIN_PROFANITY_WORDS: readonly string[] = [
  "kontol",
  "memek",
  "ngentot",
  "pepek",
  "jembut",
  "perek",
  "lonte",
  "pantek",
  "pukimak",
  "jancok",
  "jancuk",
  "dancok",
  "bangsat",
  "bajingan",
  "goblok",
  "goblog",
  "tolol",
  "asu",
  "fuck",
  "fucker",
  "motherfucker",
  "bitch",
  "cunt",
  "asshole",
  "nigger",
  "faggot",
];

const LATIN_PROFANITY_RE = new RegExp(
  `\\b(?:${LATIN_PROFANITY_WORDS.join("|")})\\b`,
);

const SPAM_PROMO_RE = new RegExp(
  `\\b(?:${SPAM_PROMO_PHRASES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
);

const JAPANESE_PROFANITY_EXACT: readonly string[] = [
  "死ね",
  "クソ野郎",
  "くそやろう",
  "キチガイ",
  "きちがい",
];

const JAPANESE_SHINE_RE = /(?<!い)しね/;

const FUZZY_DUPLICATE_MIN_LEN = 8;
const FUZZY_DUPLICATE_THRESHOLD = 0.82;

function stripControlChars(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (
      code <= 0x08 ||
      (code >= 0x0b && code <= 0x1f) ||
      (code >= 0x7f && code <= 0x9f)
    ) {
      continue;
    }
    out += text[i];
  }
  return out;
}

export function sanitizeChatText(raw: string): string {
  return stripControlChars(raw.replace(/\r\n?/g, "\n"))
    .replace(INVISIBLE_FORMAT_RE, "")
    .normalize("NFC")
    .trim();
}

export function hasZalgoFlood(text: string): boolean {
  const nfc = text.normalize("NFC");
  if (COMBINING_RUN_RE.test(nfc)) return true;
  const totalCombining = nfc.match(COMBINING_ALL_RE)?.length ?? 0;
  return totalCombining > 12;
}

export function countEmotesInMessage(text: string): number {
  const shortcodes = text.match(EMOTE_SHORTCODE_RE)?.length ?? 0;
  const unicodeEmojis = text.match(UNICODE_EMOJI_RE)?.length ?? 0;
  return shortcodes + unicodeEmojis;
}

export function detectExternalLinkOrContact(
  text: string,
): "external_link" | "phone_number" | null {
  const normalized = text.normalize("NFKC");
  if (
    PROTOCOL_OR_WWW_RE.test(normalized) ||
    INVITE_PATTERNS_RE.test(normalized) ||
    OBFUSCATED_TLD_RE.test(normalized)
  ) {
    return "external_link";
  }

  for (const match of normalized.matchAll(PHONE_CANDIDATE_RE)) {
    const digits = match[0].replace(/\D/g, "");
    if (digits.length >= 9) {
      return "phone_number";
    }
  }

  return null;
}

export function hasCharFlood(text: string, maxRun: number): boolean {
  let currentChar = "";
  let currentRun = 0;

  for (const ch of text) {
    if (/\s/.test(ch)) {
      currentChar = "";
      currentRun = 0;
      continue;
    }
    if (ch === currentChar) {
      currentRun += 1;
      if (currentRun > maxRun) return true;
    } else {
      currentChar = ch;
      currentRun = 1;
    }
  }
  return false;
}

export function hasExcessiveCaps(
  text: string,
  minLatinLetters: number,
  maxRatio: number,
): boolean {
  let latinTotal = 0;
  let upperTotal = 0;

  for (const ch of text) {
    if (ch >= "A" && ch <= "Z") {
      latinTotal += 1;
      upperTotal += 1;
    } else if (ch >= "a" && ch <= "z") {
      latinTotal += 1;
    }
  }

  if (latinTotal < minLatinLetters) return false;
  return upperTotal / latinTotal > maxRatio;
}

export function normalizeLatinModerationText(text: string): string {
  const nfkc = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\p{Mn}/gu, "");
  return nfkc.replace(/[013457@$!]/g, (ch) => LEET_MAP[ch] ?? ch);
}

function collapseSpacedLatinLetters(text: string): string {
  return text.replace(/\b([a-z])(?:[\s._-]+([a-z])){2,}\b/g, (match) =>
    match.replace(/[\s._-]+/g, ""),
  );
}

export function detectBlockedContent(
  text: string,
): "spam_promo" | "profanity" | null {
  const jpCheckText = text.normalize("NFKC");
  for (const term of JAPANESE_PROFANITY_EXACT) {
    if (jpCheckText.includes(term)) return "profanity";
  }
  if (JAPANESE_SHINE_RE.test(jpCheckText)) return "profanity";

  const normalized = normalizeLatinModerationText(text);
  const spacedCollapsed = collapseSpacedLatinLetters(normalized);
  const candidates =
    spacedCollapsed === normalized
      ? [normalized]
      : [normalized, spacedCollapsed];

  for (const candidate of candidates) {
    const punctuated = candidate.replace(/[._-]+/g, " ");
    if (SPAM_PROMO_RE.test(candidate) || SPAM_PROMO_RE.test(punctuated)) {
      return "spam_promo";
    }
    if (
      LATIN_PROFANITY_RE.test(candidate) ||
      LATIN_PROFANITY_RE.test(punctuated)
    ) {
      return "profanity";
    }
  }

  return null;
}

function buildDuplicateFingerprint(text: string): string {
  const cleaned = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
  return cleaned.length > 0 ? cleaned : text.trim().toLowerCase();
}

function buildBigrams(value: string): Set<string> {
  const chars = Array.from(value);
  const set = new Set<string>();
  for (let i = 0; i < chars.length - 1; i += 1) {
    set.add(`${chars[i]}${chars[i + 1]}`);
  }
  return set;
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = buildBigrams(a);
  const setB = buildBigrams(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const gram of setA) {
    if (setB.has(gram)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function isDuplicateOrNearDuplicate(
  text: string,
  recentMessages: readonly RecentChatMessage[],
  duplicateWindowMs: number,
  nowMs: number,
): boolean {
  const fp = buildDuplicateFingerprint(text);
  if (!fp) return false;

  for (const prev of recentMessages) {
    if (nowMs - prev.sentAt > duplicateWindowMs) continue;
    const prevFp = buildDuplicateFingerprint(prev.text);
    if (!prevFp) continue;
    if (fp === prevFp) return true;
    if (
      fp.length >= FUZZY_DUPLICATE_MIN_LEN &&
      prevFp.length >= FUZZY_DUPLICATE_MIN_LEN &&
      jaccardSimilarity(fp, prevFp) >= FUZZY_DUPLICATE_THRESHOLD
    ) {
      return true;
    }
  }

  return false;
}

export function validateChatMessage(input: {
  rawText: string;
  scope: ChatScope;
  recentMessages: readonly RecentChatMessage[];
  nowMs?: number;
}): ValidateChatMessageResult {
  const nowMs = input.nowMs ?? Date.now();
  const cfg = CHAT_MODERATION_CONFIG[input.scope];
  const sanitizedText = sanitizeChatText(input.rawText);

  if (sanitizedText.length === 0) {
    return {
      ok: false,
      code: "empty",
      severity: "format",
      shouldStrike: false,
      message: "Pesan tidak boleh kosong.",
    };
  }

  if (Array.from(sanitizedText).length > cfg.maxChars) {
    return {
      ok: false,
      code: "too_long",
      severity: "format",
      shouldStrike: false,
      message: `Pesan maksimal ${cfg.maxChars} karakter.`,
    };
  }

  const newlineCount = sanitizedText.split("\n").length - 1;
  if (newlineCount > cfg.maxNewlines) {
    return {
      ok: false,
      code: "too_many_lines",
      severity: "format",
      shouldStrike: false,
      message: `Maksimal ${cfg.maxNewlines} baris baru per pesan.`,
    };
  }

  if (hasZalgoFlood(input.rawText)) {
    return {
      ok: false,
      code: "zalgo_flood",
      severity: "spam",
      shouldStrike: true,
      message: "Karakter dekorasi/Zalgo berlebihan tidak diizinkan.",
    };
  }

  const inCooldown = input.recentMessages.filter(
    (m) => nowMs - m.sentAt < cfg.cooldownMs,
  );
  if (inCooldown.length > 0) {
    const newestSentAt = Math.max(...inCooldown.map((m) => m.sentAt));
    const retryAfterMs = Math.max(250, cfg.cooldownMs - (nowMs - newestSentAt));
    return {
      ok: false,
      code: "rate_cooldown",
      severity: "rate",
      shouldStrike: false,
      retryAfterMs,
      message: `Tunggu ${Math.ceil(retryAfterMs / 1000)} detik sebelum mengirim pesan lagi.`,
    };
  }

  const inWindow = input.recentMessages.filter(
    (m) => nowMs - m.sentAt < cfg.windowMs,
  );
  if (inWindow.length >= cfg.maxPerWindow) {
    const oldestInWindow = Math.min(...inWindow.map((m) => m.sentAt));
    const retryAfterMs = Math.max(
      1_000,
      cfg.windowMs - (nowMs - oldestInWindow),
    );
    return {
      ok: false,
      code: "rate_window",
      severity: "rate",
      shouldStrike: true,
      retryAfterMs,
      message: `Terlalu banyak pesan dalam waktu singkat. Coba lagi dalam ${Math.ceil(retryAfterMs / 1000)} detik.`,
    };
  }

  const linkViolation = detectExternalLinkOrContact(sanitizedText);
  if (linkViolation === "external_link") {
    return {
      ok: false,
      code: "external_link",
      severity: "spam",
      shouldStrike: true,
      message: "Tautan eksternal, domain, dan undangan luar tidak diizinkan.",
    };
  }
  if (linkViolation === "phone_number") {
    return {
      ok: false,
      code: "phone_number",
      severity: "spam",
      shouldStrike: true,
      message: "Nomor telepon atau kontak pribadi tidak diizinkan di chat.",
    };
  }

  if (countEmotesInMessage(sanitizedText) > cfg.maxEmotes) {
    return {
      ok: false,
      code: "too_many_emotes",
      severity: "spam",
      shouldStrike: true,
      message: `Maksimal ${cfg.maxEmotes} emoji/emote per pesan.`,
    };
  }

  if (hasCharFlood(sanitizedText, cfg.maxRepeatedCharRun)) {
    return {
      ok: false,
      code: "char_flood",
      severity: "spam",
      shouldStrike: true,
      message: "Pengulangan karakter berlebihan tidak diizinkan.",
    };
  }

  if (
    hasExcessiveCaps(sanitizedText, cfg.capsMinLatinLetters, cfg.maxCapsRatio)
  ) {
    return {
      ok: false,
      code: "excessive_caps",
      severity: "spam",
      shouldStrike: true,
      message: "Penggunaan huruf kapital berlebihan tidak diizinkan.",
    };
  }

  const blockedContent = detectBlockedContent(sanitizedText);
  if (blockedContent === "spam_promo") {
    return {
      ok: false,
      code: "spam_promo",
      severity: "spam",
      shouldStrike: true,
      message: "Pesan terdeteksi mengandung promosi spam atau judi online.",
    };
  }
  if (blockedContent === "profanity") {
    return {
      ok: false,
      code: "profanity",
      severity: "spam",
      shouldStrike: true,
      message: "Pesan mengandung kata kasar yang tidak diizinkan.",
    };
  }

  if (
    isDuplicateOrNearDuplicate(
      sanitizedText,
      input.recentMessages,
      cfg.duplicateWindowMs,
      nowMs,
    )
  ) {
    return {
      ok: false,
      code: "duplicate",
      severity: "spam",
      shouldStrike: true,
      message: "Pesan serupa baru saja dikirim. Hindari spam berulang.",
    };
  }

  return { ok: true, sanitizedText };
}

export function calculateGlobalMuteDurationMs(nextStrikeCount: number): number {
  const durations = CHAT_MODERATION_CONFIG.global.escalationDurationsMs;
  const idx = Math.max(0, Math.min(durations.length - 1, nextStrikeCount - 1));
  return durations[idx] ?? 60_000;
}

export function calculateRoomMuteDurationMs(nextStrikeCount: number): number {
  const durations = CHAT_MODERATION_CONFIG.room.escalationDurationsMs;
  const idx = Math.max(0, Math.min(durations.length - 1, nextStrikeCount - 1));
  return durations[idx] ?? 30_000;
}

export function parseChatModeratorEmails(rawEnv?: string): Set<string> {
  const set = new Set<string>();
  if (!rawEnv) return set;
  for (const part of rawEnv.split(",")) {
    const email = part.trim().toLowerCase();
    if (email.length > 0 && email.includes("@")) {
      set.add(email);
    }
  }
  return set;
}

export function isChatModeratorEmail(
  email: string | null | undefined,
  rawEnv?: string,
): boolean {
  if (!email) return false;
  const moderators = parseChatModeratorEmails(rawEnv);
  if (moderators.size === 0) return false;
  return moderators.has(email.trim().toLowerCase());
}
