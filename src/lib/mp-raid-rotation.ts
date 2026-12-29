import type { JlptLevel } from "@/db/schema";
import { resolveAssetUrl } from "./asset-url";
import { getWibWeeklyPeriodKey } from "./mp-ranking";

export interface WeeklyRaidBoss {
  slug: string;
  jlptOrigin: JlptLevel;
  name: string;
  title: string;
  jpTitle: string;
  spritePath: string;
  accentHex: string;
  weekKey: string;
}

const RAID_BOSS_ROTATION: readonly Omit<WeeklyRaidBoss, "weekKey">[] = [
  {
    slug: "minotaur-ganas",
    jlptOrigin: "N5",
    name: "Minotaur Ganas",
    title: "Penguasa Desa Awal",
    jpTitle: "猛牛の鬼",
    spritePath: "/monsters/n5/boss-minotaur.webp",
    accentHex: "#e11d48",
  },
  {
    slug: "garuda-es",
    jlptOrigin: "N4",
    name: "Garuda Es",
    title: "Penjaga Hutan Bambu",
    jpTitle: "氷の怪鳥",
    spritePath: "/monsters/n4/boss-garuda-es.webp",
    accentHex: "#38bdf8",
  },
  {
    slug: "phoenix-api",
    jlptOrigin: "N3",
    name: "Phoenix Api",
    title: "Roh Kuil Kabut",
    jpTitle: "不死鳥・鳳凰",
    spritePath: "/monsters/n3/boss-phoenix.webp",
    accentHex: "#f59e0b",
  },
  {
    slug: "panglima-bertaring",
    jlptOrigin: "N2",
    name: "Panglima Bertaring",
    title: "Jenderal Kastel Senja",
    jpTitle: "牙の戦神",
    spritePath: "/monsters/n2/boss-panglima-bertaring.webp",
    accentHex: "#f43f5e",
  },
  {
    slug: "naga-agung-tiamat",
    jlptOrigin: "N1",
    name: "Naga Agung Tiamat",
    title: "Maharaja Puncak Aruji",
    jpTitle: "至高の龍神",
    spritePath: "/monsters/n1/boss-tiamat.webp",
    accentHex: "#d946ef",
  },
];

export function getWeeklyRaidBoss(nowMs = Date.now()): WeeklyRaidBoss {
  const weekKey = getWibWeeklyPeriodKey(nowMs);
  const match = weekKey.match(/^(\d{4})-W(\d{2})$/);
  const year = match ? Number(match[1]) : 2026;
  const week = match ? Number(match[2]) : 1;
  const index = (year * 53 + week) % RAID_BOSS_ROTATION.length;
  const boss = RAID_BOSS_ROTATION[index] ?? RAID_BOSS_ROTATION[0];
  return {
    ...boss,
    spritePath: resolveAssetUrl(boss.spritePath),
    weekKey,
  };
}
