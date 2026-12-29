import Image from "next/image";
import type { CharacterGender } from "@/db/schema";
import { CHARACTER_ASSETS } from "@/lib/assets";

interface CharacterAvatarProps {
  gender: CharacterGender;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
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

export function CharacterAvatar({
  gender,
  size = "md",
  className = "",
}: CharacterAvatarProps) {
  const profile = CHARACTER_ASSETS[gender];
  const isMale = gender === "male";

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border ${
        isMale
          ? "border-crimson-500/40 bg-gradient-to-b from-crimson-500/15 via-night-850 to-night-950"
          : "border-indigo-400/40 bg-gradient-to-b from-indigo-500/20 via-night-850 to-night-950"
      } ${SIZE_CLASSES[size]} ${className}`}
    >
      {profile.portrait ? (
        <Image
          src={profile.portrait}
          alt={`Ilustrasi karakter ${profile.codeName} (${profile.genderLabel})`}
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
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-indigo-400/50 bg-indigo-500/20 shadow-inner shadow-indigo-300/20">
            <span className="font-jp text-2xl font-bold text-indigo-200">
              雪
            </span>
          </div>
          {size === "lg" ? (
            <div className="mt-3 space-y-0.5">
              <p className="text-xs font-semibold tracking-wider text-indigo-200 uppercase">
                {profile.codeName}
              </p>
              <p className="text-[11px] text-slate-400">
                Avatar siap diperbarui dari aset lokal
              </p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
