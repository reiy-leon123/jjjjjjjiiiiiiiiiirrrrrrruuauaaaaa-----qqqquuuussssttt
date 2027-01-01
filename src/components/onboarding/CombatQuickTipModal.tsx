"use client";

import { ShieldCheck, Sparkles, Swords, Zap } from "lucide-react";
import { useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";

interface CombatQuickTipModalProps {
  open: boolean;
  onDone: () => void;
}

export function CombatQuickTipModal({
  open,
  onDone,
}: CombatQuickTipModalProps) {
  const isSubmittingRef = useRef(false);
  const [saving, setSaving] = useState(false);

  async function handleDismiss() {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setSaving(true);
    try {
      await fetch("/api/character", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingCombatTipDone: true }),
      });
    } catch {
      // Tetap lanjutkan masuk pertarungan agar pemain tidak terblokir gangguan jaringan sementara
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
      onDone();
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => void handleDismiss()}
      title="Tips Cepat Pertarungan"
      description="3 rahasia singkat agar menang lebih mudah di setiap zona JLPT."
      dismissible={!saving}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
          <Zap className="mt-0.5 h-5 w-5 shrink-0 text-gold-400" />
          <div>
            <p className="text-sm font-bold text-slate-50">
              1. Jawab Cepat = Critical &amp; Isi Spirit Gauge
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Jawaban benar mengisi Ki (Spirit Gauge) 15–20%, dan jawaban cepat
              (Critical) mengisinya hingga 25–45%.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-crimson-500/35 bg-crimson-500/10 p-3.5">
          <Swords className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
          <div>
            <p className="text-sm font-bold text-slate-50">
              2. Lepaskan Jurus Khas saat Ki 100%
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Saat Spirit Gauge penuh, kamu bebas memilih{" "}
              <strong className="text-gold-300">Tulis Huruf</strong> (bonus +5
              Koin jika sempurna tanpa panduan) atau{" "}
              <strong className="text-sky-300">Soal Jurus</strong> untuk efek
              khas Hero.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
          <div>
            <p className="text-sm font-bold text-slate-50">
              3. Manfaatkan Item Bantu di Boss Battle
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              Beli <em>Onigiri Hangat</em> (heal HP), <em>Gulungan Waktu</em>{" "}
              (+5–10d), dan <em>Kacamata Furigana</em> di Toko untuk membantu
              melawan Boss &amp; Boss Rage.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleDismiss()}
            className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-500 disabled:opacity-50"
          >
            Lewati
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleDismiss()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{saving ? "Menyimpan..." : "Siap Bertarung!"}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
