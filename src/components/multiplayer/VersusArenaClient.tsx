"use client";

import {
  ArrowLeft,
  Check,
  Copy,
  Play,
  SlidersHorizontal,
  Swords,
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
import { getBasicKanaAudioPaths, getLessonAudioPath } from "@/lib/dojo-audio";
import { getMultiplayerEmoteMeta } from "@/lib/mp-cosmetics";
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
  type MpVersusMatchSummary,
  type MpVersusModifier,
  useMultiplayerStore,
} from "@/stores/useMultiplayerStore";
import { EmoteBar } from "./EmoteBar";
import { MultiplayerLessonPickerModal } from "./MultiplayerLessonPickerModal";
import { VersusHUD } from "./VersusHUD";
import { VersusMatchSummaryModal } from "./VersusMatchSummaryModal";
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
          Memuat arena Duel 1v1 PixiJS v8...
        </p>
      </div>
    ),
  },
);

interface VersusArenaClientProps {
  code: string;
  character: {
    id: string;
    name: string;
    gender: CharacterGender;
    level: number;
  };
  unlockedEmotePacks: string[];
  wsUrl: string | null;
}

const MODIFIER_LABELS: Record<MpVersusModifier, string> = {
  normal: "Normal (100 HP)",
  sudden_death: "Sudden Death (20 HP)",
  blitz_5s: "Blitz 5 Detik",
  kanji_only: "Kanji Only",
  listening: "Listening (Audio)",
};

export function VersusArenaClient({
  code,
  character,
  unlockedEmotePacks,
  wsUrl,
}: VersusArenaClientProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const voiceClientRef = useRef<VoiceClient | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const intentionalLeaveRef = useRef(false);

  const [copied, setCopied] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [lastSummary, setLastSummary] = useState<MpVersusMatchSummary | null>(
    null,
  );
  const [startingMatch, setStartingMatch] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [voiceClient, setVoiceClient] = useState<VoiceClient | null>(null);
  const [voiceSnapshot, setVoiceSnapshot] =
    useState<VoiceClientSnapshot | null>(null);

  const connectionStatus = useMultiplayerStore((s) => s.connectionStatus);
  const pingMs = useMultiplayerStore((s) => s.pingMs);
  const versusMode = useMultiplayerStore((s) => s.versusMode);
  const versusPhase = useMultiplayerStore((s) => s.versusPhase);
  const jlptLevel = useMultiplayerStore((s) => s.jlptLevel);
  const friendlyConfig = useMultiplayerStore((s) => s.versusFriendlyConfig);
  const hostCharacterId = useMultiplayerStore((s) => s.hostCharacterId);
  const players = useMultiplayerStore((s) => s.versusPlayers);
  const countdownSec = useMultiplayerStore((s) => s.countdownSec);
  const activeRound = useMultiplayerStore((s) => s.versusActiveRound);
  const selectedIndex = useMultiplayerStore((s) => s.selectedIndex);
  const roundReveal = useMultiplayerStore((s) => s.versusReveal);
  const activeEmotes = useMultiplayerStore((s) => s.activeEmotes);
  const rematchRequestedBy = useMultiplayerStore((s) => s.rematchRequestedBy);
  const matchSummary = useMultiplayerStore((s) => s.versusSummary);
  const errorMessage = useMultiplayerStore((s) => s.errorMessage);
  const roomChatEnabled = useMultiplayerStore((s) => s.roomChatEnabled);
  const kickedNotice = useMultiplayerStore((s) => s.kickedNotice);

  const isHost = hostCharacterId === character.id;
  const me = players.find((p) => p.characterId === character.id) ?? null;
  const opp = players.find((p) => p.characterId !== character.id) ?? null;

  useEffect(() => {
    if (versusPhase !== "LOBBY" || errorMessage) {
      setStartingMatch(false);
    }
    if (versusPhase === "COUNTDOWN" || versusPhase === "ROUND_ACTIVE") {
      setLastSummary(null);
      setSummaryOpen(false);
    }
  }, [versusPhase, errorMessage]);

  // Preload ringan audio saat lobby/countdown Friendly Listening agar ronde pertama instan
  useEffect(() => {
    if (
      (versusPhase !== "LOBBY" && versusPhase !== "COUNTDOWN") ||
      versusMode !== "versus_friendly" ||
      friendlyConfig?.modifier !== "listening"
    ) {
      return;
    }
    const customIds = friendlyConfig.customLessonIds ?? [];
    if (customIds.length >= 5 && customIds.length <= 50) {
      audioEngine.preloadJapaneseAudioBatch(
        customIds.map((id) => getLessonAudioPath(id)),
      );
      return;
    }
    if (jlptLevel === "N5") {
      audioEngine.preloadJapaneseAudioBatch(getBasicKanaAudioPaths());
    }
  }, [versusPhase, versusMode, friendlyConfig, jlptLevel]);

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
        `${cleanBase}/ws/versus/${code}?ticket=${encodeURIComponent(ticketJson.ticket)}`,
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
          case "VERSUS_ROOM_STATE": {
            st.applyVersusRoomState(
              msg as Parameters<typeof st.applyVersusRoomState>[0],
            );
            const isFriendly = msg.mode === "versus_friendly";
            voiceClientRef.current?.syncRoomState({
              voiceEnabled: isFriendly && Boolean(msg.voiceEnabled),
              voiceCapReached: Boolean(msg.voiceCapReached),
              participants:
                isFriendly && Array.isArray(msg.voiceParticipants)
                  ? (msg.voiceParticipants as VoiceParticipantView[])
                  : [],
            });
            if (msg.phase === "MATCH_ENDED" && msg.matchSummary) {
              setLastSummary(msg.matchSummary as MpVersusMatchSummary);
              setSummaryOpen(true);
            }
            return;
          }
          case "COUNTDOWN":
            setLastSummary(null);
            setSummaryOpen(false);
            if (typeof msg.sec === "number") st.setCountdown(msg.sec);
            return;
          case "ROUND_START":
            setLastSummary(null);
            setSummaryOpen(false);
            if (msg.round) {
              st.applyVersusRoundStart(
                msg.round as Parameters<typeof st.applyVersusRoundStart>[0],
              );
            }
            return;
          case "PLAYER_ANSWERED":
            if (typeof msg.characterId === "string") {
              st.markVersusAnswered(msg.characterId);
            }
            return;
          case "VERSUS_ROUND_REVEAL": {
            const reveal = msg.reveal as Parameters<
              typeof st.applyVersusRoundReveal
            >[0];
            st.applyVersusRoundReveal(
              reveal,
              msg.players as Parameters<typeof st.applyVersusRoundReveal>[1],
            );
            audioEngine.playSfx(
              reveal.clashType === "speed_clash" ||
                reveal.clashType === "sudden_death"
                ? "crit"
                : reveal.clashType === "double_miss"
                  ? "hurt"
                  : "attack",
            );
            return;
          }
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
          case "REMATCH_STATE":
            if (Array.isArray(msg.rematchRequestedBy)) {
              st.applyVersusRematchState(
                msg.rematchRequestedBy.map((id) => String(id)),
              );
            }
            return;
          case "VERSUS_MATCH_SUMMARY": {
            const summary = msg.summary as Parameters<
              typeof st.applyVersusSummary
            >[0];
            st.applyVersusSummary(summary);
            setLastSummary(summary);
            setSummaryOpen(true);
            const meSummary = summary.players.find(
              (p) => p.characterId === character.id,
            );
            audioEngine.playSfx(
              summary.draw || meSummary?.won ? "victory" : "defeat",
            );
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
                  : "Kamu dikeluarkan dari room duel ini.",
              by: "host",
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
              reason: "Kamu dikeluarkan dari ruang duel ini.",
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
  }, [code, wsUrl, character.id]);

  useEffect(() => {
    intentionalLeaveRef.current = false;
    useMultiplayerStore.getState().resetVersus();
    audioEngine.stopAmbience();
    audioEngine.playBgm("combat");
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
    if (versusMode === "versus_friendly" && roomChatEnabled) {
      st.setRoomChatBridge({
        mode: "versus_friendly",
        myCharacterId: character.id,
        maxPlayers: 2,
        onSendChat: (text) => sendWs({ type: "SEND_CHAT", text }),
        onShareToGlobal: () => sendWs({ type: "SHARE_TO_GLOBAL" }),
        onMuteRoomPlayer: (targetCharacterId, muted) =>
          sendWs({ type: "MUTE_ROOM_PLAYER", targetCharacterId, muted }),
        onKickPlayer: (targetCharacterId) =>
          sendWs({ type: "KICK_PLAYER", targetCharacterId }),
      });
    } else {
      st.setRoomChatBridge(null);
    }
    return () => {
      useMultiplayerStore.getState().setRoomChatBridge(null);
    };
  }, [versusMode, roomChatEnabled, character.id, sendWs]);

  async function handleCopyInvite() {
    const inviteUrl = `${window.location.origin}/multiplayer/versus/${code}`;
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
    router.push("/multiplayer?tab=versus");
  }

  function handleReturnToLobby() {
    setSummaryOpen(false);
    setLastSummary(null);
    if (useMultiplayerStore.getState().versusPhase === "MATCH_ENDED") {
      sendWs({ type: "RETURN_TO_LOBBY" });
    }
  }

  const latestEmoteByChar = new Map<string, MpEmoteEvent>();
  for (const em of activeEmotes) {
    latestEmoteByChar.set(em.characterId, em);
  }
  const displaySummary = lastSummary ?? matchSummary;
  const canReturnToLobby =
    displaySummary !== null &&
    displaySummary.mode === "versus_friendly" &&
    !displaySummary.isShadowMatch;

  const activePlayers = players.filter((p) => !p.dropped);
  const canStart =
    isHost &&
    activePlayers.length === 2 &&
    activePlayers.every((p) => p.ready && p.connected);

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
              {versusMode === "versus_ranked"
                ? "Versus 1v1 Ranked Arena · Kesulitan soal menanjak per ronde"
                : `Friendly Duel · Kesulitan ${
                    friendlyConfig?.difficulty === "extreme"
                      ? "Ekstrem"
                      : friendlyConfig?.difficulty === "hard"
                        ? "Sulit"
                        : "Normal"
                  }`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {versusMode === "versus_friendly" ? (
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
              <span>{copied ? "Link Disalin!" : "Salin Link Duel"}</span>
            </button>
          ) : null}
          <AudioToggle />
        </div>
      </header>

      {errorMessage ? (
        <div className="mb-3 rounded-xl border border-rose-500/50 bg-rose-950/45 px-4 py-2.5 text-xs font-semibold text-rose-200">
          {errorMessage}
        </div>
      ) : null}

      {versusPhase === "WAITING_OPPONENT" ? (
        <main className="flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-slate-800 bg-night-900/95 p-8 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-gold-400 border-t-transparent" />
          <h2 className="mt-4 text-lg font-bold text-slate-50">
            Menyiapkan Arena Duel 1v1...
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Menunggu kedua pendekar terhubung ke ruangan pertandingan.
          </p>
        </main>
      ) : versusPhase === "LOBBY" && friendlyConfig ? (
        <main className="grid grid-cols-1 gap-5 md:grid-cols-12">
          <section className="rounded-3xl border border-slate-800 bg-night-900/95 p-6 md:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Swords className="h-5 w-5 text-sky-400" />
                <h2 className="text-lg font-bold text-slate-50">
                  Peserta Duel ({activePlayers.length}/2)
                </h2>
              </div>
              <span className="text-xs text-slate-400">Tanpa MMR</span>
            </div>

            <div className="mt-4 space-y-2.5">
              {players.map((p) => {
                const isSpeaking =
                  versusMode === "versus_friendly" &&
                  !p.dropped &&
                  Boolean(
                    voiceSnapshot?.speakingCharacterIds.includes(p.characterId),
                  );
                const isInVoice =
                  versusMode === "versus_friendly" &&
                  Boolean(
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
                    className={`flex items-center justify-between gap-3 rounded-2xl border bg-night-950 px-4 py-3 transition ${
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
                        Lv. {p.level} · HP {p.maxHp}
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
                    {startingMatch ? "Memuat Soal..." : "Mulai Duel 1v1"}
                  </span>
                </button>
              ) : null}
            </div>
          </section>

          <section className="space-y-4 rounded-3xl border border-slate-800 bg-night-900/95 p-6 md:col-span-5">
            <h2 className="text-lg font-bold text-slate-50">
              Pengaturan Friendly Duel
            </h2>

            <label
              htmlFor="vs-cfg-jlpt"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Tingkatan JLPT</span>
              <select
                id="vs-cfg-jlpt"
                disabled={!isHost}
                value={friendlyConfig.jlptLevel}
                onChange={(e) =>
                  sendWs({
                    type: "UPDATE_FRIENDLY_CONFIG",
                    config: {
                      ...friendlyConfig,
                      jlptLevel: e.target.value as JlptLevel,
                    },
                  })
                }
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
              htmlFor="vs-cfg-rounds"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Jumlah Ronde</span>
              <select
                id="vs-cfg-rounds"
                disabled={!isHost}
                value={friendlyConfig.totalRounds}
                onChange={(e) =>
                  sendWs({
                    type: "UPDATE_FRIENDLY_CONFIG",
                    config: {
                      ...friendlyConfig,
                      totalRounds: Number(e.target.value) as 5 | 8 | 10,
                    },
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-60"
              >
                <option value={5}>5 Ronde</option>
                <option value={8}>8 Ronde</option>
                <option value={10}>10 Ronde</option>
              </select>
            </label>

            <label
              htmlFor="vs-cfg-timer"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Timer per Ronde</span>
              <select
                id="vs-cfg-timer"
                disabled={!isHost || friendlyConfig.modifier === "blitz_5s"}
                value={
                  friendlyConfig.modifier === "blitz_5s"
                    ? 5
                    : friendlyConfig.timeLimitSec
                }
                onChange={(e) =>
                  sendWs({
                    type: "UPDATE_FRIENDLY_CONFIG",
                    config: {
                      ...friendlyConfig,
                      timeLimitSec: Number(e.target.value) as 5 | 10 | 12,
                    },
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-60"
              >
                <option value={5}>5 Detik</option>
                <option value={10}>10 Detik</option>
                <option value={12}>12 Detik</option>
              </select>
            </label>

            <label
              htmlFor="vs-cfg-modifier"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Modifier Duel</span>
              <select
                id="vs-cfg-modifier"
                disabled={!isHost}
                value={friendlyConfig.modifier}
                onChange={(e) => {
                  const mod = e.target.value as MpVersusModifier;
                  sendWs({
                    type: "UPDATE_FRIENDLY_CONFIG",
                    config: {
                      ...friendlyConfig,
                      modifier: mod,
                      timeLimitSec:
                        mod === "blitz_5s" ? 5 : friendlyConfig.timeLimitSec,
                    },
                  });
                }}
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-60"
              >
                {(Object.keys(MODIFIER_LABELS) as MpVersusModifier[]).map(
                  (mod) => (
                    <option key={mod} value={mod}>
                      {MODIFIER_LABELS[mod]}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label
              htmlFor="vs-cfg-difficulty"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Tingkat Kesulitan Soal</span>
              <select
                id="vs-cfg-difficulty"
                disabled={!isHost}
                value={friendlyConfig.difficulty ?? "normal"}
                onChange={(e) =>
                  sendWs({
                    type: "UPDATE_FRIENDLY_CONFIG",
                    config: {
                      ...friendlyConfig,
                      difficulty: e.target.value as MpDifficulty,
                    },
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-60"
              >
                <option value="normal">Normal (Standar)</option>
                <option value="hard">Sulit (Soal lebih berat · -1d)</option>
                <option value="extreme">Ekstrem (Soal terberat · -2d)</option>
              </select>
            </label>

            <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-night-950/80 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-200">Pool Soal</span>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                  {(friendlyConfig.customLessonIds?.length ?? 0) >= 5
                    ? `${friendlyConfig.customLessonIds?.length ?? 0} Huruf Khusus`
                    : "Pool Standar"}
                </span>
              </div>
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

            <Link
              href="/multiplayer?tab=versus"
              className="block rounded-xl border border-slate-800 py-2 text-center text-xs font-semibold text-slate-400 hover:text-slate-200"
            >
              Kembali ke Lobby
            </Link>
          </section>

          {versusMode === "versus_friendly" ? (
            <div className="space-y-2 md:col-span-12">
              <VoiceBar
                voiceClient={voiceClient}
                snapshot={voiceSnapshot}
                myCharacterId={character.id}
                isHost={isHost}
                maxPlayers={2}
                members={players}
                onHostMutePlayer={(targetCharacterId, muted) =>
                  sendWs({ type: "MUTE_ROOM_PLAYER", targetCharacterId, muted })
                }
              />
              <EmoteBar
                unlockedEmotePacks={unlockedEmotePacks}
                onSendEmote={(emoteId) =>
                  sendWs({ type: "SEND_EMOTE", emoteId })
                }
              />
            </div>
          ) : null}
        </main>
      ) : (
        <main className="space-y-3">
          <MultiplayerPixiStage
            mode="versus"
            jlptLevel={jlptLevel}
            myCharacterId={character.id}
          />
          <VersusHUD
            myCharacterId={character.id}
            mode={versusMode}
            modifier={friendlyConfig?.modifier ?? null}
            players={players}
            activeRound={activeRound}
            roundReveal={roundReveal}
            selectedIndex={selectedIndex}
            pingMs={pingMs}
            countdownSec={countdownSec}
            activeEmotes={activeEmotes}
            speakingCharacterIds={
              versusMode === "versus_friendly"
                ? (voiceSnapshot?.speakingCharacterIds ?? [])
                : []
            }
            onSubmitAnswer={(roundId, idx) => {
              useMultiplayerStore.getState().setSelectedIndex(idx);
              sendWs({ type: "SUBMIT_ANSWER", roundId, selectedIndex: idx });
            }}
          />
          {versusMode === "versus_friendly" ? (
            <VoiceBar
              voiceClient={voiceClient}
              snapshot={voiceSnapshot}
              myCharacterId={character.id}
              isHost={isHost}
              maxPlayers={2}
              members={players}
              onHostMutePlayer={(targetCharacterId, muted) =>
                sendWs({ type: "MUTE_ROOM_PLAYER", targetCharacterId, muted })
              }
            />
          ) : null}
          <EmoteBar
            unlockedEmotePacks={unlockedEmotePacks}
            onSendEmote={(emoteId) => sendWs({ type: "SEND_EMOTE", emoteId })}
          />
          {versusPhase === "MATCH_ENDED" && displaySummary && !summaryOpen ? (
            <div
              className={`grid grid-cols-1 gap-2 ${
                canReturnToLobby ? "sm:grid-cols-2" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => setSummaryOpen(true)}
                className="rounded-xl bg-gold-500/20 py-3 text-sm font-bold text-gold-300 transition hover:bg-gold-500/30"
              >
                Buka Ringkasan Hasil Duel
              </button>
              {canReturnToLobby ? (
                <button
                  type="button"
                  onClick={handleReturnToLobby}
                  className="rounded-xl bg-crimson-600 py-3 text-sm font-bold text-white transition hover:bg-crimson-500"
                >
                  Kembali ke Lobby Duel
                </button>
              ) : null}
            </div>
          ) : null}
        </main>
      )}

      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Keluar dari Arena Duel?"
        description={
          versusPhase === "LOBBY"
            ? "Kamu dapat bergabung kembali selama room masih terbuka."
            : "Jika kamu keluar saat duel berlangsung dan tidak kembali dalam 15 detik, kamu akan dinyatakan kalah WO."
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
        onClose={() => router.push("/multiplayer?tab=versus")}
        dismissible={false}
        title="Dikeluarkan dari Arena Duel"
        description={
          kickedNotice?.reason ?? "Kamu dikeluarkan dari ruang duel ini."
        }
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => router.push("/multiplayer?tab=versus")}
            className="rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-crimson-500"
          >
            Kembali ke Lobby
          </button>
        </div>
      </Modal>

      <VersusMatchSummaryModal
        open={summaryOpen}
        summary={displaySummary}
        myCharacterId={character.id}
        opponentConnected={Boolean(opp?.connected)}
        rematchRequestedBy={rematchRequestedBy}
        onRequestRematch={() => sendWs({ type: "REQUEST_REMATCH" })}
        onReturnToLobby={canReturnToLobby ? handleReturnToLobby : undefined}
        onLeaveRoom={handleConfirmLeave}
        onClose={() => setSummaryOpen(false)}
      />

      {friendlyConfig ? (
        <MultiplayerLessonPickerModal
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          jlptLevel={friendlyConfig.jlptLevel}
          mode="friendly"
          selectedIds={friendlyConfig.customLessonIds ?? []}
          onApply={(ids) =>
            sendWs({
              type: "UPDATE_FRIENDLY_CONFIG",
              config: {
                ...friendlyConfig,
                customLessonIds: ids,
              },
            })
          }
        />
      ) : null}
    </div>
  );
}
