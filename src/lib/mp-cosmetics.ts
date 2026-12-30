export interface MultiplayerEmote {
  id: string;
  text: string;
  jp: string;
  accentHex: string;
}

export interface HonorTitleMeta {
  label: string;
  badgeClass: string;
  colorHex: string;
}

export interface HonorFrameMeta {
  borderClass: string;
  ringClass: string;
  glowHex: string;
}

export interface EquippedCosmeticsSnapshot {
  titleId: string | null;
  titleLabel: string | null;
  titleBadgeClass: string | null;
  frameId: string | null;
  frameMeta: HonorFrameMeta | null;
  auraId: string | null;
  auraColorHex: string | null;
  unlockedEmotePacks: string[];
}

export const EMPTY_EQUIPPED_COSMETICS: EquippedCosmeticsSnapshot = {
  titleId: null,
  titleLabel: null,
  titleBadgeClass: null,
  frameId: null,
  frameMeta: null,
  auraId: null,
  auraColorHex: null,
  unlockedEmotePacks: [],
};

export const DEFAULT_MULTIPLAYER_EMOTES: readonly MultiplayerEmote[] = [
  {
    id: "yoroshiku",
    text: "Yoroshiku!",
    jp: "よろしく！",
    accentHex: "#38bdf8",
  },
  { id: "sugoi", text: "Sugoi!", jp: "すごい！", accentHex: "#fbbf24" },
  { id: "gomen", text: "Gomen!", jp: "ごめん！", accentHex: "#f43f5e" },
  { id: "ganbatte", text: "Ganbatte!", jp: "頑張って！", accentHex: "#34d399" },
  { id: "majika", text: "Maji ka?!", jp: "マジか？！", accentHex: "#c084fc" },
  { id: "otsukare", text: "Otsukare!", jp: "お疲れ！", accentHex: "#f472b6" },
];

export const EMOTE_PACK_CATALOG: Record<string, readonly MultiplayerEmote[]> = {
  "honor-emote-samurai": [
    { id: "ikuzo", text: "Ikuzo!", jp: "行くぞ！", accentHex: "#f43f5e" },
    { id: "migoto", text: "Migoto!", jp: "見事！", accentHex: "#fbbf24" },
    {
      id: "madamada",
      text: "Mada mada!",
      jp: "まだまだ！",
      accentHex: "#38bdf8",
    },
    {
      id: "arigatou",
      text: "Arigatou!",
      jp: "ありがとう！",
      accentHex: "#34d399",
    },
  ],
  "honor-emote-festival": [
    { id: "yatta", text: "Yatta!", jp: "やった！", accentHex: "#fbbf24" },
    { id: "banzai", text: "Banzai!", jp: "万歳！", accentHex: "#f472b6" },
    { id: "daijoubu", text: "Daijoubu!", jp: "大丈夫！", accentHex: "#34d399" },
    {
      id: "kakkoii",
      text: "Kakkoii!",
      jp: "かっこいい！",
      accentHex: "#c084fc",
    },
  ],
};

export interface ParsedHonorAssetMeta {
  description: string;
  label?: string;
  badgeClass?: string;
  colorHex?: string;
  borderClass?: string;
  ringClass?: string;
  glowHex?: string;
  emotes?: MultiplayerEmote[];
}

export function parseHonorAssetMeta(raw: string): ParsedHonorAssetMeta {
  try {
    const parsed = JSON.parse(raw) as Partial<ParsedHonorAssetMeta>;
    return {
      description:
        typeof parsed.description === "string"
          ? parsed.description
          : "Kosmetik Honor Shop.",
      label: typeof parsed.label === "string" ? parsed.label : undefined,
      badgeClass:
        typeof parsed.badgeClass === "string" ? parsed.badgeClass : undefined,
      colorHex:
        typeof parsed.colorHex === "string" ? parsed.colorHex : undefined,
      borderClass:
        typeof parsed.borderClass === "string" ? parsed.borderClass : undefined,
      ringClass:
        typeof parsed.ringClass === "string" ? parsed.ringClass : undefined,
      glowHex: typeof parsed.glowHex === "string" ? parsed.glowHex : undefined,
      emotes: Array.isArray(parsed.emotes) ? parsed.emotes : undefined,
    };
  } catch {
    return { description: "Kosmetik Honor Shop." };
  }
}

export function resolveUnlockedEmotes(
  unlockedPackIds: readonly string[],
): MultiplayerEmote[] {
  const result: MultiplayerEmote[] = [...DEFAULT_MULTIPLAYER_EMOTES];
  const seen = new Set(result.map((e) => e.id));

  for (const packId of unlockedPackIds) {
    const extras = EMOTE_PACK_CATALOG[packId];
    if (!extras) continue;
    for (const emote of extras) {
      if (seen.has(emote.id)) continue;
      seen.add(emote.id);
      result.push(emote);
    }
  }

  return result;
}

const ALL_MULTIPLAYER_EMOTES_BY_ID: ReadonlyMap<string, MultiplayerEmote> =
  new Map(
    [
      ...DEFAULT_MULTIPLAYER_EMOTES,
      ...Object.values(EMOTE_PACK_CATALOG).flat(),
    ].map((item) => [item.id, item]),
  );

export function getMultiplayerEmoteMeta(
  emoteId: string,
): MultiplayerEmote | null {
  return ALL_MULTIPLAYER_EMOTES_BY_ID.get(emoteId) ?? null;
}
