"use client";

import {
  ArrowLeft,
  ArrowRight,
  Plus,
  RefreshCw,
  Shield,
  Swords,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { AudioToggle } from "@/components/ui/AudioToggle";
import type { CharacterGender, JlptLevel } from "@/db/schema";
import { JLPT_LEVELS } from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import {
  type CoopQuestionCategory,
  getValidCoopCategories,
} from "@/lib/mp-categories";
import type { WeeklyRaidBoss } from "@/lib/mp-raid-rotation";
import type { CharacterMultiplayerSummary } from "@/lib/mp-service";

interface PublicRoomSummary {
  code: string;
  hostName: string;
  jlptLevel: JlptLevel;
  category: CoopQuestionCategory;
  playerCount: number;
  maxPlayers: number;
  phase: string;
}

interface MultiplayerHubClientProps {
  character: {
    id: string;
    name: string;
    gender: CharacterGender;
    level: number;
  };
  summary: CharacterMultiplayerSummary;
  weeklyBoss: WeeklyRaidBoss;
  wsUrl: string | null;
}

const CATEGORY_LABELS: Record<CoopQuestionCategory, string> = {
  mixed: "Campuran",
  kana: "Kana (Hiragana & Katakana)",
  kanji: "Kanji",
  vocab: "Kosakata",
  grammar: "Tata Bahasa",
};

function wsToHttpBase(wsUrl: string): string {
  return wsUrl
    .replace(/^wss:\/\//i, "https://")
    .replace(/^ws:\/\//i, "http://")
    .replace(/\/+$/, "");
}

export function MultiplayerHubClient({
  character,
  summary,
  weeklyBoss,
  wsUrl,
}: MultiplayerHubClientProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);

  const [jlptLevel, setJlptLevel] = useState<JlptLevel>("N5");
  const [category, setCategory] = useState<CoopQuestionCategory>("mixed");
  const [isPublic, setIsPublic] = useState(true);
  const [joinCode, setJoinCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const validCategories = getValidCoopCategories(jlptLevel);

  useEffect(() => {
    audioEngine.stopAmbience();
    audioEngine.playBgm("hub");
  }, []);

  useEffect(() => {
    if (!validCategories.includes(category)) {
      setCategory("mixed");
    }
  }, [category, validCategories]);

  const fetchPublicRooms = useCallback(async () => {
    if (!wsUrl) return;
    setLoadingRooms(true);
    try {
      const httpBase = wsToHttpBase(wsUrl);
      const res = await fetch(`${httpBase}/public-rooms`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as { rooms?: PublicRoomSummary[] };
      if (Array.isArray(json.rooms)) {
        setPublicRooms(json.rooms);
      }
    } catch {
      // Server real-time mungkin belum menyala di lingkungan lokal
    } finally {
      setLoadingRooms(false);
    }
  }, [wsUrl]);

  useEffect(() => {
    void fetchPublicRooms();
  }, [fetchPublicRooms]);

  async function handleCreateParty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wsUrl || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setCreating(true);
    setErrorMsg(null);

    try {
      const ticketRes = await fetch("/api/multiplayer/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const ticketJson = (await ticketRes.json().catch(() => null)) as {
        ticket?: string;
        error?: { message?: string };
      } | null;

      if (!ticketRes.ok || !ticketJson?.ticket) {
        setErrorMsg(
          ticketJson?.error?.message ?? "Gagal mengambil tiket multiplayer.",
        );
        return;
      }

      const httpBase = wsToHttpBase(wsUrl);
      const roomRes = await fetch(`${httpBase}/rooms/coop`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ticketJson.ticket}`,
        },
        body: JSON.stringify({ jlptLevel, category, isPublic }),
      });
      const roomJson = (await roomRes.json().catch(() => null)) as {
        code?: string;
        error?: string;
      } | null;

      if (!roomRes.ok || !roomJson?.code) {
        setErrorMsg(roomJson?.error ?? "Gagal membuat party Co-op.");
        return;
      }

      router.push(`/multiplayer/coop/${roomJson.code}`);
    } catch {
      setErrorMsg(
        "Tidak dapat terhubung ke server Arena Multiplayer. Pastikan server real-time aktif.",
      );
    } finally {
      isSubmittingRef.current = false;
      setCreating(false);
    }
  }

  function handleJoinByCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/.test(cleaned)) {
      setErrorMsg("Kode party harus 6 karakter valid (tanpa 0/O/1/I/L).");
      return;
    }
    setErrorMsg(null);
    router.push(`/multiplayer/coop/${cleaned}`);
  }

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/hub"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-night-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Hub Utama</span>
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-slate-50">
              Arena Multiplayer
            </h1>
            <p className="text-xs text-slate-400">
              {character.name} · Lv. {character.level} · {summary.honorTokens}{" "}
              Honor Token
            </p>
          </div>
        </div>

        <AudioToggle />
      </header>

      <main className="mt-6 space-y-6">
        {/* Banner Weekly Raid Boss */}
        <section className="rounded-3xl border border-rose-500/40 bg-gradient-to-br from-rose-950/55 via-night-900 to-night-950 p-6 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-rose-400/50 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300 uppercase">
                  Weekly Raid Boss · {weeklyBoss.weekKey}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    summary.dailyFirstClearDone
                      ? "border-slate-700 bg-night-950 text-slate-400"
                      : "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                  }`}
                >
                  {summary.dailyFirstClearDone
                    ? "Daily First Clear sudah diambil hari ini"
                    : "Daily First Clear 2× Koin & Token tersedia!"}
                </span>
              </div>
              <h2 className="mt-2 text-2xl font-black text-slate-50">
                {weeklyBoss.name}{" "}
                <span className="font-jp text-lg text-gold-400">
                  {weeklyBoss.jpTitle}
                </span>
              </h2>
              <p className="text-sm text-slate-300">
                {weeklyBoss.title} · Asal Zona {weeklyBoss.jlptOrigin}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-night-950/80 px-4 py-3 text-xs">
              <p className="text-slate-400">Stok Consumable Tim</p>
              <p className="mt-1 font-semibold text-emerald-300">
                Onigiri: {summary.consumables.onigiri} · Gulungan Waktu:{" "}
                {summary.consumables.timeScroll}
              </p>
            </div>
          </div>
        </section>

        {!wsUrl ? (
          <section className="rounded-2xl border border-amber-500/40 bg-amber-950/30 p-5 text-sm text-amber-200">
            <p className="font-bold">Server Real-Time Belum Dikonfigurasi</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
              Tambahkan variabel <code>NEXT_PUBLIC_MP_WS_URL</code> pada
              environment aplikasi (misalnya <code>ws://127.0.0.1:8787</code>{" "}
              saat menjalankan <code>wrangler dev</code> di{" "}
              <code>mp-server/</code>).
            </p>
          </section>
        ) : null}

        {errorMsg ? (
          <div className="rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Buat Party Co-op */}
          <form
            onSubmit={(e) => void handleCreateParty(e)}
            className="space-y-4 rounded-3xl border border-slate-800 bg-night-900/95 p-6"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15">
                <Users className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-50">
                  Buat Party Co-op (2–4 Pemain)
                </h2>
                <p className="text-xs text-slate-400">
                  Pilih tingkatan JLPT &amp; kategori soal.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                htmlFor="mp-create-jlpt"
                className="block space-y-1 text-xs font-semibold text-slate-300"
              >
                <span>Tingkatan JLPT</span>
                <select
                  id="mp-create-jlpt"
                  value={jlptLevel}
                  onChange={(e) => setJlptLevel(e.target.value as JlptLevel)}
                  className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 focus:border-gold-400 focus:outline-none"
                >
                  {JLPT_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      JLPT {lvl}
                    </option>
                  ))}
                </select>
              </label>

              <label
                htmlFor="mp-create-category"
                className="block space-y-1 text-xs font-semibold text-slate-300"
              >
                <span>Kategori Soal</span>
                <select
                  id="mp-create-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as CoopQuestionCategory)
                  }
                  className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 focus:border-gold-400 focus:outline-none"
                >
                  {validCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-night-950 accent-crimson-500"
              />
              <span>
                Tampilkan di daftar Public Party agar pemain lain bisa gabung
              </span>
            </label>

            <button
              type="submit"
              disabled={!wsUrl || creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-rose-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-crimson-900/35 transition hover:from-crimson-500 hover:to-rose-400 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>{creating ? "Membuat Party..." : "Buat Party Co-op"}</span>
            </button>
          </form>

          {/* Gabung Kode 6 Karakter + Info Versus 6B */}
          <div className="flex flex-col justify-between gap-4">
            <form
              onSubmit={handleJoinByCode}
              className="space-y-3 rounded-3xl border border-slate-800 bg-night-900/95 p-6"
            >
              <h2 className="text-lg font-bold text-slate-50">
                Gabung Lewat Kode Party
              </h2>
              <label
                htmlFor="mp-join-code"
                className="block space-y-1 text-xs font-semibold text-slate-300"
              >
                <span>Kode Party (6 Karakter)</span>
                <input
                  id="mp-join-code"
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) =>
                    setJoinCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                    )
                  }
                  placeholder="Contoh: K7M2PX"
                  className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 font-mono text-base tracking-widest text-slate-100 uppercase focus:border-gold-400 focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={!wsUrl || joinCode.length !== 6}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gold-400/50 bg-gold-500/15 px-4 py-2.5 text-sm font-bold text-gold-300 transition hover:bg-gold-500/25 disabled:opacity-45"
              >
                <span>Gabung Party</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="rounded-2xl border border-slate-800 bg-night-900/75 p-4 text-xs text-slate-300">
              <div className="flex items-center gap-2 font-bold text-sky-300">
                <Swords className="h-4 w-4" />
                <span>Versus 1v1 Ranked, Leaderboard &amp; Honor Shop</span>
              </div>
              <p className="mt-1 text-slate-400">
                Sedang disiapkan pada Tahap 6B &amp; 6C. Saat ini kamu sudah
                bisa mengumpulkan Honor Token lewat Co-op Boss Raid!
              </p>
            </div>
          </div>
        </div>

        {/* Daftar Public Party Aktif */}
        <section className="rounded-3xl border border-slate-800 bg-night-900/95 p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-sky-400" />
              <h2 className="text-lg font-bold text-slate-50">
                Public Party Aktif
              </h2>
            </div>
            <button
              type="button"
              disabled={!wsUrl || loadingRooms}
              onClick={() => void fetchPublicRooms()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-night-950 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingRooms ? "animate-spin" : ""}`}
              />
              <span>Segarkan</span>
            </button>
          </div>

          {publicRooms.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-slate-800 bg-night-950/70 px-4 py-6 text-center text-xs text-slate-400">
              Belum ada Public Party yang menunggu. Buat party baru atau gabung
              memakai kode dari temanmu!
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {publicRooms.map((room) => (
                <div
                  key={room.code}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-night-950 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-gold-400">
                        {room.code}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                        {room.jlptLevel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Host: {room.hostName} · {CATEGORY_LABELS[room.category]}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {room.playerCount}/{room.maxPlayers} pendekar
                    </p>
                  </div>
                  <Link
                    href={`/multiplayer/coop/${room.code}`}
                    className="rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-sky-500"
                  >
                    Gabung
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
