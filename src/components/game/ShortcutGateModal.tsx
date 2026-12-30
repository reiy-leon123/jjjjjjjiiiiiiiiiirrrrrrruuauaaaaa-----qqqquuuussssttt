"use client";

import { ArrowRight, Zap } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface ShortcutGateModalProps {
  open: boolean;
  loading: boolean;
  onTakeShortcut: () => void;
  onTakeNormalPath: () => void;
}

export function ShortcutGateModal({
  open,
  loading,
  onTakeShortcut,
  onTakeNormalPath,
}: ShortcutGateModalProps) {
  return (
    <Modal
      open={open}
      onClose={onTakeNormalPath}
      title="Gerbang Jalan Pintas Ditemukan!"
      description="Sebuah Torii tersembunyi membuka jalur cepat menuju Checkpoint berikutnya."
      dismissible={false}
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-gold-400/35 bg-gold-500/10 p-4 text-sm text-amber-100">
          <div className="flex items-center gap-2 font-bold text-gold-400">
            <Zap className="h-4 w-4" />
            <span>Tantangan Cepat 8 Detik</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-200">
            <li>
              <strong>Jika benar:</strong> langsung melompat{" "}
              <strong>+35%</strong> melewati 2 monster + bonus{" "}
              <strong>+25 EXP</strong>.
            </li>
            <li>
              <strong>Jika salah / habis waktu:</strong> tidak terkena damage
              penalti langsung, tetapi kamu{" "}
              <strong className="text-amber-300">
                disergap Mini-Boss di tempat
              </strong>{" "}
              — dan setelah mengalahkannya tetap harus melewati Monster 2 &amp;
              3 di jalur normal!
            </li>
          </ul>
        </div>

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={onTakeNormalPath}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 disabled:opacity-50"
          >
            <span>Jalur Normal</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onTakeShortcut}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-gold-400 px-5 py-2 text-sm font-bold text-night-950 transition hover:brightness-110 disabled:opacity-60"
          >
            <Zap className="h-4 w-4" />
            <span>{loading ? "Menyiapkan..." : "Ambil Jalan Pintas"}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
