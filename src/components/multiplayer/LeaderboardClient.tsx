"use client";

import {
  ArrowLeft,
  Calendar,
  Crown,
  Medal,
  ShoppingBag,
  Swords,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AudioToggle } from "@/components/ui/AudioToggle";
import { CharacterAvatar } from "@/components/ui/CharacterAvatar";
import { JLPT_LEVELS, type JlptLevel } from "@/db/schema";
import type {
  LeaderboardEntryDTO,
  LeaderboardResultDTO,
  LeaderboardScope,
} from "@/lib/mp-service";

interface LeaderboardClientProps {
  initialData: LeaderboardResultDTO;
  honorTokens: number;
  characterId: string;
}

function getRankBadgeIcon(pos: number | null) {
  if (pos === 1) return <Crown className="h-5 w-5 text-gold-400" />;
  if (pos === 2) return <Medal className="h-5 w-5 text-slate-300" />;
  if (pos === 3) return <Medal className="h-5 w-5 text-amber-600" />;
  return null;
}

export function LeaderboardClient({
  initialData,
  honorTokens,
  characterId,
}: LeaderboardClientProps) {
  const [data, setData] = useState<LeaderboardResultDTO>(initialData);
  const [jlptLevel, setJlptLevel] = useState<JlptLevel>(initialData.jlptLevel);
  const [scope, setScope] = useState<LeaderboardScope>(initialData.scope);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadLeaderboard(
    nextJlpt: JlptLevel,
    nextScope: LeaderboardScope,
  ) {
    setJlptLevel(nextJlpt);
    setScope(nextScope);
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(
        `/api/multiplayer/leaderboard?jlpt=${encodeURIComponent(nextJlpt)}&scope=${encodeURIComponent(nextScope)}`,
        { cache: "no-store" },
      );
      const json = (await res.json().catch(() => null)) as
        | (LeaderboardResultDTO & { error?: { message?: string } })
        | null;

      if (!res.ok || !json?.entries) {
        setErrorMsg(
          json?.error?.message ?? "Gagal memuat data papan peringkat.",
        );
        return;
      }

      setData(json);
    } catch {
      setErrorMsg("Koneksi terputus saat memuat leaderboard.");
    } finally {
      setLoading(false);
    }
  }

  function renderScoreColumn(entry: LeaderboardEntryDTO) {
    if (scope === "weekly") {
      return (
        <div className="text-right">
          <p className="font-mono text-sm font-black text-emerald-300">
            +{entry.weeklyMmrGain}
          </p>
          <p className="font-mono text-[10px] text-slate-400">
            {entry.mmr} MMR
          </p>
        </div>
      );
    }
    return (
      <div className="text-right">
        <p className="font-mono text-sm font-black text-gold-400">
          {entry.mmr} MMR
        </p>
        <p className="font-mono text-[10px] text-slate-400">
          Puncak {entry.peakMmr}
        </p>
      </div>
    );
  }

  const self = data.selfEntry;

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/multiplayer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-night-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Arena</span>
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-slate-50">
              Papan Peringkat Arena
            </h1>
            <p className="text-xs text-slate-400">
              Top 50 Ranked · {honorTokens} Honor Token
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/multiplayer/shop"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-bold text-gold-300 transition hover:bg-amber-500/20"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Honor Shop</span>
          </Link>
          <AudioToggle />
        </div>
      </header>

      <main className="mt-6 space-y-5">
        {/* Filter Scope & JLPT */}
        <section className="rounded-3xl border border-slate-800 bg-night-900/95 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void loadLeaderboard(jlptLevel, "weekly")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                  scope === "weekly"
                    ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-700 bg-night-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Mingguan (WIB)</span>
              </button>
              <button
                type="button"
                onClick={() => void loadLeaderboard(jlptLevel, "alltime")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition ${
                  scope === "alltime"
                    ? "border-gold-400/70 bg-gold-500/15 text-gold-300"
                    : "border-slate-700 bg-night-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>All-Time</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {JLPT_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => void loadLeaderboard(lvl, scope)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    jlptLevel === lvl
                      ? "border-crimson-400 bg-crimson-600/30 text-white"
                      : "border-slate-700 bg-night-950 text-slate-400 hover:border-slate-500"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-400">
            {scope === "weekly"
              ? `Periode minggu ini: ${data.weekKey} (Reset otomatis setiap Senin 00:00 WIB)`
              : `Periode bulan ini: ${data.monthKey} (Soft-reset -20% MMR setiap tanggal 1 pukul 00:00 WIB)`}
          </p>
        </section>

        {/* Kartu Sorotan Peringkat Kamu */}
        {self ? (
          <section className="rounded-3xl border border-gold-400/45 bg-gradient-to-r from-amber-950/35 via-night-900 to-indigo-950/40 p-5">
            <p className="mb-2 text-[11px] font-bold tracking-wider text-gold-400 uppercase">
              Peringkat Kamu · JLPT {data.jlptLevel}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold-400/40 bg-night-950 font-mono text-sm font-black text-gold-400">
                  {self.rankPosition ? `#${self.rankPosition}` : "—"}
                </div>
                <CharacterAvatar
                  heroId={self.heroId}
                  gender={self.gender}
                  size="xs"
                  frameMeta={self.frameMeta}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-bold text-slate-50">
                      {self.name}
                    </span>
                    {self.titleLabel ? (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          self.titleBadgeClass ??
                          "border-slate-600/70 bg-slate-800/80 text-slate-100"
                        }`}
                      >
                        {self.titleLabel}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${self.rank.badgeClass}`}
                    >
                      {self.rank.name}{" "}
                      <span className="font-jp">{self.rank.kanji}</span>
                    </span>
                    <span>
                      Lv. {self.level} · {self.wins}M / {self.losses}K
                    </span>
                  </div>
                </div>
              </div>
              {renderScoreColumn(self)}
            </div>
          </section>
        ) : null}

        {errorMsg ? (
          <div className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        {/* Daftar Top 50 */}
        <section className="rounded-3xl border border-slate-800 bg-night-900/95 p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-50">
              Top 50 Pendekar JLPT {data.jlptLevel}
            </h2>
            {loading ? (
              <span className="text-xs text-gold-400">Memuat peringkat...</span>
            ) : null}
          </div>

          {data.entries.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-night-950/70 px-4 py-10 text-center">
              <Swords className="mx-auto h-8 w-8 text-slate-600" />
              <p className="mt-2 text-sm font-semibold text-slate-300">
                Belum ada peringkat tercatat di kategori ini.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Mainkan Ranked 1v1 Arena JLPT {data.jlptLevel} untuk menjadi
                yang pertama!
              </p>
              <Link
                href="/multiplayer?tab=versus"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white hover:bg-crimson-500"
              >
                <span>Masuk Ranked 1v1</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {data.entries.map((entry) => {
                const isSelf = entry.characterId === characterId;
                const podiumIcon = getRankBadgeIcon(entry.rankPosition);
                return (
                  <div
                    key={entry.characterId}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${
                      isSelf
                        ? "border-gold-400/60 bg-amber-950/25"
                        : entry.rankPosition === 1
                          ? "border-gold-400/40 bg-night-950"
                          : "border-slate-800 bg-night-950/80"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-night-900 font-mono text-xs font-black text-slate-300">
                        {podiumIcon ?? `#${entry.rankPosition ?? "-"}`}
                      </div>
                      <CharacterAvatar
                        heroId={entry.heroId}
                        gender={entry.gender}
                        size="xs"
                        frameMeta={entry.frameMeta}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-slate-100">
                            {entry.name}
                          </span>
                          {isSelf ? (
                            <span className="rounded bg-gold-500/20 px-1.5 py-0.5 text-[10px] font-bold text-gold-400">
                              Kamu
                            </span>
                          ) : null}
                          {entry.titleLabel ? (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                entry.titleBadgeClass ??
                                "border-slate-600/70 bg-slate-800/80 text-slate-100"
                              }`}
                            >
                              {entry.titleLabel}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${entry.rank.badgeClass}`}
                          >
                            {entry.rank.name}{" "}
                            <span className="font-jp">{entry.rank.kanji}</span>
                          </span>
                          <span>
                            Lv. {entry.level} · {entry.wins}M/{entry.losses}K
                          </span>
                        </div>
                      </div>
                    </div>

                    {renderScoreColumn(entry)}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
