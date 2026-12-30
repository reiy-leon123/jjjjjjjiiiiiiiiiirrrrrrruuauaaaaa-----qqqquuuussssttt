"use client";

import { BookOpen, Coins, Sparkles, Swords, Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type { MpMatchSummary } from "@/stores/useMultiplayerStore";

interface MatchSummaryModalProps {
  open: boolean;
  summary: MpMatchSummary | null;
  myCharacterId: string;
  onReturnToLobby: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function MatchSummaryModal({
  open,
  summary,
  myCharacterId,
  onReturnToLobby,
  onLeaveRoom,
  onClose,
}: MatchSummaryModalProps) {
  const isSubmittingRef = useRef(false);
  const [savingFsrs, setSavingFsrs] = useState(false);
  const [savedFsrsCount, setSavedFsrsCount] = useState<number | null>(null);
  const [fsrsError, setFsrsError] = useState<string | null>(null);
  const matchId = summary?.matchId ?? "";

  useEffect(() => {
    if (!matchId) return;
    setSavedFsrsCount(null);
    setFsrsError(null);
    setSavingFsrs(false);
  }, [matchId]);

  if (!summary) return null;

  const me =
    summary.players.find((p) => p.characterId === myCharacterId) ?? null;
  const myMistakes = me?.mistakes ?? [];

  async function handleSaveMistakes() {
    if (!summary || isSubmittingRef.current || savedFsrsCount !== null) return;
    isSubmittingRef.current = true;
    setSavingFsrs(true);
    setFsrsError(null);

    try {
      const res = await fetch("/api/multiplayer/save-mistakes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId: summary.matchId }),
      });
      const json = (await res.json().catch(() => null)) as {
        savedCount?: number;
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setFsrsError(
          json?.error?.message ??
            "Gagal menyimpan soal salah ke Grimoire FSRS.",
        );
        return;
      }

      setSavedFsrsCount(json?.savedCount ?? myMistakes.length);
    } catch {
      setFsrsError("Koneksi terputus saat menyimpan ke Grimoire FSRS.");
    } finally {
      isSubmittingRef.current = false;
      setSavingFsrs(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        summary.won
          ? "Raid Boss Berhasil Ditaklukkan!"
          : "Raid Berakhir — Coba Lagi!"
      }
      description={`JLPT ${summary.jlptLevel} · ${summary.roundsPlayed} ronde dimainkan`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Hadiah Pemain */}
        {me ? (
          <div className="rounded-2xl border border-gold-400/35 bg-gradient-to-r from-amber-950/35 via-night-950 to-rose-950/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-gold-400" />
                <span className="font-bold text-slate-50">Hadiah Kamu</span>
              </div>
              {summary.isPracticeSubset ? (
                <span className="rounded-full border border-amber-500/45 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  Mode Latihan ({summary.customLessonCount ?? 0} huruf · 50% EXP
                  &amp; Koin)
                </span>
              ) : me.dailyFirstClearApplied ? (
                <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  Daily First Clear 2×!
                </span>
              ) : null}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-slate-800 bg-night-900 p-2.5">
                <Sparkles className="mx-auto h-4 w-4 text-sky-400" />
                <p className="mt-1 text-base font-extrabold text-slate-50">
                  +{me.expGained}
                </p>
                <p className="text-[10px] text-slate-400">EXP</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-night-900 p-2.5">
                <Coins className="mx-auto h-4 w-4 text-gold-400" />
                <p className="mt-1 text-base font-extrabold text-gold-400">
                  +{me.coinsGained}
                </p>
                <p className="text-[10px] text-slate-400">Koin</p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-night-900 p-2.5">
                <Swords className="mx-auto h-4 w-4 text-rose-400" />
                <p className="mt-1 text-base font-extrabold text-rose-300">
                  +{me.honorTokensGained}
                </p>
                <p className="text-[10px] text-slate-400">Honor Token</p>
              </div>
            </div>

            {me.leveledUp ? (
              <p className="mt-2.5 text-center text-xs font-bold text-gold-400">
                Selamat! Karakter naik ke Level {me.newLevel}!
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Papan Kontribusi Tim */}
        <div className="space-y-1.5">
          <p className="text-xs font-bold tracking-wide text-slate-400 uppercase">
            Kontribusi Tim
          </p>
          {summary.players.map((p) => (
            <div
              key={p.characterId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-night-950 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-100">{p.name}</span>
                {p.mvpLabel ? (
                  <span className="rounded-full border border-gold-400/50 bg-gold-500/15 px-2 py-0.5 text-[10px] font-bold text-gold-400">
                    MVP · {p.mvpLabel} (+{p.mvpBonusTokens})
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] text-slate-300">
                <span>DMG {p.totalDamage}</span>
                <span className="text-emerald-400">✓ {p.correctCount}</span>
                <span className="text-rose-400">✗ {p.wrongCount}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Soal Salah & Tombol Opt-In FSRS */}
        {myMistakes.length > 0 ? (
          <div className="space-y-2 rounded-2xl border border-slate-800 bg-night-950/90 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-rose-300">
                Soal yang Salah ({myMistakes.length})
              </p>
              <button
                type="button"
                disabled={savingFsrs || savedFsrsCount !== null}
                onClick={() => void handleSaveMistakes()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/50 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-60"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>
                  {savedFsrsCount !== null
                    ? `Tersimpan ke FSRS (${savedFsrsCount})`
                    : savingFsrs
                      ? "Menyimpan..."
                      : "Masukkan ke Grimoire FSRS"}
                </span>
              </button>
            </div>

            {fsrsError ? (
              <p className="text-xs text-rose-400">{fsrsError}</p>
            ) : null}

            {savedFsrsCount !== null ? (
              <div className="flex flex-wrap gap-3 text-xs">
                <Link
                  href="/history"
                  className="font-semibold text-gold-400 underline underline-offset-2"
                >
                  Lihat di Grimoire (/history)
                </Link>
                <Link
                  href="/practice"
                  className="font-semibold text-sky-300 underline underline-offset-2"
                >
                  Latih di Practice Arena (/practice)
                </Link>
              </div>
            ) : null}

            <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
              {myMistakes.map((m) => (
                <div
                  key={m.cardKey}
                  className="rounded-lg border border-slate-800 bg-night-900 px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-slate-200">
                    {m.prompt}{" "}
                    {m.subPrompt ? (
                      <span className="font-jp text-gold-400">
                        {m.subPrompt}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-emerald-300">
                    Jawaban: {m.revealedAnswerText}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {m.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-center text-xs font-semibold text-emerald-300">
            Sempurna! Tidak ada jawaban salah pada pertandingan ini.
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-500/60 hover:text-rose-200"
          >
            Keluar Lobby
          </button>
          <button
            type="button"
            onClick={onReturnToLobby}
            className="rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-crimson-500"
          >
            Kembali ke Lobby
          </button>
        </div>
      </div>
    </Modal>
  );
}
