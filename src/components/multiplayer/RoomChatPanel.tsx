"use client";

import {
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Send,
  Share2,
  ShieldAlert,
  UserMinus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ChatEmotePicker } from "@/components/chat/ChatEmotePicker";
import { ChatMessageText } from "@/components/chat/ChatMessageText";
import {
  formatChatCountdown,
  type RoomChatMessageItem,
  type VoteKickStateView,
} from "@/lib/chat-types";

export interface RoomChatPlayerItem {
  characterId: string;
  name: string;
  connected: boolean;
  dropped: boolean;
  chatMuted?: boolean;
  spamFlagged?: boolean;
  missedRounds?: number;
}

interface RoomChatPanelProps {
  mode: "coop" | "versus_friendly";
  phase: string;
  myCharacterId: string;
  hostCharacterId: string | null;
  players: RoomChatPlayerItem[];
  maxPlayers: number;
  messages: RoomChatMessageItem[];
  lastGlobalShareAt: number | null;
  activeVoteKick?: VoteKickStateView | null;
  chatError: string | null;
  onSendChat: (text: string) => void;
  onShareToGlobal: () => void;
  onMuteRoomPlayer: (targetCharacterId: string, muted: boolean) => void;
  onKickPlayer: (targetCharacterId: string) => void;
  onVoteKick?: (targetCharacterId: string) => void;
}

const SHARE_COOLDOWN_MS = 30_000;
const MAX_CHAT_CHARS = 200;

function formatClock(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function RoomChatPanel({
  mode,
  phase,
  myCharacterId,
  hostCharacterId,
  players,
  maxPlayers,
  messages,
  lastGlobalShareAt,
  activeVoteKick = null,
  chatError,
  onSendChat,
  onShareToGlobal,
  onMuteRoomPlayer,
  onKickPlayer,
  onVoteKick,
}: RoomChatPanelProps) {
  const isLobby = phase === "LOBBY";
  const isMatchActive = phase !== "LOBBY" && phase !== "MATCH_ENDED";
  const isHost = hostCharacterId === myCharacterId;

  const [expanded, setExpanded] = useState(isLobby);
  const [manageOpen, setManageOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [localMutedIds, setLocalMutedIds] = useState<string[]>([]);
  const [seenCount, setSeenCount] = useState(messages.length);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isLobby) {
      setExpanded(true);
    }
  }, [isLobby]);

  useEffect(() => {
    if (expanded) {
      setSeenCount(messages.length);
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [expanded, messages.length]);

  useEffect(() => {
    const hasTimer =
      (lastGlobalShareAt !== null &&
        lastGlobalShareAt + SHARE_COOLDOWN_MS > Date.now()) ||
      (activeVoteKick !== null && activeVoteKick.expiresAt > Date.now());
    if (!hasTimer) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);
    return () => window.clearInterval(id);
  }, [lastGlobalShareAt, activeVoteKick]);

  const localMutedSet = useMemo(() => new Set(localMutedIds), [localMutedIds]);
  const visibleMessages = useMemo(
    () =>
      messages.filter(
        (m) =>
          m.kind === "system" ||
          !m.sender ||
          !localMutedSet.has(m.sender.characterId),
      ),
    [messages, localMutedSet],
  );

  const activePlayers = useMemo(
    () => players.filter((p) => !p.dropped),
    [players],
  );
  const otherPlayers = useMemo(
    () => activePlayers.filter((p) => p.characterId !== myCharacterId),
    [activePlayers, myCharacterId],
  );
  const me = players.find((p) => p.characterId === myCharacterId) ?? null;

  const shareCooldownLeftMs =
    lastGlobalShareAt !== null
      ? Math.max(0, lastGlobalShareAt + SHARE_COOLDOWN_MS - nowMs)
      : 0;
  const canShareRoom = isLobby && activePlayers.length < maxPlayers;
  const unreadCount = expanded ? 0 : Math.max(0, messages.length - seenCount);

  const voteExpiresLeftMs = activeVoteKick
    ? Math.max(0, activeVoteKick.expiresAt - nowMs)
    : 0;
  const iAlreadyVoted = activeVoteKick
    ? activeVoteKick.voterIds.includes(myCharacterId)
    : false;

  function toggleLocalMute(characterId: string) {
    setLocalMutedIds((prev) =>
      prev.includes(characterId)
        ? prev.filter((id) => id !== characterId)
        : [...prev, characterId],
    );
  }

  function handleSubmit(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || me?.chatMuted) return;
    onSendChat(text);
    setDraft("");
  }

  return (
    <section
      aria-label={mode === "coop" ? "Chat Party Co-op" : "Chat Friendly Duel"}
      className="rounded-2xl border border-slate-800 bg-night-900/95 text-slate-100"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-2 text-left text-xs font-bold text-slate-100 transition hover:text-gold-300"
        >
          <MessageSquare className="h-4 w-4 text-gold-400" />
          <span>{mode === "coop" ? "Chat Party" : "Chat Duel"}</span>
          {unreadCount > 0 ? (
            <span className="rounded-full bg-crimson-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              +{unreadCount}
            </span>
          ) : null}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          {canShareRoom ? (
            <button
              type="button"
              disabled={shareCooldownLeftMs > 0}
              onClick={onShareToGlobal}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-2.5 py-1 text-[11px] font-bold text-emerald-300 transition hover:border-emerald-400 hover:bg-emerald-900/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Share2 className="h-3 w-3" />
              <span>
                {shareCooldownLeftMs > 0
                  ? `Tunggu ${formatChatCountdown(shareCooldownLeftMs)}`
                  : "Bagikan ke #cari-party"}
              </span>
            </button>
          ) : null}

          {otherPlayers.length > 0 ? (
            <button
              type="button"
              onClick={() => setManageOpen((prev) => !prev)}
              className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition ${
                manageOpen
                  ? "border-amber-400/60 bg-amber-950/35 text-amber-200"
                  : "border-slate-700 bg-night-950 text-slate-300 hover:border-slate-500"
              }`}
            >
              Kelola Pemain
            </button>
          ) : null}
        </div>
      </div>

      {/* Banner Vote-Kick Aktif (Co-op) */}
      {mode === "coop" && activeVoteKick && voteExpiresLeftMs > 0 ? (
        <div className="mx-3 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-[11px]">
          <div className="flex items-center gap-2 text-rose-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            <span>
              Vote-Kick <strong>{activeVoteKick.targetName}</strong>:{" "}
              {activeVoteKick.voterIds.length}/{activeVoteKick.requiredVotes}{" "}
              setuju ({formatChatCountdown(voteExpiresLeftMs)})
            </span>
          </div>
          {onVoteKick &&
          activeVoteKick.targetCharacterId !== myCharacterId &&
          !iAlreadyVoted ? (
            <button
              type="button"
              onClick={() => onVoteKick(activeVoteKick.targetCharacterId)}
              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-rose-500"
            >
              Setuju Kick
            </button>
          ) : iAlreadyVoted ? (
            <span className="text-[10px] font-semibold text-rose-300">
              Kamu sudah setuju
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Panel Kelola Pemain */}
      {manageOpen && otherPlayers.length > 0 ? (
        <div className="mx-3 mb-2 space-y-1.5 rounded-xl border border-slate-800 bg-night-950 p-2.5">
          <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Moderasi Teman Room
          </p>
          {otherPlayers.map((p) => {
            const isLocalMuted = localMutedSet.has(p.characterId);
            const isAfk = !p.connected || (p.missedRounds ?? 0) >= 2;
            const hostCanKickNow =
              isHost &&
              (isLobby ||
                (mode === "coop" &&
                  isMatchActive &&
                  (Boolean(p.spamFlagged) || isAfk)));
            const canVoteKickNow =
              mode === "coop" &&
              isMatchActive &&
              Boolean(onVoteKick) &&
              (activePlayers.length >= 3 || Boolean(p.spamFlagged) || isAfk);

            return (
              <div
                key={p.characterId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-night-900/90 px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-100">{p.name}</span>
                  {p.spamFlagged ? (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-300">
                      Spam
                    </span>
                  ) : null}
                  {isAfk ? (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                      AFK
                    </span>
                  ) : null}
                  {p.chatMuted ? (
                    <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
                      Dibisukan Host
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleLocalMute(p.characterId)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-semibold transition ${
                      isLocalMuted
                        ? "border-amber-500/50 bg-amber-950/40 text-amber-300"
                        : "border-slate-700 bg-night-950 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    {isLocalMuted ? (
                      <VolumeX className="h-3 w-3" />
                    ) : (
                      <Volume2 className="h-3 w-3" />
                    )}
                    {isLocalMuted ? "Buka Pribadi" : "Mute Pribadi"}
                  </button>

                  {isHost ? (
                    <button
                      type="button"
                      onClick={() =>
                        onMuteRoomPlayer(p.characterId, !p.chatMuted)
                      }
                      className="rounded-lg border border-slate-700 bg-night-950 px-2 py-0.5 text-[10px] font-semibold text-slate-200 transition hover:border-amber-400/60"
                    >
                      {p.chatMuted ? "Buka Chat" : "Bisukan"}
                    </button>
                  ) : null}

                  {hostCanKickNow ? (
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p.characterId)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600/90 px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-rose-500"
                    >
                      <UserMinus className="h-3 w-3" />
                      Kick
                    </button>
                  ) : null}

                  {canVoteKickNow ? (
                    <button
                      type="button"
                      onClick={() => onVoteKick?.(p.characterId)}
                      className="rounded-lg border border-rose-500/50 bg-rose-950/40 px-2 py-0.5 text-[10px] font-bold text-rose-200 transition hover:bg-rose-900/50"
                    >
                      Vote-Kick
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {expanded ? (
        <div className="border-t border-slate-800 px-3 pb-3 pt-2">
          {chatError ? (
            <div className="mb-2 rounded-lg border border-rose-500/40 bg-rose-950/45 px-2.5 py-1.5 text-[11px] font-medium text-rose-200">
              {chatError}
            </div>
          ) : null}

          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {visibleMessages.length === 0 ? (
              <p className="py-4 text-center text-[11px] text-slate-500">
                Belum ada pesan di ruang ini.
              </p>
            ) : (
              visibleMessages.map((msg) =>
                msg.kind === "system" ? (
                  <div
                    key={msg.id}
                    className="rounded-lg border border-amber-500/25 bg-amber-950/20 px-2.5 py-1 text-center text-[11px] text-amber-200"
                  >
                    <ChatMessageText text={msg.text} />
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-slate-800/80 bg-night-950/80 px-2.5 py-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-100">
                        {msg.sender?.name ?? "Pemain"}
                      </span>
                      {msg.sender ? (
                        <span className="text-[10px] text-slate-500">
                          Lv.{msg.sender.level}
                        </span>
                      ) : null}
                      {msg.sender?.titleLabel ? (
                        <span
                          className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${
                            msg.sender.titleBadgeClass ??
                            "border-slate-700 bg-slate-800 text-slate-200"
                          }`}
                        >
                          {msg.sender.titleLabel}
                        </span>
                      ) : null}
                      <span className="ml-auto text-[10px] text-slate-500">
                        {formatClock(msg.sentAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-200">
                      <ChatMessageText text={msg.text} />
                    </p>
                  </div>
                ),
              )
            )}
            <div ref={endRef} />
          </div>

          {me?.chatMuted ? (
            <div className="mt-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
              Chat kamu sedang dibisukan sementara di room ini.
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="mt-2 flex items-center gap-1.5"
            >
              <ChatEmotePicker
                onSelect={(shortcode) =>
                  setDraft((prev) =>
                    `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${shortcode} `.slice(
                      0,
                      MAX_CHAT_CHARS,
                    ),
                  )
                }
              />
              <input
                type="text"
                aria-label="Ketik pesan chat room"
                maxLength={MAX_CHAT_CHARS}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Tulis pesan untuk tim..."
                className="h-9 flex-1 rounded-xl border border-slate-700 bg-night-950 px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-gold-400/70 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Kirim pesan room"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-600 text-white transition hover:bg-crimson-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      ) : null}
    </section>
  );
}
