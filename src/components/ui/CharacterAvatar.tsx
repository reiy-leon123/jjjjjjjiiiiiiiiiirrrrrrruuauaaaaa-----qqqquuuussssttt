import Image from "next/image";
import type { CharacterGender, HeroId } from "@/db/schema";
import { HERO_PROFILES, resolveHeroId } from "@/lib/assets";
import type { HonorFrameMeta } from "@/lib/mp-cosmetics";

interface CharacterAvatarProps {
  heroId?: HeroId;
  gender?: CharacterGender;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  frameMeta?: HonorFrameMeta | null;
  titleLabel?: string | null;
}

const SIZE_CLASSES: Record<
  NonNullable<CharacterAvatarProps["size"]>,
  string
> = {
  xs: "h-12 w-12",
  sm: "h-20 w-20",
  md: "h-24 w-24",
  lg: "h-48 w-full",
};

const EMBLEM_RING_CLASSES: Record<HeroId, string> = {
  kenji: "border-rose-400/50 bg-rose-500/20 text-rose-100",
  yuki: "border-indigo-400/50 bg-indigo-500/20 text-indigo-100",
  fist: "border-orange-400/55 bg-orange-500/20 text-orange-100",
  onmyouji: "border-purple-400/55 bg-purple-500/20 text-purple-100",
};

export function CharacterAvatar({
  heroId,
  gender,
  size = "md",
  className = "",
  frameMeta,
  titleLabel,
}: CharacterAvatarProps) {
  const resolvedHeroId = resolveHeroId(heroId, gender);
  const profile = HERO_PROFILES[resolvedHeroId];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border ${
        frameMeta
          ? `${frameMeta.borderClass} ${frameMeta.ringClass} bg-gradient-to-b from-night-850 to-night-950`
          : `${profile.borderClass} bg-gradient-to-b ${profile.gradientClass}`
      } ${SIZE_CLASSES[size]} ${className}`}
      style={
        frameMeta ? { boxShadow: `0 0 18px ${frameMeta.glowHex}44` } : undefined
      }
    >
      {profile.portrait ? (
        <Image
          src={profile.portrait}
          alt={`Ilustrasi karakter ${profile.codeName} (${profile.title})`}
          fill
          sizes={
            size === "lg"
              ? "(max-width: 768px) 100vw, 320px"
              : size === "xs"
                ? "48px"
                : "96px"
          }
          className="object-contain object-bottom p-0.5 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
          priority={size === "lg"}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center">
          <div
            className={`flex items-center justify-center rounded-full border shadow-inner ${
              size === "xs"
                ? "h-8 w-8 text-lg"
                : size === "sm"
                  ? "h-12 w-12 text-2xl"
                  : "h-14 w-14 text-3xl"
            } ${EMBLEM_RING_CLASSES[resolvedHeroId]}`}
          >
            <span className="font-jp font-bold">{profile.emblemKanji}</span>
          </div>
          {size === "lg" ? (
            <div className="mt-2.5 space-y-0.5">
              <p className="text-xs font-bold tracking-wider text-slate-100 uppercase">
                {profile.codeName}
              </p>
              <p className="text-[11px] text-slate-300">{profile.title}</p>
              <p className="text-[10px] text-slate-400">
                Sprite visual segera hadir
              </p>
            </div>
          ) : null}
        </div>
      )}
      {titleLabel && size !== "xs" ? (
        <span className="pointer-events-none absolute inset-x-1 bottom-1 truncate rounded-md border border-slate-700/70 bg-night-950/85 px-1.5 py-0.5 text-center text-[9px] font-bold text-gold-400 backdrop-blur-sm">
          {titleLabel}
        </span>
      ) : null}
    </div>
  );
}
