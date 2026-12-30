"use client";

import { Coins, Crown, Heart, Home, Play, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import type { StageEnderTier } from "@/lib/combat";

interface StageClearModalProps {
  open: boolean;
  jlptLevel: string;
  bossName: string;
  enderTier?: StageEnderTier;
  unlockedStage: number;
  coinsGained: number;
  maxHp: number;
  onContinue: () => void;
}

export function StageClearModal({
  open,
  jlptLevel,
  bossName,
  enderTier = "mega_boss",
  unlockedStage,
  coinsGained,
  maxHp,
  onContinue,
}: StageClearModalProps) {
  const tierHeading =
    enderTier === "mega_boss"
      ? "Stage Clear! Mega Boss Dikalahkan!"
      : enderTier === "captain"
        ? "Stage Clear! Captain Pemanasan Tumbang!"
        : "Stage Clear! Mini-Boss Dikalahkan!";
  const coinLabel =
    enderTier === "mega_boss"
      ? "Bonus Koin Mega Boss"
      : enderTier === "captain"
        ? "Bonus Koin Captain"
        : "Bonus Koin Mini-Boss";

  return (
    <Modal
      open={open}
      onClose={onContinue}
      title={tierHeading}
      description={`${bossName} di zona JLPT ${jlptLevel} berhasil ditaklukkan. Stage ${unlockedStage} kini terbuka.`}
      dismissible={false}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-gold-400/40 bg-gold-500/10 p-3.5 text-center">
            <Crown className="mx-auto h-5 w-5 text-gold-400" />
            <p className="mt-1 text-[11px] text-amber-200">Stage Terbuka</p>
            <p className="text-base font-bold text-slate-50">
              Stage {unlockedStage}
            </p>
          </div>
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-center">
            <Coins className="mx-auto h-5 w-5 text-amber-400" />
            <p className="mt-1 text-[11px] text-amber-200">{coinLabel}</p>
            <p className="text-base font-bold text-gold-400">
              +{coinsGained} Koin
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-center">
            <Heart className="mx-auto h-5 w-5 text-emerald-400" />
            <p className="mt-1 text-[11px] text-emerald-200">Pemulihan Penuh</p>
            <p className="text-base font-bold text-slate-50">
              {maxHp} / {maxHp} HP
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
          <Link
            href="/hub"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500"
          >
            <Home className="h-4 w-4" />
            <span>Kembali ke Hub</span>
          </Link>

          <Link
            href="/shop"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gold-400/45 bg-gold-500/10 px-4 py-2 text-sm font-semibold text-gold-400 transition hover:bg-gold-500/20"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Buka Toko</span>
          </Link>

          <button
            type="button"
            onClick={onContinue}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2 text-sm font-bold text-white transition hover:from-crimson-500 hover:to-rose-500"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Lanjut Stage {unlockedStage}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
