"use client";

import {
  ArrowLeft,
  ArrowRight,
  Plus,
  RefreshCw,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Swords,
  Trophy,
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
import type { CharacterGender, HeroId, JlptLevel } from "@/db/schema";
import { JLPT_LEVELS } from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import {
  type CoopQuestionCategory,
  getValidCoopCategories,
} from "@/lib/mp-categories";
import { isPracticeSubsetCount } from "@/lib/mp-picker";
import type { WeeklyRaidBoss } from "@/lib/mp-raid-rotation";
import type { CharacterMultiplayerSummary } from "@/lib/mp-service";
import type {
  MpDifficulty,
  MpVersusModifier,
} from "@/stores/useMultiplayerStore";
import { MultiplayerLessonPickerModal } from "./MultiplayerLessonPickerModal";

interface PublicRoomSummary {
  code: string;
  hostName: string;
  jlptLevel: JlptLevel;
  category: CoopQuestionCategory;
  difficulty?: MpDifficulty;
  customLessonCount?: number;
  isPracticeSubset?: boolean;
  playerCount: number;
  maxPlayers: number;
  phase: string;
}

const MP_DIFFICULTY_META: Record<
  MpDifficulty,
  { label: string; coopDesc: string; badgeClass: string }
> = {
  normal: {
    label: "Normal",
    coopDesc: "1 Wave · Raid Boss standar (12 ronde · 1× hadiah)",
    badgeClass: "border-emerald-500/45 bg-emerald-500/15 text-emerald-300",
  },
  hard: {
    label: "Sulit",
    coopDesc: "2 Wave (Mini-Boss → Mega Boss) · 16 ronde · +40% hadiah",
    badgeClass: "border-amber-500/45 bg-amber-500/15 text-amber-300",
  },
  extreme: {
    label: "Ekstrem",
    coopDesc:
      "2 Wave (Mini-Boss → Mega Boss Enrage 60%) · 20 ronde · +80% hadiah",
    badgeClass: "border-rose-500/50 bg-rose-500/15 text-rose-300",
  },
};

interface MultiplayerHubClientProps {
  character: {
    id: string;
    name: string;
    heroId?: HeroId;
    gender: CharacterGender;
    level: number;
  };
  summary: CharacterMultiplayerSummary;
  weeklyBoss: WeeklyRaidBoss;
  wsUrl: string | null;
  initialTab?: "coop" | "versus";
}

const VERSUS_MODIFIER_LABELS: Record<MpVersusModifier, string> = {
  normal: "Normal (100 HP)",
  sudden_death: "Sudden Death (20 HP)",
  blitz_5s: "Blitz 5 Detik",
  kanji_only: "Kanji Only",
  listening: "Listening (Audio)",
};

const CATEGORY_LABELS: Record<CoopQuestionCategory, string> = {
  mixed: "Campuran",
  kana: "Kana (Hiragana & Katakana)",
  kanji: "Kanji",
  vocab: "Kosakata",
  grammar: "Tata Bahasa",
  listening: "Listening (Audio)",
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
  initialTab = "coop",
}: MultiplayerHubClientProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);
  const queueWsRef = useRef<WebSocket | null>(null);
  const queueTimerRef = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<"coop" | "versus">(initialTab);
  const [jlptLevel, setJlptLevel] = useState<JlptLevel>("N5");
  const [category, setCategory] = useState<CoopQuestionCategory>("mixed");
  const [coopDifficulty, setCoopDifficulty] = useState<MpDifficulty>("normal");
  const [isPublic, setIsPublic] = useState(true);
  const [joinCode, setJoinCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  // State Versus Ranked & Friendly Duel
  const [rankedJlpt, setRankedJlpt] = useState<JlptLevel>("N5");
  const [queuing, setQueuing] = useState(false);
  const [queueElapsedSec, setQueueElapsedSec] = useState(0);
  const [queueStatusText, setQueueStatusText] = useState<string | null>(null);
  const [friendlyJlpt, setFriendlyJlpt] = useState<JlptLevel>("N5");
  const [friendlyRounds, setFriendlyRounds] = useState<5 | 8 | 10>(10);
  const [friendlyTimer, setFriendlyTimer] = useState<5 | 10 | 12>(10);
  const [friendlyModifier, setFriendlyModifier] =
    useState<MpVersusModifier>("normal");
  const [friendlyDifficulty, setFriendlyDifficulty] =
    useState<MpDifficulty>("normal");
  const [friendlyJoinCode, setFriendlyJoinCode] = useState("");
  const [creatingFriendly, setCreatingFriendly] = useState(false);

  // State Custom Kana/Kanji Picker (Co-op & Friendly Duel)
  const [coopCustomIds, setCoopCustomIds] = useState<string[]>([]);
  const [friendlyCustomIds, setFriendlyCustomIds] = useState<string[]>([]);
  const [pickerModalTarget, setPickerModalTarget] = useState<
    "coop" | "friendly" | null
  >(null);

  const validCategories = getValidCoopCategories(jlptLevel);
  const selectedRankInfo = summary.ranksByJlpt[rankedJlpt];

  const stopRankedQueue = useCallback((sendCancel: boolean) => {
    if (queueTimerRef.current !== null) {
      window.clearInterval(queueTimerRef.current);
      queueTimerRef.current = null;
    }
    const ws = queueWsRef.current;
    queueWsRef.current = null;
    if (ws) {
      if (sendCancel && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "CANCEL_QUEUE" }));
      }
      ws.close(1000, "CLIENT_CANCEL");
    }
    setQueuing(false);
    setQueueElapsedSec(0);
    setQueueStatusText(null);
  }, []);

  useEffect(() => {
    audioEngine.stopAmbience();
    audioEngine.playBgm("hub");
    return () => {
      stopRankedQueue(false);
    };
  }, [stopRankedQueue]);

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
        body: JSON.stringify({
          jlptLevel,
          category,
          difficulty: coopDifficulty,
          isPublic,
          ...(coopCustomIds.length >= 5
            ? { customLessonIds: coopCustomIds }
            : {}),
        }),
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

  async function handleStartRankedQueue() {
    if (!wsUrl || queuing || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setErrorMsg(null);
    setQueuing(true);
    setQueueElapsedSec(0);
    setQueueStatusText("Menghubungkan ke antrean Ranked...");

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
          ticketJson?.error?.message ?? "Gagal mengambil tiket Ranked.",
        );
        setQueuing(false);
        setQueueStatusText(null);
        return;
      }

      const cleanBase = wsUrl.replace(/\/+$/, "");
      const socket = new WebSocket(
        `${cleanBase}/ws/queue?jlpt=${encodeURIComponent(rankedJlpt)}&ticket=${encodeURIComponent(ticketJson.ticket)}`,
      );
      queueWsRef.current = socket;

      const startedAt = Date.now();
      queueTimerRef.current = window.setInterval(() => {
        setQueueElapsedSec(
          Math.min(15, Math.floor((Date.now() - startedAt) / 1000)),
        );
      }, 250);

      socket.onopen = () => {
        setQueueStatusText(
          `Mencari pendekar JLPT ${rankedJlpt}... (Shadow Opponent aktif di 15d)`,
        );
      };

      socket.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        if (msg.type === "MATCH_FOUND" && typeof msg.code === "string") {
          stopRankedQueue(false);
          router.push(`/multiplayer/versus/${msg.code}`);
        } else if (msg.type === "ERROR" && typeof msg.message === "string") {
          stopRankedQueue(false);
          setErrorMsg(msg.message);
        }
      };

      socket.onclose = (evt) => {
        if (evt.code !== 1000 && queueWsRef.current === socket) {
          stopRankedQueue(false);
          setErrorMsg("Koneksi antrean Ranked terputus. Coba lagi.");
        }
      };
    } catch {
      stopRankedQueue(false);
      setErrorMsg("Tidak dapat terhubung ke server matchmaking Ranked.");
    } finally {
      isSubmittingRef.current = false;
    }
  }

  async function handleCreateFriendlyDuel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wsUrl || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setCreatingFriendly(true);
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
          ticketJson?.error?.message ?? "Gagal mengambil tiket Friendly Duel.",
        );
        return;
      }

      const httpBase = wsToHttpBase(wsUrl);
      const roomRes = await fetch(`${httpBase}/rooms/versus`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ticketJson.ticket}`,
        },
        body: JSON.stringify({
          jlptLevel: friendlyJlpt,
          totalRounds: friendlyRounds,
          timeLimitSec: friendlyModifier === "blitz_5s" ? 5 : friendlyTimer,
          modifier: friendlyModifier,
          difficulty: friendlyDifficulty,
          ...(friendlyCustomIds.length >= 5
            ? { customLessonIds: friendlyCustomIds }
            : {}),
        }),
      });
      const roomJson = (await roomRes.json().catch(() => null)) as {
        code?: string;
        error?: string;
      } | null;

      if (!roomRes.ok || !roomJson?.code) {
        setErrorMsg(roomJson?.error ?? "Gagal membuat ruang Friendly Duel.");
        return;
      }

      router.push(`/multiplayer/versus/${roomJson.code}`);
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server Arena Multiplayer.");
    } finally {
      isSubmittingRef.current = false;
      setCreatingFriendly(false);
    }
  }

  function handleJoinFriendlyByCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = friendlyJoinCode.trim().toUpperCase();
    if (!/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/.test(cleaned)) {
      setErrorMsg("Kode Duel harus 6 karakter valid (tanpa 0/O/1/I/L).");
      return;
    }
    setErrorMsg(null);
    router.push(`/multiplayer/versus/${cleaned}`);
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

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/multiplayer/leaderboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-night-900 px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
          >
            <Trophy className="h-3.5 w-3.5 text-gold-400" />
            <span>Leaderboard</span>
          </Link>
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

        {/* Switcher Tab Co-op vs Versus */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab("coop");
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-2.5 text-sm font-bold transition ${
              activeTab === "coop"
                ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-200"
                : "border-slate-800 bg-night-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Co-op Boss Raid</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("versus");
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-2xl border px-5 py-2.5 text-sm font-bold transition ${
              activeTab === "versus"
                ? "border-rose-400/70 bg-rose-500/15 text-rose-200"
                : "border-slate-800 bg-night-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Swords className="h-4 w-4" />
            <span>Versus 1v1 Arena</span>
          </button>
        </div>

        {activeTab === "versus" ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Ranked Arena 1v1 */}
            <section className="space-y-4 rounded-3xl border border-rose-500/40 bg-night-900/95 p-6">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/15">
                  <Swords className="h-5 w-5 text-rose-300" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-50">
                    Ranked Arena (1v1)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Stat seimbang (100 HP) · MMR &amp; Pangkat per JLPT
                  </p>
                </div>
              </div>

              <label
                htmlFor="vs-ranked-jlpt"
                className="block space-y-1 text-xs font-semibold text-slate-300"
              >
                <span>Pilih Divisi JLPT</span>
                <select
                  id="vs-ranked-jlpt"
                  disabled={queuing}
                  value={rankedJlpt}
                  onChange={(e) => setRankedJlpt(e.target.value as JlptLevel)}
                  className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 focus:border-gold-400 focus:outline-none disabled:opacity-60"
                >
                  {JLPT_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      JLPT {lvl} — {summary.ranksByJlpt[lvl].rank.name} (
                      {summary.ranksByJlpt[lvl].mmr} MMR)
                    </option>
                  ))}
                </select>
              </label>

              <div className="rounded-2xl border border-slate-800 bg-night-950 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-bold ${selectedRankInfo.rank.badgeClass}`}
                  >
                    {selectedRankInfo.rank.name}{" "}
                    <span className="font-jp">
                      {selectedRankInfo.rank.kanji}
                    </span>
                  </span>
                  <span className="font-mono text-sm font-black text-gold-400">
                    {selectedRankInfo.mmr} MMR
                  </span>
                </div>
                <p className="mt-2 text-slate-400">
                  Menang: {selectedRankInfo.wins} · Kalah:{" "}
                  {selectedRankInfo.losses} · Win Streak:{" "}
                  {selectedRankInfo.winStreak}
                </p>
              </div>

              {queuing ? (
                <div className="space-y-3 rounded-2xl border border-gold-400/45 bg-amber-950/30 p-4">
                  <div className="flex items-center justify-between text-xs font-bold text-gold-300">
                    <span>{queueStatusText ?? "Mencari lawan..."}</span>
                    <span className="font-mono">{queueElapsedSec}/15d</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-night-950">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 via-amber-400 to-gold-400 transition-all duration-200"
                      style={{
                        width: `${Math.min(100, (queueElapsedSec / 15) * 100)}%`,
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => stopRankedQueue(true)}
                    className="w-full rounded-xl border border-rose-500/50 bg-rose-950/50 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-900/60"
                  >
                    Batalkan Antrean
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!wsUrl}
                  onClick={() => void handleStartRankedQueue()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-rose-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-crimson-900/35 transition hover:from-crimson-500 hover:to-rose-400 disabled:opacity-50"
                >
                  <Swords className="h-4 w-4" />
                  <span>Cari Lawan Ranked ({rankedJlpt})</span>
                </button>
              )}

              <p className="text-[11px] leading-relaxed text-slate-400">
                Jika belum ada pemain lain dalam 15 detik, sistem otomatis
                menurunkan <strong>Shadow Opponent</strong> sesuai pangkatmu
                agar arena selalu hidup 24 jam.
              </p>
            </section>

            {/* Friendly Duel & Gabung Kode */}
            <div className="flex flex-col gap-4">
              <form
                onSubmit={(e) => void handleCreateFriendlyDuel(e)}
                className="space-y-3 rounded-3xl border border-slate-800 bg-night-900/95 p-6"
              >
                <h2 className="text-lg font-bold text-slate-50">
                  Friendly Duel (Custom Modifier)
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <label
                    htmlFor="vs-fr-jlpt"
                    className="block space-y-1 text-xs font-semibold text-slate-300"
                  >
                    <span>JLPT</span>
                    <select
                      id="vs-fr-jlpt"
                      value={friendlyJlpt}
                      onChange={(e) => {
                        setFriendlyJlpt(e.target.value as JlptLevel);
                        setFriendlyCustomIds([]);
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100"
                    >
                      {JLPT_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          JLPT {lvl}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label
                    htmlFor="vs-fr-rounds"
                    className="block space-y-1 text-xs font-semibold text-slate-300"
                  >
                    <span>Ronde</span>
                    <select
                      id="vs-fr-rounds"
                      value={friendlyRounds}
                      onChange={(e) =>
                        setFriendlyRounds(Number(e.target.value) as 5 | 8 | 10)
                      }
                      className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100"
                    >
                      <option value={5}>5 Ronde</option>
                      <option value={8}>8 Ronde</option>
                      <option value={10}>10 Ronde</option>
                    </select>
                  </label>
                  <label
                    htmlFor="vs-fr-timer"
                    className="block space-y-1 text-xs font-semibold text-slate-300"
                  >
                    <span>Timer</span>
                    <select
                      id="vs-fr-timer"
                      disabled={friendlyModifier === "blitz_5s"}
                      value={
                        friendlyModifier === "blitz_5s" ? 5 : friendlyTimer
                      }
                      onChange={(e) =>
                        setFriendlyTimer(Number(e.target.value) as 5 | 10 | 12)
                      }
                      className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-60"
                    >
                      <option value={5}>5 Detik</option>
                      <option value={10}>10 Detik</option>
                      <option value={12}>12 Detik</option>
                    </select>
                  </label>
                  <label
                    htmlFor="vs-fr-mod"
                    className="block space-y-1 text-xs font-semibold text-slate-300"
                  >
                    <span>Modifier</span>
                    <select
                      id="vs-fr-mod"
                      value={friendlyModifier}
                      onChange={(e) => {
                        const mod = e.target.value as MpVersusModifier;
                        setFriendlyModifier(mod);
                        if (mod === "blitz_5s") setFriendlyTimer(5);
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100"
                    >
                      {(
                        Object.keys(
                          VERSUS_MODIFIER_LABELS,
                        ) as MpVersusModifier[]
                      ).map((mod) => (
                        <option key={mod} value={mod}>
                          {VERSUS_MODIFIER_LABELS[mod]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label
                  htmlFor="vs-fr-diff"
                  className="block space-y-1 text-xs font-semibold text-slate-300"
                >
                  <span>Tingkat Kesulitan Soal &amp; Tempo</span>
                  <select
                    id="vs-fr-diff"
                    value={friendlyDifficulty}
                    onChange={(e) =>
                      setFriendlyDifficulty(e.target.value as MpDifficulty)
                    }
                    className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100"
                  >
                    <option value="normal">Normal (Standar)</option>
                    <option value="hard">
                      Sulit (Soal lebih berat · -1d timer)
                    </option>
                    <option value="extreme">
                      Ekstrem (Soal terberat · -2d timer)
                    </option>
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setPickerModalTarget("friendly")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-gold-400" />
                  <span>
                    {friendlyCustomIds.length >= 5
                      ? `Filter Huruf Khusus: ${friendlyCustomIds.length} Huruf`
                      : "Filter Huruf Khusus (Opsional)"}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={!wsUrl || creatingFriendly}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/50 bg-sky-500/15 px-4 py-2.5 text-sm font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {creatingFriendly
                      ? "Membuat Room Duel..."
                      : "Buat Friendly Duel"}
                  </span>
                </button>
              </form>

              <form
                onSubmit={handleJoinFriendlyByCode}
                className="space-y-3 rounded-3xl border border-slate-800 bg-night-900/95 p-6"
              >
                <label
                  htmlFor="vs-join-code"
                  className="block space-y-1 text-xs font-semibold text-slate-300"
                >
                  <span>Gabung Duel Lewat Kode (6 Karakter)</span>
                  <input
                    id="vs-join-code"
                    type="text"
                    maxLength={6}
                    value={friendlyJoinCode}
                    onChange={(e) =>
                      setFriendlyJoinCode(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                      )
                    }
                    placeholder="Contoh: V7K9PM"
                    className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 font-mono text-base tracking-widest text-slate-100 uppercase focus:border-gold-400 focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={!wsUrl || friendlyJoinCode.length !== 6}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gold-400/50 bg-gold-500/15 px-4 py-2.5 text-sm font-bold text-gold-300 transition hover:bg-gold-500/25 disabled:opacity-45"
                >
                  <span>Masuk Arena Duel</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Buat Party Co-op */}
              <form
                onSubmit={(e) => void handleCreateParty(e)}
                className="space-y-4 rounded-3xl border border-slate-800 bg-night-900/95 p-6"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15">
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
                      onChange={(e) => {
                        setJlptLevel(e.target.value as JlptLevel);
                        setCoopCustomIds([]);
                      }}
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
                      disabled={coopCustomIds.length >= 5}
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as CoopQuestionCategory)
                      }
                      className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 focus:border-gold-400 focus:outline-none disabled:opacity-50"
                    >
                      {validCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label
                  htmlFor="mp-create-difficulty"
                  className="block space-y-1 text-xs font-semibold text-slate-300"
                >
                  <span>Tingkat Kesulitan &amp; Wave Boss</span>
                  <select
                    id="mp-create-difficulty"
                    value={coopDifficulty}
                    onChange={(e) =>
                      setCoopDifficulty(e.target.value as MpDifficulty)
                    }
                    className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 focus:border-gold-400 focus:outline-none"
                  >
                    <option value="normal">
                      Normal — 1 Wave Boss (1× Hadiah)
                    </option>
                    <option value="hard">
                      Sulit — Wave Mini-Boss → Mega Boss (+40% Hadiah)
                    </option>
                    <option value="extreme">
                      Ekstrem — Mini-Boss → Mega Boss Enrage (+80% Hadiah)
                    </option>
                  </select>
                  <p className="text-[11px] font-normal text-slate-400">
                    {MP_DIFFICULTY_META[coopDifficulty].coopDesc}
                  </p>
                </label>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setPickerModalTarget("coop")}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-gold-400" />
                    <span>
                      {coopCustomIds.length >= 5
                        ? `Filter Huruf Khusus: ${coopCustomIds.length} Huruf`
                        : "Filter Huruf Khusus (Opsional)"}
                    </span>
                  </button>
                  {isPracticeSubsetCount(coopCustomIds.length) ? (
                    <p className="text-[11px] font-semibold text-amber-300">
                      Mode Latihan ({coopCustomIds.length} huruf): 50% EXP &amp;
                      Koin, 0 Honor Token (Daily First Clear aman).
                    </p>
                  ) : null}
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-600 bg-night-950 accent-crimson-500"
                  />
                  <span>
                    Tampilkan di daftar Public Party agar pemain lain bisa
                    gabung
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={!wsUrl || creating}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-rose-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-crimson-900/35 transition hover:from-crimson-500 hover:to-rose-400 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {creating ? "Membuat Party..." : "Buat Party Co-op"}
                  </span>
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
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, ""),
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
                    <span>Ingin duel 1v1 atau naik pangkat Ranked?</span>
                  </div>
                  <p className="mt-1 text-slate-400">
                    Buka tab <strong>Versus 1v1 Arena</strong> di atas untuk
                    bertarung Ranked (MMR + Shadow Opponent 24 jam) atau
                    Friendly Duel bersama teman!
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
                  Belum ada Public Party yang menunggu. Buat party baru atau
                  gabung memakai kode dari temanmu!
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {publicRooms.map((room) => (
                    <div
                      key={room.code}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-night-950 p-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-sm font-bold text-gold-400">
                            {room.code}
                          </span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                            {room.jlptLevel}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              MP_DIFFICULTY_META[room.difficulty ?? "normal"]
                                .badgeClass
                            }`}
                          >
                            {
                              MP_DIFFICULTY_META[room.difficulty ?? "normal"]
                                .label
                            }
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-300">
                          Host: {room.hostName} ·{" "}
                          {(room.customLessonCount ?? 0) >= 5
                            ? `${room.customLessonCount} Huruf Khusus`
                            : CATEGORY_LABELS[room.category]}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                          <span>
                            {room.playerCount}/{room.maxPlayers} pendekar
                          </span>
                          {room.isPracticeSubset ? (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                              Mode Latihan
                            </span>
                          ) : null}
                        </div>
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
          </>
        )}
      </main>

      <MultiplayerLessonPickerModal
        open={pickerModalTarget !== null}
        onClose={() => setPickerModalTarget(null)}
        jlptLevel={pickerModalTarget === "friendly" ? friendlyJlpt : jlptLevel}
        mode={pickerModalTarget === "friendly" ? "friendly" : "coop"}
        selectedIds={
          pickerModalTarget === "friendly" ? friendlyCustomIds : coopCustomIds
        }
        onApply={(ids) => {
          if (pickerModalTarget === "friendly") {
            setFriendlyCustomIds(ids);
          } else {
            setCoopCustomIds(ids);
          }
        }}
      />
    </div>
  );
}
