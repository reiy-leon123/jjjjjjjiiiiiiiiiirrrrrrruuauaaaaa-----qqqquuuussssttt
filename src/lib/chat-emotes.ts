import { resolveAssetUrl } from "./asset-url";

export type ChatEmoteCategory = "expression" | "action" | "rpg" | "japan";

export interface ChatEmoteItem {
  id: string;
  category: ChatEmoteCategory;
  label: string;
  shortcode: string;
  unicode: string;
  path: string;
}

export const CHAT_EMOTE_CATEGORIES: readonly {
  id: ChatEmoteCategory;
  label: string;
}[] = [
  { id: "expression", label: "Ekspresi" },
  { id: "action", label: "Aksi & Tim" },
  { id: "rpg", label: "RPG & Raid" },
  { id: "japan", label: "Jepang" },
];

export const CHAT_EMOTES: readonly ChatEmoteItem[] = [
  // Ekspresi (14)
  {
    id: "grin",
    category: "expression",
    label: "Senyum Lebar",
    shortcode: ":grin:",
    unicode: "😆",
    path: "/emotes/grin.webp",
  },
  {
    id: "joy",
    category: "expression",
    label: "Ngakak",
    shortcode: ":joy:",
    unicode: "😂",
    path: "/emotes/joy.webp",
  },
  {
    id: "heart-eyes",
    category: "expression",
    label: "Suka Banget",
    shortcode: ":heart-eyes:",
    unicode: "😍",
    path: "/emotes/heart-eyes.webp",
  },
  {
    id: "cool",
    category: "expression",
    label: "Kakkoii!",
    shortcode: ":cool:",
    unicode: "😎",
    path: "/emotes/cool.webp",
  },
  {
    id: "thinking",
    category: "expression",
    label: "Mikir",
    shortcode: ":thinking:",
    unicode: "🤔",
    path: "/emotes/thinking.webp",
  },
  {
    id: "sweat",
    category: "expression",
    label: "Gomen / Waduh",
    shortcode: ":sweat:",
    unicode: "😅",
    path: "/emotes/sweat.webp",
  },
  {
    id: "shock",
    category: "expression",
    label: "Maji ka?!",
    shortcode: ":shock:",
    unicode: "😲",
    path: "/emotes/shock.webp",
  },
  {
    id: "cry",
    category: "expression",
    label: "Nangis",
    shortcode: ":cry:",
    unicode: "😭",
    path: "/emotes/cry.webp",
  },
  {
    id: "angry",
    category: "expression",
    label: "Kesal",
    shortcode: ":angry:",
    unicode: "😡",
    path: "/emotes/angry.webp",
  },
  {
    id: "mindblown",
    category: "expression",
    label: "Kaget Parah",
    shortcode: ":mindblown:",
    unicode: "🤯",
    path: "/emotes/mindblown.webp",
  },
  {
    id: "pleading",
    category: "expression",
    label: "Mohon / Tolong",
    shortcode: ":pleading:",
    unicode: "🥺",
    path: "/emotes/pleading.webp",
  },
  {
    id: "salute",
    category: "expression",
    label: "Siap!",
    shortcode: ":salute:",
    unicode: "🫡",
    path: "/emotes/salute.webp",
  },
  {
    id: "party",
    category: "expression",
    label: "Yatta!",
    shortcode: ":party:",
    unicode: "🥳",
    path: "/emotes/party.webp",
  },
  {
    id: "sleepy",
    category: "expression",
    label: "Ngantuk",
    shortcode: ":sleepy:",
    unicode: "😴",
    path: "/emotes/sleepy.webp",
  },

  // Aksi & Tim (10)
  {
    id: "thumbs-up",
    category: "action",
    label: "Mantap",
    shortcode: ":thumbs-up:",
    unicode: "👍",
    path: "/emotes/thumbs-up.webp",
  },
  {
    id: "clap",
    category: "action",
    label: "Tepuk Tangan",
    shortcode: ":clap:",
    unicode: "👏",
    path: "/emotes/clap.webp",
  },
  {
    id: "pray",
    category: "action",
    label: "Yoroshiku / Arigatou",
    shortcode: ":pray:",
    unicode: "🙏",
    path: "/emotes/pray.webp",
  },
  {
    id: "muscle",
    category: "action",
    label: "Ganbatte!",
    shortcode: ":muscle:",
    unicode: "💪",
    path: "/emotes/muscle.webp",
  },
  {
    id: "wave",
    category: "action",
    label: "Halo",
    shortcode: ":wave:",
    unicode: "👋",
    path: "/emotes/wave.webp",
  },
  {
    id: "ok",
    category: "action",
    label: "Daijoubu!",
    shortcode: ":ok:",
    unicode: "👌",
    path: "/emotes/ok.webp",
  },
  {
    id: "raised-hands",
    category: "action",
    label: "Banzai!",
    shortcode: ":raised-hands:",
    unicode: "🙌",
    path: "/emotes/raised-hands.webp",
  },
  {
    id: "handshake",
    category: "action",
    label: "GG / Kerja Bagus",
    shortcode: ":handshake:",
    unicode: "🤝",
    path: "/emotes/handshake.webp",
  },
  {
    id: "eyes",
    category: "action",
    label: "Pantau",
    shortcode: ":eyes:",
    unicode: "👀",
    path: "/emotes/eyes.webp",
  },
  {
    id: "heart",
    category: "action",
    label: "Suka",
    shortcode: ":heart:",
    unicode: "❤️",
    path: "/emotes/heart.webp",
  },

  // RPG & Raid (12)
  {
    id: "swords",
    category: "rpg",
    label: "Ikuzo / Duel!",
    shortcode: ":swords:",
    unicode: "⚔️",
    path: "/emotes/swords.webp",
  },
  {
    id: "shield",
    category: "rpg",
    label: "Bertahan",
    shortcode: ":shield:",
    unicode: "🛡️",
    path: "/emotes/shield.webp",
  },
  {
    id: "fire",
    category: "rpg",
    label: "Semangat / Streak!",
    shortcode: ":fire:",
    unicode: "🔥",
    path: "/emotes/fire.webp",
  },
  {
    id: "sparkles",
    category: "rpg",
    label: "Sugoi!",
    shortcode: ":sparkles:",
    unicode: "✨",
    path: "/emotes/sparkles.webp",
  },
  {
    id: "trophy",
    category: "rpg",
    label: "Juara / MVP",
    shortcode: ":trophy:",
    unicode: "🏆",
    path: "/emotes/trophy.webp",
  },
  {
    id: "crown",
    category: "rpg",
    label: "Shogun",
    shortcode: ":crown:",
    unicode: "👑",
    path: "/emotes/crown.webp",
  },
  {
    id: "lightning",
    category: "rpg",
    label: "Critical Hit!",
    shortcode: ":lightning:",
    unicode: "⚡",
    path: "/emotes/lightning.webp",
  },
  {
    id: "skull",
    category: "rpg",
    label: "K.O.",
    shortcode: ":skull:",
    unicode: "💀",
    path: "/emotes/skull.webp",
  },
  {
    id: "oni",
    category: "rpg",
    label: "Boss Oni",
    shortcode: ":oni:",
    unicode: "👹",
    path: "/emotes/oni.webp",
  },
  {
    id: "tengu",
    category: "rpg",
    label: "Tengu",
    shortcode: ":tengu:",
    unicode: "👺",
    path: "/emotes/tengu.webp",
  },
  {
    id: "hourglass",
    category: "rpg",
    label: "Gulungan Waktu",
    shortcode: ":hourglass:",
    unicode: "⏳",
    path: "/emotes/hourglass.webp",
  },
  {
    id: "boom",
    category: "rpg",
    label: "All-Out Slash!",
    shortcode: ":boom:",
    unicode: "💥",
    path: "/emotes/boom.webp",
  },

  // Nihongo & Jepang (12)
  {
    id: "onigiri",
    category: "japan",
    label: "Onigiri Heal",
    shortcode: ":onigiri:",
    unicode: "🍙",
    path: "/emotes/onigiri.webp",
  },
  {
    id: "sakura",
    category: "japan",
    label: "Sakura",
    shortcode: ":sakura:",
    unicode: "🌸",
    path: "/emotes/sakura.webp",
  },
  {
    id: "torii",
    category: "japan",
    label: "Gerbang Torii",
    shortcode: ":torii:",
    unicode: "⛩️",
    path: "/emotes/torii.webp",
  },
  {
    id: "fuji",
    category: "japan",
    label: "Gunung Fuji",
    shortcode: ":fuji:",
    unicode: "🗻",
    path: "/emotes/fuji.webp",
  },
  {
    id: "lantern",
    category: "japan",
    label: "Lentera Festival",
    shortcode: ":lantern:",
    unicode: "🏮",
    path: "/emotes/lantern.webp",
  },
  {
    id: "dango",
    category: "japan",
    label: "Dango",
    shortcode: ":dango:",
    unicode: "🍡",
    path: "/emotes/dango.webp",
  },
  {
    id: "ramen",
    category: "japan",
    label: "Ramen",
    shortcode: ":ramen:",
    unicode: "🍜",
    path: "/emotes/ramen.webp",
  },
  {
    id: "tea",
    category: "japan",
    label: "Otsukare / Teh",
    shortcode: ":tea:",
    unicode: "🍵",
    path: "/emotes/tea.webp",
  },
  {
    id: "scroll",
    category: "japan",
    label: "Gulungan Ilmu",
    shortcode: ":scroll:",
    unicode: "📜",
    path: "/emotes/scroll.webp",
  },
  {
    id: "books",
    category: "japan",
    label: "Belajar JLPT",
    shortcode: ":books:",
    unicode: "📚",
    path: "/emotes/books.webp",
  },
  {
    id: "hundred",
    category: "japan",
    label: "Migoto / 100 Poin!",
    shortcode: ":hundred:",
    unicode: "💯",
    path: "/emotes/hundred.webp",
  },
  {
    id: "koinobori",
    category: "japan",
    label: "Koinobori",
    shortcode: ":koinobori:",
    unicode: "🎏",
    path: "/emotes/koinobori.webp",
  },
];

export const CHAT_EMOTES_BY_ID: ReadonlyMap<string, ChatEmoteItem> = new Map(
  CHAT_EMOTES.map((item) => [item.id, item]),
);

/** Pemetaan 14 Emote Multiplayer Honor/Default ke ikon WebP di public/emotes/ */
export const MULTIPLAYER_EMOTE_ICON_IDS: Readonly<Record<string, string>> = {
  yoroshiku: "wave",
  sugoi: "sparkles",
  gomen: "sweat",
  ganbatte: "muscle",
  majika: "shock",
  otsukare: "tea",
  ikuzo: "swords",
  migoto: "hundred",
  madamada: "fire",
  arigatou: "pray",
  yatta: "party",
  banzai: "raised-hands",
  daijoubu: "ok",
  kakkoii: "cool",
};

export function getChatEmoteUrl(emoteId: string): string | null {
  const item = CHAT_EMOTES_BY_ID.get(emoteId);
  return item ? resolveAssetUrl(item.path) : null;
}

export function getMultiplayerEmoteIconUrl(mpEmoteId: string): string | null {
  const mappedId = MULTIPLAYER_EMOTE_ICON_IDS[mpEmoteId];
  return mappedId ? getChatEmoteUrl(mappedId) : null;
}

export type ChatMessageToken =
  { type: "text"; value: string } | { type: "emote"; emote: ChatEmoteItem };

const SHORTCODE_REGEX = /:([a-z0-9-]+):/g;
export const MAX_RENDERED_EMOTES_PER_MESSAGE = 5;

/**
 * Memecah pesan teks biasa menjadi token teks dan emote terkurasi berdasarkan shortcode `:id:`.
 * Shortcode yang tidak terdaftar atau melewati batas maksimum tetap ditampilkan sebagai teks biasa.
 */
export function parseChatMessageTokens(
  message: string,
  maxEmotes = MAX_RENDERED_EMOTES_PER_MESSAGE,
): ChatMessageToken[] {
  const tokens: ChatMessageToken[] = [];
  let lastIndex = 0;
  let renderedEmotes = 0;

  const pushText = (chunk: string) => {
    if (!chunk) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === "text") {
      prev.value += chunk;
    } else {
      tokens.push({ type: "text", value: chunk });
    }
  };

  for (const match of message.matchAll(SHORTCODE_REGEX)) {
    const start = match.index ?? 0;
    const full = match[0];
    const id = match[1] ?? "";
    const emote = CHAT_EMOTES_BY_ID.get(id);

    if (start > lastIndex) {
      pushText(message.slice(lastIndex, start));
    }

    if (emote && renderedEmotes < maxEmotes) {
      tokens.push({ type: "emote", emote });
      renderedEmotes += 1;
    } else {
      pushText(full);
    }

    lastIndex = start + full.length;
  }

  if (lastIndex < message.length) {
    pushText(message.slice(lastIndex));
  }

  return tokens;
}

export interface ChatBubbleTextPreview {
  displayText: string;
  emoteOnly: boolean;
  truncated: boolean;
}

export const CHAT_BUBBLE_MAX_CHARS = 60;

/**
 * Menyiapkan pratinjau pesan room chat (teks murni maupun campuran teks + shortcode/emoji)
 * untuk ditampilkan sebagai speech bubble di atas karakter (~60 karakter visual tanpa memotong `:id:`).
 */
export function extractChatBubblePreview(
  text: string,
  maxChars = CHAT_BUBBLE_MAX_CHARS,
): ChatBubbleTextPreview | null {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return null;

  const limit = Math.max(8, Math.floor(maxChars));
  const tokens = parseChatMessageTokens(
    normalized,
    MAX_RENDERED_EMOTES_PER_MESSAGE,
  );
  let out = "";
  let visualChars = 0;
  let truncated = false;
  let hasNonEmoteText = false;

  for (const token of tokens) {
    if (token.type === "emote") {
      const emoteCost = 2;
      if (visualChars + emoteCost > limit && out.length > 0) {
        truncated = true;
        break;
      }
      out += token.emote.shortcode;
      visualChars += emoteCost;
      continue;
    }

    const chars = Array.from(token.value);
    if (chars.some((ch) => ch.trim().length > 0)) {
      hasNonEmoteText = true;
    }
    for (const ch of chars) {
      if (visualChars >= limit) {
        truncated = true;
        break;
      }
      out += ch;
      visualChars += 1;
    }
    if (truncated) break;
  }

  let displayText = out.trim();
  if (!displayText) return null;
  if (truncated) {
    displayText = `${displayText.replace(/\s+$/u, "")}…`;
  }

  return {
    displayText,
    emoteOnly: !hasNonEmoteText,
    truncated,
  };
}

export interface ChatBubblePreview {
  iconUrl: string | null;
  unicode: string | null;
  caption: string | null;
}

const FIRST_UNICODE_EMOJI_RE = /\p{Extended_Pictographic}/u;

/**
 * Mengambil ikon emoji pertama (shortcode WebP terkurasi atau Unicode) dari pesan chat
 * untuk ditampilkan sebagai speech bubble di atas karakter/nama selama beberapa detik.
 */
export function extractFirstBubbleFromChatText(
  text: string,
): ChatBubblePreview | null {
  const tokens = parseChatMessageTokens(text, 5);
  const firstEmoteToken = tokens.find((t) => t.type === "emote");

  let iconUrl: string | null = null;
  let unicode: string | null = null;

  if (firstEmoteToken && firstEmoteToken.type === "emote") {
    iconUrl = getChatEmoteUrl(firstEmoteToken.emote.id);
    unicode = firstEmoteToken.emote.unicode;
  } else {
    const unicodeMatch = text.match(FIRST_UNICODE_EMOJI_RE);
    if (!unicodeMatch?.[0]) return null;
    unicode = unicodeMatch[0];
  }

  const captionRaw = tokens
    .filter((t): t is { type: "text"; value: string } => t.type === "text")
    .map((t) => t.value)
    .join(" ")
    .replace(FIRST_UNICODE_EMOJI_RE, "")
    .replace(/\s+/g, " ")
    .trim();

  const caption =
    captionRaw.length === 0
      ? null
      : captionRaw.length > 24
        ? `${captionRaw.slice(0, 23).trimEnd()}…`
        : captionRaw;

  return { iconUrl, unicode, caption };
}
