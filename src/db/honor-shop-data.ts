import type { HonorItemType } from "./schema";

export interface HonorEmoteItem {
  id: string;
  text: string;
  jp: string;
  accentHex: string;
}

export interface HonorShopItemMeta {
  description: string;
  label?: string;
  badgeClass?: string;
  colorHex?: string;
  borderClass?: string;
  ringClass?: string;
  glowHex?: string;
  emotes?: HonorEmoteItem[];
}

export interface SeedHonorShopItem {
  id: string;
  name: string;
  type: HonorItemType;
  priceTokens: number;
  assetMeta: HonorShopItemMeta;
}

/**
 * Katalog kosmetik Honor Shop (100% non-Pay-to-Win: zero bonus ATK/DEF/HP).
 * Di-seed secara idempoten melalui `bun run db:seed`.
 */
export const SEED_HONOR_SHOP_ITEMS: SeedHonorShopItem[] = [
  // --- 4 Title (Gelar) ---
  {
    id: "honor-title-ronin",
    name: "Ronin Bahasa",
    type: "title",
    priceTokens: 60,
    assetMeta: {
      label: "Ronin Bahasa",
      badgeClass: "border-slate-500/60 bg-slate-800/80 text-slate-100",
      colorHex: "#cbd5e1",
      description: "Gelar pengelana huruf Jepang yang gigih menaklukkan arena.",
    },
  },
  {
    id: "honor-title-sensei-raid",
    name: "Penakluk Raid",
    type: "title",
    priceTokens: 120,
    assetMeta: {
      label: "Penakluk Raid",
      badgeClass: "border-emerald-500/60 bg-emerald-950/80 text-emerald-300",
      colorHex: "#34d399",
      description:
        "Gelar kehormatan bagi pendekar andalan dalam Boss Raid tim.",
    },
  },
  {
    id: "honor-title-kensei",
    name: "Kensei Kanji",
    type: "title",
    priceTokens: 200,
    assetMeta: {
      label: "Kensei Kanji",
      badgeClass: "border-sky-500/60 bg-sky-950/80 text-sky-300",
      colorHex: "#38bdf8",
      description: "Gelar pendekar pedang yang tajam membaca ribuan Kanji.",
    },
  },
  {
    id: "honor-title-aruji-legenda",
    name: "Legenda Aruji",
    type: "title",
    priceTokens: 350,
    assetMeta: {
      label: "Legenda Aruji",
      badgeClass: "border-gold-400/70 bg-amber-950/80 text-gold-400",
      colorHex: "#fbbf24",
      description:
        "Gelar tertinggi sang legenda Arena Multiplayer Aruji Quest.",
    },
  },

  // --- 4 Frame (Bingkai Avatar) ---
  {
    id: "honor-frame-sakura",
    name: "Bingkai Sakura Malam",
    type: "frame",
    priceTokens: 80,
    assetMeta: {
      borderClass: "border-pink-400/80",
      ringClass: "ring-2 ring-pink-400/50",
      glowHex: "#f472b6",
      description: "Bingkai lembut bernuansa kelopak sakura di bawah rembulan.",
    },
  },
  {
    id: "honor-frame-crimson",
    name: "Bingkai Pedang Crimson",
    type: "frame",
    priceTokens: 140,
    assetMeta: {
      borderClass: "border-rose-500/85",
      ringClass: "ring-2 ring-crimson-500/60",
      glowHex: "#f43f5e",
      description:
        "Bingkai tajam bersemangat merah torii untuk petarung sejati.",
    },
  },
  {
    id: "honor-frame-jade",
    name: "Bingkai Naga Giok",
    type: "frame",
    priceTokens: 220,
    assetMeta: {
      borderClass: "border-emerald-400/85",
      ringClass: "ring-2 ring-emerald-400/60",
      glowHex: "#34d399",
      description:
        "Bingkai giok zamrud yang melambangkan ketenangan dan fokus.",
    },
  },
  {
    id: "honor-frame-shogun-gold",
    name: "Bingkai Emas Shogun",
    type: "frame",
    priceTokens: 320,
    assetMeta: {
      borderClass: "border-gold-400",
      ringClass: "ring-2 ring-amber-400/75 shadow-lg shadow-amber-500/25",
      glowHex: "#fbbf24",
      description: "Bingkai berlapis emas kemuliaan para Shogun arena.",
    },
  },

  // --- 4 Slash Aura (Warna Efek Tebasan PixiJS) ---
  {
    id: "honor-aura-sakura",
    name: "Aura Tebasan Sakura",
    type: "aura",
    priceTokens: 90,
    assetMeta: {
      colorHex: "#f472b6",
      description: "Kilau tebasan merah muda sakura saat menyerang musuh.",
    },
  },
  {
    id: "honor-aura-azure",
    name: "Aura Petir Biru",
    type: "aura",
    priceTokens: 150,
    assetMeta: {
      colorHex: "#38bdf8",
      description: "Kilau listrik biru tajam yang menyertai serangan cepat.",
    },
  },
  {
    id: "honor-aura-crimson",
    name: "Aura Api Crimson",
    type: "aura",
    priceTokens: 220,
    assetMeta: {
      colorHex: "#f43f5e",
      description: "Kilau api merah membara yang cocok untuk Boss Battle.",
    },
  },
  {
    id: "honor-aura-gold",
    name: "Aura Emas Aruji",
    type: "aura",
    priceTokens: 320,
    assetMeta: {
      colorHex: "#fbbf24",
      description: "Kilau keemasan agung khas sang master Aruji Quest.",
    },
  },

  // --- 2 Emote Pack (Paket Stiker Arena) ---
  {
    id: "honor-emote-samurai",
    name: "Paket Stiker Samurai",
    type: "emote_pack",
    priceTokens: 100,
    assetMeta: {
      description: "Membuka 4 stiker semangat bertarung ala samurai di arena.",
      emotes: [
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
    },
  },
  {
    id: "honor-emote-festival",
    name: "Paket Stiker Matsuri",
    type: "emote_pack",
    priceTokens: 160,
    assetMeta: {
      description:
        "Membuka 4 stiker ceria bertema festival musim panas Jepang.",
      emotes: [
        { id: "yatta", text: "Yatta!", jp: "やった！", accentHex: "#fbbf24" },
        { id: "banzai", text: "Banzai!", jp: "万歳！", accentHex: "#f472b6" },
        {
          id: "daijoubu",
          text: "Daijoubu!",
          jp: "大丈夫！",
          accentHex: "#34d399",
        },
        {
          id: "kakkoii",
          text: "Kakkoii!",
          jp: "かっこいい！",
          accentHex: "#c084fc",
        },
      ],
    },
  },
];
