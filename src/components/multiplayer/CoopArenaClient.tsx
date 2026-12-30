"use client";

import {
  ArrowLeft,
  Check,
  Copy,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  Wifi,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AudioToggle } from "@/components/ui/AudioToggle";
import { Modal } from "@/components/ui/Modal";
import { type CharacterGender, JLPT_LEVELS, type JlptLevel } from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import {
  extractFirstBubbleFromChatText,
  getMultiplayerEmoteIconUrl,
} from "@/lib/chat-emotes";
import { formatChatCountdown } from "@/lib/chat-types";
import { getBasicKanaAudioPaths, getLessonAudioPath } from "@/lib/dojo-audio";
import {
  type CoopQuestionCategory,
  getValidCoopCategories,
} from "@/lib/mp-categories";
import { getMultiplayerEmoteMeta } from "@/lib/mp-cosmetics";
import type { WeeklyRaidBoss } from "@/lib/mp-raid-rotation";
import {
  CHAT_BLOCKS_CHANGED_EVENT,
  isVoiceServerMessage,
  VoiceClient,
  type VoiceClientSnapshot,
  type VoiceParticipantView,
} from "@/lib/voice-client";
import {
  type MpDifficulty,
  type MpEmoteEvent,
  type MpMatchSummary,
  useMultiplayerStore,
} from "@/stores/useMultiplayerStore";
import { CoopHUD } from "./CoopHUD";
import { EmoteBar } from "./EmoteBar";
import { MatchSummaryModal } from "./MatchSummaryModal";
import { MultiplayerLessonPickerModal } from "./MultiplayerLessonPickerModal";
import { VoiceBar } from "./VoiceBar";

const MultiplayerPixiStage = dynamic(
  () =>
    import("@/game/multiplayer/MultiplayerPixiStage").then(
      (mod) => mod.MultiplayerPixiStage,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[195px] w-full flex-col items-center justify-center rounded-2xl border border-slate-800 bg-night-950 sm:h-[235px]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gold-400 border-t-transparent" />
        <p className="mt-2 text-xs text-slate-400">
          Memuat panggung Co-op Boss Raid PixiJS v8...
        </p>
      </div>
    ),
  },
);

interface CoopArenaClientProps {
  code: string;
  character: {
    id: string;
    name: string;
    gender: CharacterGender;
    level: number;
  };
  unlockedEmotePacks: string[];
  weeklyBoss: WeeklyRaidBoss;
  wsUrl: string | null;
}

const CATEGORY_LABELS: Record<CoopQuestionCategory, string> = {
  mixed: "Campuran",
  kana: "Kana (Hiragana & Katakana)",
  kanji: "Kanji",
  vocab: "Kosakata",
  grammar: "Tata Bahasa",
  listening: "Listening (Audio)",
};

const DIFFICULTY_META: Record<
  MpDifficulty,
  { label: string; badgeClass: string; summary: string }
> = {
  normal: {
    label: "Normal",
    badgeClass: "border-emerald-500/45 bg-emerald-500/15 text-emerald-300",
    summary: "1 Wave Raid Boss · 12 ronde · 1× hadiah",
  },
  hard: {
    label: "Sulit",
    badgeClass: "border-amber-500/45 bg-amber-500/15 text-amber-300",
    summary: "Wave 1 Mini-Boss → Wave 2 Mega Boss · 16 ronde · +40% hadiah",
  },
  extreme: {
    label: "Ekstrem",
    badgeClass: "border-rose-500/50 bg-rose-500/15 text-rose-300",
    summary:
      "Wave 1 Mini-Boss → Wave 2 Mega Boss Enrage 60% · 20 ronde · +80% hadiah",
  },
};

export function CoopArenaClient({
  code,
  character,
  unlockedEmotePacks,
  weeklyBoss,
  wsUrl,
}: CoopArenaClientProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const voiceClientRef = useRef<VoiceClient | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const intentionalLeaveRef = useRef(false);

  const [copied, setCopied] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [lastSummary, setLastSummary] = useState<MpMatchSummary | null>(null);
  const [startingMatch, setStartingMatch] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [voiceClient, setVoiceClient] = useState<VoiceClient | null>(null);
  const [voiceSnapshot, setVoiceSnapshot] =
    useState<VoiceClientSnapshot | null>(null);

  const connectionStatus = useMultiplayerStore((s) => s.connectionStatus);
  const pingMs = useMultiplayerStore((s) => s.pingMs);
  const roomPhase = useMultiplayerStore((s) => s.roomPhase);
  const jlptLevel = useMultiplayerStore((s) => s.jlptLevel);
  const category = useMultiplayerStore((s) => s.category);
  const difficulty = useMultiplayerStore((s) => s.difficulty);
  const customLessonIds = useMultiplayerStore((s) => s.customLessonIds);
  const customLessonCount = useMultiplayerStore((s) => s.customLessonCount);
  const isPracticeSubset = useMultiplayerStore((s) => s.isPracticeSubset);
  const isPublic = useMultiplayerStore((s) => s.isPublic);
  const hostCharacterId = useMultiplayerStore((s) => s.hostCharacterId);
  const players = useMultiplayerStore((s) => s.players);
  const boss = useMultiplayerStore((s) => s.boss);
  const countdownSec = useMultiplayerStore((s) => s.countdownSec);
  const activeRound = useMultiplayerStore((s) => s.activeRound);
  const selectedIndex = useMultiplayerStore((s) => s.selectedIndex);
  const roundReveal = useMultiplayerStore((s) => s.roundReveal);
  const activeEmotes = useMultiplayerStore((s) => s.activeEmotes);
  const matchSummary = useMultiplayerStore((s) => s.matchSummary);
  const errorMessage = useMultiplayerStore((s) => s.errorMessage);
  const activeVoteKick = useMultiplayerStore((s) => s.activeVoteKick);
  const kickedNotice = useMultiplayerStore((s) => s.kickedNotice);

  const isHost = hostCharacterId === character.id;
  const me = players.find((p) => p.characterId === character.id) ?? null;
  const validCategories = getValidCoopCategories(jlptLevel);

  useEffect(() => {
    if (roomPhase !== "LOBBY" || errorMessage) {
      setStartingMatch(false);
    }
    if (roomPhase === "COUNTDOWN" || roomPhase === "ROUND_ACTIVE") {
      setLastSummary(null);
      setSummaryOpen(false);
    }
  }, [roomPhase, errorMessage]);

  useEffect(() => {
    if (!activeVoteKick || activeVoteKick.expiresAt <= Date.now()) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);
    return () => window.clearInterval(id);
  }, [activeVoteKick]);

  // Preload ringan audio saat lobby/countdown kategori Listening agar ronde pertama instan
  useEffect(() => {
    if (
      (roomPhase !== "LOBBY" && roomPhase !== "COUNTDOWN") ||
      category !== "listening"
    ) {
      return;
    }
    if (customLessonIds.length >= 5 && customLessonIds.length <= 50) {
      audioEngine.preloadJapaneseAudioBatch(
        customLessonIds.map((id) => getLessonAudioPath(id)),
      );
      return;
    }
    if (jlptLevel === "N5") {
      audioEngine.preloadJapaneseAudioBatch(getBasicKanaAudioPaths());
    }
  }, [roomPhase, category, jlptLevel, customLessonIds]);

  const sendWs = useCallback((payload: unknown) => {
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(payload));
    }
  }, []);

  useEffect(() => {
    const client = new VoiceClient({
      localCharacterId: character.id,
      send: (msg) => sendWs(msg),
    });
    voiceClientRef.current = client;
    setVoiceClient(client);
    setVoiceSnapshot(client.getSnapshot());
    const unsub = client.subscribe(setVoiceSnapshot);
    const handleBlocksChanged = () => {
      client.notifyBlockChanged();
    };
    window.addEventListener(CHAT_BLOCKS_CHANGED_EVENT, handleBlocksChanged);

    return () => {
      window.removeEventListener(
        CHAT_BLOCKS_CHANGED_EVENT,
        handleBlocksChanged,
      );
      unsub();
      client.destroy();
      if (voiceClientRef.current === client) {
        voiceClientRef.current = null;
      }
      setVoiceClient(null);
      setVoiceSnapshot(null);
    };
  }, [character.id, sendWs]);

  const connectWithFreshTicket = useCallback(async () => {
    if (!wsUrl || intentionalLeaveRef.current || isSubmittingRef.current)
      return;
    isSubmittingRef.current = true;
    const store = useMultiplayerStore.getState();
    store.setConnectionStatus(store.roomCode ? "reconnecting" : "connecting");
    store.setErrorMessage(null);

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
        useMultiplayerStore
          .getState()
          .setErrorMessage(
            ticketJson?.error?.message ?? "Gagal memperoleh tiket koneksi.",
          );
        useMultiplayerStore.getState().setConnectionStatus("error");
        return;
      }

      const cleanBase = wsUrl.replace(/\/+$/, "");
      const socket = new WebSocket(
        `${cleanBase}/ws/coop/${code}?ticket=${encodeURIComponent(ticketJson.ticket)}`,
      );
      wsRef.current = socket;

      socket.onopen = () => {
        useMultiplayerStore.getState().setConnectionStatus("connected");
        useMultiplayerStore.getState().setErrorMessage(null);
      };

      socket.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        if (isVoiceServerMessage(msg)) {
          voiceClientRef.current?.handleServerMessage(msg);
          return;
        }
        const st = useMultiplayerStore.getState();

        switch (msg.type) {
          case "PONG":
            if (typeof msg.ts === "number") {
              st.setPingMs(Math.max(1, Date.now() - msg.ts));
            }
            return;
          case "ROOM_STATE":
            st.applyRoomState(msg as Parameters<typeof st.applyRoomState>[0]);
            voiceClientRef.current?.syncRoomState({
              voiceEnabled: Boolean(msg.voiceEnabled),
              voiceCapReached: Boolean(msg.voiceCapReached),
              participants: Array.isArray(msg.voiceParticipants)
                ? (msg.voiceParticipants as VoiceParticipantView[])
                : [],
            });
            if (msg.phase === "MATCH_ENDED" && msg.matchSummary) {
              setLastSummary(msg.matchSummary as MpMatchSummary);
              setSummaryOpen(true);
            }
            return;
          case "COUNTDOWN":
            setLastSummary(null);
            setSummaryOpen(false);
            if (typeof msg.sec === "number") st.setCountdown(msg.sec);
            return;
          case "ROUND_START":
            setLastSummary(null);
            setSummaryOpen(false);
            if (msg.round) {
              st.applyRoundStart(
                msg.round as Parameters<typeof st.applyRoundStart>[0],
              );
            }
            return;
          case "PLAYER_ANSWERED":
            if (typeof msg.characterId === "string") {
              st.markPlayerAnswered(msg.characterId);
            }
            return;
          case "ROUND_REVEAL": {
            const reveal = msg.reveal as Parameters<
              typeof st.applyRoundReveal
            >[0];
            st.applyRoundReveal(
              reveal,
              msg.players as Parameters<typeof st.applyRoundReveal>[1],
              msg.boss as Parameters<typeof st.applyRoundReveal>[2],
            );
            audioEngine.playSfx(reveal.allOutSlash ? "crit" : "attack");
            return;
          }
          case "WAVE_TRANSITION":
            st.applyWaveTransition(
              msg as Parameters<typeof st.applyWaveTransition>[0],
            );
            audioEngine.playSfx("boss_intro");
            audioEngine.playSfx("heal");
            return;
          case "ITEM_USED":
            st.applyItemUsed(msg as Parameters<typeof st.applyItemUsed>[0]);
            audioEngine.playSfx(msg.item === "onigiri" ? "heal" : "buff");
            return;
          case "EMOTE": {
            const emoteId = String(msg.emoteId ?? "");
            const characterId = String(msg.characterId ?? "");
            const meta = getMultiplayerEmoteMeta(emoteId);
            const iconUrl = getMultiplayerEmoteIconUrl(emoteId);
            const localNow = Date.now();
            st.pushEmote({
              id: `em-${localNow}-${characterId}`,
              characterId,
              name: String(msg.name ?? ""),
              emoteId,
              label: meta?.text ?? emoteId,
              iconUrl,
              sentAt: localNow,
              source: "emote",
            });
            return;
          }
          case "BOSS_HP_ADJUSTED":
            st.applyBossAdjusted(
              msg.boss as Parameters<typeof st.applyBossAdjusted>[0],
              String(msg.reason ?? ""),
            );
            return;
          case "MATCH_SUMMARY": {
            const summary = msg.summary as Parameters<
              typeof st.applyMatchSummary
            >[0];
            st.applyMatchSummary(summary);
            setLastSummary(summary);
            setSummaryOpen(true);
            audioEngine.playSfx(summary.won ? "victory" : "defeat");
            return;
          }
          case "ROOM_CHAT_MESSAGE":
            if (msg.message) {
              const chatMsg = msg.message as Parameters<
                typeof st.appendRoomChatMessage
              >[0];
              st.appendRoomChatMessage(chatMsg);
              st.setRoomChatError(null);
              if (
                chatMsg.kind === "text" &&
                chatMsg.sender &&
                !chatMsg.id.startsWith("rc-em-")
              ) {
                const bubble = extractFirstBubbleFromChatText(chatMsg.text);
                if (bubble) {
                  st.pushEmote({
                    id: chatMsg.id,
                    characterId: chatMsg.sender.characterId,
                    name: chatMsg.sender.name,
                    emoteId: "chat-emoji",
                    label: bubble.caption,
                    iconUrl: bubble.iconUrl,
                    unicode: bubble.unicode,
                    sentAt: Date.now(),
                    source: "chat",
                  });
                }
              }
            }
            return;
          case "VOTE_KICK_UPDATE":
            st.setActiveVoteKick(
              (msg.voteKick ?? null) as Parameters<
                typeof st.setActiveVoteKick
              >[0],
            );
            return;
          case "GLOBAL_SHARE_OK":
            if (typeof msg.sharedAt === "number") {
              st.setLastGlobalShareAt(msg.sharedAt);
              st.setRoomChatError(null);
            }
            return;
          case "CHAT_ERROR":
            if (typeof msg.message === "string") {
              st.setRoomChatError(msg.message);
            }
            return;
          case "KICKED":
            intentionalLeaveRef.current = true;
            voiceClientRef.current?.leave();
            st.setKickedNotice({
              reason:
                typeof msg.reason === "string"
                  ? msg.reason
                  : "Kamu dikeluarkan dari room ini.",
              by: msg.by === "vote" ? "vote" : "host",
            });
            return;
          case "ERROR":
            if (typeof msg.message === "string") {
              st.setErrorMessage(msg.message);
            }
            return;
        }
      };

      socket.onclose = (evt) => {
        if (
          intentionalLeaveRef.current ||
          evt.code === 4001 ||
          evt.code === 4003
        ) {
          voiceClientRef.current?.leave();
          useMultiplayerStore.getState().setConnectionStatus("disconnected");
          if (evt.code === 4001) {
            useMultiplayerStore
              .getState()
              .setErrorMessage("Sesi digantikan oleh tab atau perangkat lain.");
          } else if (
            evt.code === 4003 &&
            !useMultiplayerStore.getState().kickedNotice
          ) {
            useMultiplayerStore.getState().setKickedNotice({
              reason: "Kamu dikeluarkan dari party ini.",
              by: "host",
            });
          }
          return;
        }
        useMultiplayerStore.getState().setConnectionStatus("reconnecting");
        reconnectTimerRef.current = window.setTimeout(() => {
          void connectWithFreshTicket();
        }, 2500);
      };
    } catch {
      useMultiplayerStore.getState().setConnectionStatus("error");
      useMultiplayerStore
        .getState()
        .setErrorMessage("Koneksi WebSocket ke server multiplayer gagal.");
    } finally {
      isSubmittingRef.current = false;
    }
  }, [code, wsUrl]);

  useEffect(() => {
    intentionalLeaveRef.current = false;
    useMultiplayerStore.getState().reset();
    audioEngine.stopAmbience();
    audioEngine.playBgm("boss");
    void connectWithFreshTicket();

    const pingId = window.setInterval(() => {
      if (document.hidden) return;
      sendWs({ type: "PING", ts: Date.now() });
    }, 10_000);
    const pruneId = window.setInterval(() => {
      if (document.hidden) return;
      const st = useMultiplayerStore.getState();
      if (st.activeEmotes.length > 0) {
        st.pruneOldEmotes(Date.now());
      }
    }, 1_000);
    const onVis = () => {
      if (!document.hidden) {
        sendWs({ type: "PING", ts: Date.now() });
        const st = useMultiplayerStore.getState();
        if (st.activeEmotes.length > 0) {
          st.pruneOldEmotes(Date.now());
        }
      }
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      intentionalLeaveRef.current = true;
      document.removeEventListener("visibilitychange", onVis);
      window.clearInterval(pingId);
      window.clearInterval(pruneId);
      useMultiplayerStore.getState().setRoomChatBridge(null);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close(1000, "UNMOUNT");
      wsRef.current = null;
    };
  }, [connectWithFreshTicket, sendWs]);

  useEffect(() => {
    const st = useMultiplayerStore.getState();
    st.setRoomChatBridge({
      mode: "coop",
      myCharacterId: character.id,
      maxPlayers: 4,
      onSendChat: (text) => sendWs({ type: "SEND_CHAT", text }),
      onShareToGlobal: () => sendWs({ type: "SHARE_TO_GLOBAL" }),
      onMuteRoomPlayer: (targetCharacterId, muted) =>
        sendWs({ type: "MUTE_ROOM_PLAYER", targetCharacterId, muted }),
      onKickPlayer: (targetCharacterId) =>
        sendWs({ type: "KICK_PLAYER", targetCharacterId }),
      onVoteKick: (targetCharacterId) =>
        sendWs({ type: "VOTE_KICK", targetCharacterId }),
    });
    return () => {
      useMultiplayerStore.getState().setRoomChatBridge(null);
    };
  }, [character.id, sendWs]);

  async function handleCopyInvite() {
    const inviteUrl = `${window.location.origin}/multiplayer/coop/${code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan bila clipboard tidak tersedia
    }
  }

  function handleConfirmLeave() {
    intentionalLeaveRef.current = true;
    voiceClientRef.current?.leave();
    sendWs({ type: "LEAVE_ROOM" });
    setLeaveOpen(false);
    wsRef.current?.close(1000, "LEFT_ROOM");
    wsRef.current = null;
    router.push("/multiplayer");
  }

  function handleReturnToLobby() {
    setSummaryOpen(false);
    setLastSummary(null);
    if (useMultiplayerStore.getState().roomPhase === "MATCH_ENDED") {
      sendWs({ type: "RETURN_TO_LOBBY" });
    }
  }

  const activePlayers = players.filter((p) => !p.dropped);
  const canStart =
    isHost &&
    activePlayers.length >= 2 &&
    activePlayers.every((p) => p.ready && p.connected);
  const latestEmoteByChar = new Map<string, MpEmoteEvent>();
  for (const em of activeEmotes) {
    latestEmoteByChar.set(em.characterId, em);
  }
  const voteExpiresLeftMs = activeVoteKick
    ? Math.max(0, activeVoteKick.expiresAt - nowMs)
    : 0;
  const iAlreadyVoted = activeVoteKick
    ? activeVoteKick.voterIds.includes(character.id)
    : false;
  const displaySummary = lastSummary ?? matchSummary;

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-3 py-4 sm:px-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setLeaveOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-night-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-rose-500/50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Keluar</span>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-black tracking-wider text-gold-400">
                {code}
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                {jlptLevel}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${DIFFICULTY_META[difficulty].badgeClass}`}
              >
                {DIFFICULTY_META[difficulty].label}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  connectionStatus === "connected"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                <Wifi className="h-3 w-3" />
                {connectionStatus === "connected"
                  ? pingMs !== null
                    ? `${pingMs}ms`
                    : "Terhubung"
                  : connectionStatus}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Co-op Boss Raid · {boss?.name ?? weeklyBoss.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-night-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Link Disalin!" : "Salin Link Undang"}</span>
          </button>
          <AudioToggle />
        </div>
      </header>

      {errorMessage ? (
        <div className="mb-3 rounded-xl border border-rose-500/50 bg-rose-950/45 px-4 py-2.5 text-xs font-semibold text-rose-200">
          {errorMessage}
        </div>
      ) : null}

      {activeVoteKick && voteExpiresLeftMs > 0 ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/55 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-100">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            <span>
              Vote-Kick <strong>{activeVoteKick.targetName}</strong>:{" "}
              {activeVoteKick.voterIds.length}/{activeVoteKick.requiredVotes}{" "}
              setuju ({formatChatCountdown(voteExpiresLeftMs)})
            </span>
          </div>
          {activeVoteKick.targetCharacterId !== character.id &&
          !iAlreadyVoted ? (
            <button
              type="button"
              onClick={() =>
                sendWs({
                  type: "VOTE_KICK",
                  targetCharacterId: activeVoteKick.targetCharacterId,
                })
              }
              className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white transition hover:bg-rose-500"
            >
              Setuju Kick
            </button>
          ) : iAlreadyVoted ? (
            <span className="text-[11px] font-semibold text-rose-300">
              Kamu sudah setuju
            </span>
          ) : null}
        </div>
      ) : null}

      {roomPhase === "LOBBY" ? (
        <main className="grid grid-cols-1 gap-5 md:grid-cols-12">
          {/* Daftar Anggota Party */}
          <section className="rounded-3xl border border-slate-800 bg-night-900/95 p-6 md:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-emerald-400" />
                <h2 className="text-lg font-bold text-slate-50">
                  Anggota Party ({activePlayers.length}/4)
                </h2>
              </div>
              <span className="text-xs text-slate-400">Min. 2 pemain asli</span>
            </div>

            <div className="mt-4 space-y-2.5">
              {players.map((p) => {
                const isSpeaking =
                  !p.dropped &&
                  Boolean(
                    voiceSnapshot?.speakingCharacterIds.includes(p.characterId),
                  );
                const isInVoice = Boolean(
                  voiceSnapshot?.participants.some(
                    (vp) => vp.characterId === p.characterId && vp.joined,
                  ),
                );
                const latestEmote = latestEmoteByChar.get(p.characterId);
                const emoteIcon = latestEmote
                  ? (latestEmote.iconUrl ??
                    getMultiplayerEmoteIconUrl(latestEmote.emoteId))
                  : null;
                const emoteLabel = latestEmote
                  ? (latestEmote.label ??
                    getMultiplayerEmoteMeta(latestEmote.emoteId)?.text ??
                    (latestEmote.source === "chat"
                      ? null
                      : latestEmote.emoteId))
                  : null;
                return (
                  <div
                    key={p.characterId}
                    className={`relative flex items-center justify-between gap-3 rounded-2xl border bg-night-950 px-4 py-3 transition ${
                      isSpeaking ? "ring-2 ring-emerald-400/75" : ""
                    } ${
                      p.cosmetics.frameMeta?.borderClass ?? "border-slate-800"
                    }`}
                  >
                    <div>
                      {latestEmote ? (
                        <div className="mb-1 inline-flex items-center gap-1 rounded-full border border-gold-400/60 bg-amber-950/90 px-2.5 py-0.5 text-[11px] font-bold text-gold-200">
                          {emoteIcon ? (
                            <img
                              src={emoteIcon}
                              alt={emoteLabel ?? "Emote"}
                              width={18}
                              height={18}
                              className="h-[18px] w-[18px] object-contain"
                            />
                          ) : latestEmote.unicode ? (
                            <span className="text-sm leading-none">
                              {latestEmote.unicode}
                            </span>
                          ) : null}
                          {emoteLabel ? <span>{emoteLabel}</span> : null}
                        </div>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-2">
                        {isSpeaking ? (
                          <span
                            role="img"
                            aria-label="Sedang berbicara"
                            title="Sedang berbicara"
                            className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400"
                          />
                        ) : null}
                        <span className="font-bold text-slate-100">
                          {p.name}
                        </span>
                        {isInVoice ? (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Voice
                          </span>
                        ) : null}
                        {p.cosmetics.titleLabel ? (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              p.cosmetics.titleBadgeClass ??
                              "border-slate-600/70 bg-slate-800/80 text-slate-100"
                            }`}
                          >
                            {p.cosmetics.titleLabel}
                          </span>
                        ) : null}
                        {p.characterId === hostCharacterId ? (
                          <span className="rounded bg-gold-500/20 px-1.5 py-0.5 text-[10px] font-bold text-gold-400">
                            HOST
                          </span>
                        ) : null}
                        {!p.connected && !p.dropped ? (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                            Menyambung...
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-400">
                        Lv. {p.level} · HP {p.maxHp} · ATK {p.atk}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-bold ${
                        p.ready
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                          : "border-slate-700 bg-slate-900 text-slate-400"
                      }`}
                    >
                      {p.ready ? "Siap" : "Menunggu"}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              {me ? (
                <button
                  type="button"
                  onClick={() =>
                    sendWs({ type: "SET_READY", ready: !me.ready })
                  }
                  className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold transition ${
                    me.ready
                      ? "border border-slate-700 bg-night-950 text-slate-200 hover:border-amber-400/60"
                      : "bg-emerald-600 text-white hover:bg-emerald-500"
                  }`}
                >
                  {me.ready ? "Batalkan Siap" : "Saya Siap!"}
                </button>
              ) : null}

              {isHost ? (
                <button
                  type="button"
                  disabled={!canStart || startingMatch}
                  onClick={() => {
                    setStartingMatch(true);
                    sendWs({ type: "START_MATCH" });
                  }}
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
                    canStart && !startingMatch
                      ? "cursor-pointer bg-gradient-to-r from-crimson-600 to-rose-500 text-white shadow-lg shadow-rose-600/40 ring-2 ring-gold-400/75 hover:from-crimson-500 hover:to-rose-400"
                      : "cursor-not-allowed border border-slate-700 bg-slate-800/80 text-slate-400"
                  }`}
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>
                    {startingMatch ? "Memuat Soal..." : "Mulai Raid Boss"}
                  </span>
                </button>
              ) : null}
            </div>
            {isHost && !canStart ? (
              <p className="mt-2.5 text-center text-xs text-slate-400">
                {activePlayers.length < 2
                  ? "Menunggu minimal 2 pemain asli bergabung."
                  : activePlayers.some((p) => !p.connected)
                    ? "Menunggu seluruh pemain terhubung stabil..."
                    : "Menunggu seluruh pemain menekan Siap."}
              </p>
            ) : null}
          </section>

          {/* Pengaturan Room */}
          <section className="space-y-4 rounded-3xl border border-slate-800 bg-night-900/95 p-6 md:col-span-5">
            <h2 className="text-lg font-bold text-slate-50">Pengaturan Raid</h2>

            <label
              htmlFor="coop-cfg-jlpt"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Tingkatan JLPT</span>
              <select
                id="coop-cfg-jlpt"
                disabled={!isHost}
                value={jlptLevel}
                onChange={(e) => {
                  const nextLevel = e.target.value as JlptLevel;
                  const nextCats = getValidCoopCategories(nextLevel);
                  const nextCat = nextCats.includes(category)
                    ? category
                    : "mixed";
                  sendWs({
                    type: "UPDATE_CONFIG",
                    jlptLevel: nextLevel,
                    category: nextCat,
                    difficulty,
                    isPublic,
                  });
                }}
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-60"
              >
                {JLPT_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    JLPT {lvl}
                  </option>
                ))}
              </select>
            </label>

            <label
              htmlFor="coop-cfg-category"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Kategori Soal</span>
              <select
                id="coop-cfg-category"
                disabled={!isHost || customLessonCount >= 5}
                value={category}
                onChange={(e) =>
                  sendWs({
                    type: "UPDATE_CONFIG",
                    jlptLevel,
                    category: e.target.value as CoopQuestionCategory,
                    difficulty,
                    isPublic,
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-60"
              >
                {validCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </label>

            <label
              htmlFor="coop-cfg-difficulty"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Tingkat Kesulitan &amp; Wave</span>
              <select
                id="coop-cfg-difficulty"
                disabled={!isHost}
                value={difficulty}
                onChange={(e) =>
                  sendWs({
                    type: "UPDATE_CONFIG",
                    jlptLevel,
                    category,
                    difficulty: e.target.value as MpDifficulty,
                    isPublic,
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-60"
              >
                <option value="normal">Normal (1 Wave · 1× Hadiah)</option>
                <option value="hard">
                  Sulit (Mini-Boss → Mega Boss · +40%)
                </option>
                <option value="extreme">
                  Ekstrem (Mini-Boss → Mega Boss Enrage · +80%)
                </option>
              </select>
              <p className="text-[11px] font-normal text-slate-400">
                {DIFFICULTY_META[difficulty].summary}
              </p>
            </label>

            <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-night-950/80 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-200">Pool Soal</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isPracticeSubset
                      ? "bg-amber-500/20 text-amber-300"
                      : customLessonCount >= 5
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {customLessonCount >= 5
                    ? `${customLessonCount} Huruf Khusus${isPracticeSubset ? " · Latihan" : ""}`
                    : "Pool Standar (100%)"}
                </span>
              </div>
              {isPracticeSubset ? (
                <p className="text-[11px] text-amber-300">
                  Mode Latihan (5–14 huruf): 50% EXP &amp; Koin, 0 Honor Token,
                  Daily First Clear tetap aman.
                </p>
              ) : null}
              {isHost ? (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-night-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-gold-400" />
                  <span>Atur Filter Huruf Khusus</span>
                </button>
              ) : null}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                disabled={!isHost}
                checked={isPublic}
                onChange={(e) =>
                  sendWs({
                    type: "UPDATE_CONFIG",
                    jlptLevel,
                    category,
                    difficulty,
                    isPublic: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-crimson-500"
              />
              <span>Party Publik (muncul di daftar Lobby)</span>
            </label>

            <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-3.5 text-xs text-slate-400">
              <p className="font-bold text-slate-200">Tips Co-op Boss Raid</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>Semua pemain benar di 1 ronde → All-Out Slash (+35%).</li>
                <li>
                  HP Boss &lt; 50% memicu Enrage Shield (pecah dgn 2 Crit).
                </li>
                <li>HP 0 tetap bisa menjawab untuk buff +15% &amp; bangkit!</li>
              </ul>
            </div>

            <Link
              href="/multiplayer"
              className="block rounded-xl border border-slate-800 py-2 text-center text-xs font-semibold text-slate-400 hover:text-slate-200"
            >
              Kembali ke Daftar Party
            </Link>
          </section>

          <div className="space-y-2 md:col-span-12">
            <VoiceBar
              voiceClient={voiceClient}
              snapshot={voiceSnapshot}
              myCharacterId={character.id}
              isHost={isHost}
              maxPlayers={4}
              members={players}
              onHostMutePlayer={(targetCharacterId, muted) =>
                sendWs({ type: "MUTE_ROOM_PLAYER", targetCharacterId, muted })
              }
            />
            <EmoteBar
              unlockedEmotePacks={unlockedEmotePacks}
              onSendEmote={(emoteId) => sendWs({ type: "SEND_EMOTE", emoteId })}
            />
          </div>
        </main>
      ) : (
        <main className="space-y-3">
          <MultiplayerPixiStage
            jlptLevel={jlptLevel}
            bossSpritePath={boss?.spritePath ?? weeklyBoss.spritePath}
            initialPlayers={players}
          />
          <CoopHUD
            myCharacterId={character.id}
            players={players}
            activeRound={activeRound}
            roundReveal={roundReveal}
            selectedIndex={selectedIndex}
            pingMs={pingMs}
            countdownSec={countdownSec}
            activeEmotes={activeEmotes}
            speakingCharacterIds={voiceSnapshot?.speakingCharacterIds ?? []}
            onSubmitAnswer={(roundId, idx) => {
              useMultiplayerStore.getState().setSelectedIndex(idx);
              sendWs({ type: "SUBMIT_ANSWER", roundId, selectedIndex: idx });
            }}
            onUseItem={(item) => sendWs({ type: "USE_ITEM", item })}
          />
          <VoiceBar
            voiceClient={voiceClient}
            snapshot={voiceSnapshot}
            myCharacterId={character.id}
            isHost={isHost}
            maxPlayers={4}
            members={players}
            onHostMutePlayer={(targetCharacterId, muted) =>
              sendWs({ type: "MUTE_ROOM_PLAYER", targetCharacterId, muted })
            }
          />
          <EmoteBar
            unlockedEmotePacks={unlockedEmotePacks}
            onSendEmote={(emoteId) => sendWs({ type: "SEND_EMOTE", emoteId })}
          />
          {roomPhase === "MATCH_ENDED" && displaySummary && !summaryOpen ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSummaryOpen(true)}
                className="rounded-xl bg-gold-500/20 py-3 text-sm font-bold text-gold-300 transition hover:bg-gold-500/30"
              >
                Buka Ringkasan Hasil Raid
              </button>
              <button
                type="button"
                onClick={handleReturnToLobby}
                className="rounded-xl bg-crimson-600 py-3 text-sm font-bold text-white transition hover:bg-crimson-500"
              >
                Kembali ke Lobby Party
              </button>
            </div>
          ) : null}
        </main>
      )}

      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Keluar dari Party Co-op?"
        description={
          roomPhase === "LOBBY"
            ? "Kamu dapat bergabung kembali selama room masih terbuka."
            : "Jika kamu keluar saat pertarungan berlangsung dan tidak kembali dalam 15 detik, slotmu dianggap gugur."
        }
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setLeaveOpen(false)}
            className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmLeave}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
          >
            Ya, Keluar
          </button>
        </div>
      </Modal>

      <Modal
        open={Boolean(kickedNotice)}
        onClose={() => router.push("/multiplayer")}
        dismissible={false}
        title="Dikeluarkan dari Party"
        description={
          kickedNotice?.reason ?? "Kamu dikeluarkan dari party Co-op ini."
        }
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => router.push("/multiplayer")}
            className="rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-crimson-500"
          >
            Kembali ke Daftar Party
          </button>
        </div>
      </Modal>

      <MatchSummaryModal
        open={summaryOpen}
        summary={displaySummary}
        myCharacterId={character.id}
        onReturnToLobby={handleReturnToLobby}
        onLeaveRoom={handleConfirmLeave}
        onClose={() => setSummaryOpen(false)}
      />

      <MultiplayerLessonPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        jlptLevel={jlptLevel}
        mode="coop"
        selectedIds={customLessonIds}
        onApply={(ids) =>
          sendWs({
            type: "UPDATE_CONFIG",
            jlptLevel,
            category,
            difficulty,
            isPublic,
            customLessonIds: ids,
          })
        }
      />
    </div>
  );
}
