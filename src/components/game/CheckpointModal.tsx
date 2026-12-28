"use client";

import { Flag, Heart, Home, Play, Save } from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";

interface CheckpointModalProps {
  open: boolean;
  saving: boolean;
  jlptLevel: string;
  stageNumber: number;
  checkpointNumber: number;
  currentHp: number;
  maxHp: number;
  healedAmount: number;
  errorMessage: string | null;
  onContinue: () => void;
  onOpenManualSave: () => void;
}

export function CheckpointModal({
  open,
  saving,
  jlptLevel,
  stageNumber,
  checkpointNumber,
  currentHp,
  maxHp,
  healedAmount,
  errorMessage,
  onContinue,
  onOpenManualSave,
}: CheckpointModalProps) {
  return (
    <Modal
      open={open}
      onClose={onContinue}
      title="Checkpoint Tercapai!"
      description={
        saving
          ? "Menyimpan progres otomatis ke database..."
          : "Progres Anda sudah tersimpan otomatis di slot Auto-Save."
      }
      dismissible={false}
    >
      <div className="space-y-4">
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-gold-400/35 bg-gold-500/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-amber-200">
              <Flag className="h-3.5 w-3.5 text-gold-400" />
              Posisi Tersimpan
            </div>
            <p className="mt-1 text-base font-bold text-slate-50">
              {jlptLevel} · Stage {stageNumber} · CP {checkpointNumber}
            </p>
          </div>

          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-emerald-200">
              <Heart className="h-3.5 w-3.5 text-emerald-400" />
              HP Dipulihkan
            </div>
            <p className="mt-1 text-base font-bold text-slate-50">
              {currentHp} / {maxHp}
              {healedAmount > 0 ? (
                <span className="ml-1.5 text-xs font-semibold text-emerald-300">
                  (+{healedAmount})
                </span>
              ) : null}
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

          <button
            type="button"
            disabled={saving}
            onClick={onOpenManualSave}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gold-400/45 bg-gold-500/10 px-4 py-2 text-sm font-semibold text-gold-400 transition hover:bg-gold-500/20 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>Simpan Manual</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={onContinue}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2 text-sm font-bold text-white transition hover:from-crimson-500 hover:to-rose-500 disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Lanjut Jalan</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
