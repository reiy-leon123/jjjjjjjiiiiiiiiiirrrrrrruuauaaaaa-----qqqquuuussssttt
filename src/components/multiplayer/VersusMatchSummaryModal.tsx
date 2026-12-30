"use client";

import {
  ArrowRight,
  BookOpen,
  Coins,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { getRankByMmr } from "@/lib/mp-ranking";
import type {
  MpVersusMatchSummary,
  MpVersusWinReason,
} from "@/stores/useMultiplayerStore";

interface VersusMatchSummaryModalProps {
  open: boolean;
  summary: MpVersusMatchSummary | null;
  myCharacterId: string;
  opponentConnected: boolean;
  rematchRequestedBy: string[];
  onRequestRematch: () => void;
  onReturnToLobby?: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

const WIN_REASON_LABELS: Record<MpVersusWinReason, string> = {
  ko: "KO — HP lawan habis!",
  hp_lead: "Unggul HP di akhir ronde",
  sudden_death: "Penentuan Sudden Death!",
  walkover_dc: "Menang WO (lawan terputus)",
  walkover_afk: "Menang WO (timeout 2× beruntun)",
  draw: "Pertandingan berakhir seri",
};

export function VersusMatchSummaryModal({
  open,
  summary,
  myCharacterId,
  opponentConnected,
  rematchRequestedBy,
  onRequestRematch,
  onReturnToLobby,
  onLeaveRoom,
  onClose,
}: VersusMatchSummaryModalProps) {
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
  const opp =
    summary.players.find((p) => p.characterId !== myCharacterId) ?? null;
  const myMistakes = me?.mistakes ?? [];
  const iRequestedRematch = rematchRequestedBy.includes(myCharacterId);
  const oppRequestedRematch = opp
    ? rematchRequestedBy.includes(opp.characterId)
    : false;
  const canRematch = !summary.isShadowMatch && opponentConnected;
  const rankAfter = getRankByMmr(me?.newMmr ?? 0);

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

  const title = summary.draw
    ? "Duel Berakhir Seri!"
    : me?.won
      ? "Kemenangan Arena Duel!"
      : "Duel Selesai — Bangkit Lagi!";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={`JLPT ${summary.jlptLevel} · ${WIN_REASON_LABELS[summary.winReason]} · ${summary.roundsPlayed} ronde`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Animasi Naik Pangkat Ranked */}
        {me && summary.mode === "versus_ranked" && me.promoted ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="rounded-2xl border border-gold-400/75 bg-gradient-to-r from-amber-950/65 via-rose-950/50 to-amber-950/65 p-4 text-center shadow-lg shadow-amber-900/30"
          >
            <p className="text-[11px] font-bold tracking-widest text-gold-400 uppercase">
              Naik Pangkat Ranked!
            </p>
            <div className="mt-2 flex items-center justify-center gap-3 text-lg font-black">
              <span className="text-slate-300">{me.rankBeforeName}</span>
              <ArrowRight className="h-5 w-5 text-gold-400" />
              <span className="text-gold-300">
                {me.rankAfterName}{" "}
                <span className="font-jp">{rankAfter.kanji}</span>
              </span>
            </div>
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Demotion Shield 2× kekalahan pertama aktif!
            </p>
          </motion.div>
        ) : null}

        {/* Hadiah & Perubahan MMR */}
        {me ? (
          <div className="rounded-2xl border border-gold-400/35 bg-gradient-to-r from-amber-950/35 via-night-950 to-rose-950/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-gold-400" />
                <span className="font-bold text-slate-50">
                  Hasil &amp; Hadiah Kamu
                </span>
              </div>
              {summary.mode === "versus_ranked" ? (
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${
                    me.mmrDelta > 0
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                      : me.mmrDelta < 0
                        ? "border-rose-400/50 bg-rose-500/15 text-rose-300"
                        : "border-slate-600 bg-slate-800 text-slate-300"
                  }`}
                >
                  {me.mmrDelta > 0 ? `+${me.mmrDelta}` : me.mmrDelta} MMR (
                  {me.newMmr})
                </span>
              ) : me.friendlyLimitReached ? (
                <span className="rounded-full border border-amber-500/40 bg-amber-950/50 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  Batas 5× hadiah Friendly hari ini tercapai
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

        {/* Skor 1v1 */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {summary.players.map((p) => (
            <div
              key={p.characterId}
              className={`rounded-xl border px-3 py-2.5 text-xs ${
                p.won
                  ? "border-emerald-500/45 bg-emerald-950/20"
                  : "border-slate-800 bg-night-950"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-100">
                  {p.name}
                  {p.isShadow ? " (Shadow)" : ""}
                </span>
                <span className="font-bold text-gold-400">
                  {p.draw ? "SERI" : p.won ? "MENANG" : "KALAH"}
                </span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-slate-300">
                DMG {p.totalDamage} · ✓ {p.correctCount} · ✗ {p.wrongCount}
              </p>
            </div>
          ))}
        </div>

        {/* Soal Salah & Opt-in FSRS */}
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
            <div className="max-h-36 space-y-2 overflow-y-auto pr-1">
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
            Sempurna! Tidak ada jawaban salah pada duel ini.
          </p>
        )}

        {/* Instant Rematch & Navigasi */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <div>
            {canRematch ? (
              <button
                type="button"
                disabled={iRequestedRematch}
                onClick={onRequestRematch}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  oppRequestedRematch
                    ? "bg-emerald-600 text-white ring-2 ring-gold-400 hover:bg-emerald-500"
                    : iRequestedRematch
                      ? "border border-slate-700 bg-slate-800 text-slate-400"
                      : "bg-sky-600 text-white hover:bg-sky-500"
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {iRequestedRematch
                    ? "Menunggu Lawan..."
                    : oppRequestedRematch
                      ? "Lawan Mengajak Tanding Ulang — Terima!"
                      : "Tanding Ulang (1 Klik)"}
                </span>
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onLeaveRoom}
              className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-500/60 hover:text-rose-200"
            >
              Keluar Lobby
            </button>
            {onReturnToLobby ? (
              <button
                type="button"
                onClick={onReturnToLobby}
                className="rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-crimson-500"
              >
                Kembali ke Lobby
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}
