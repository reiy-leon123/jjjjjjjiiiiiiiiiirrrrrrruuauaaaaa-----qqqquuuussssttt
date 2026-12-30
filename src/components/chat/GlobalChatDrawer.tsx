"use client";

import {
  Ban,
  Flag,
  MessageCircle,
  Send,
  Shield,
  ShieldBan,
  Trash2,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Modal } from "@/components/ui/Modal";
import { CHARACTER_ASSETS } from "@/lib/assets";
import {
  type BlockedCharacterItem,
  type ChatSenderView,
  extractCharacterIdFromTicket,
  formatChatCountdown,
  type GlobalChatChannel,
  type GlobalChatMessageItem,
  type GlobalChatSanctionState,
  type GlobalChatServerMessage,
  resolveGlobalChatRouteMode,
} from "@/lib/chat-types";
import { ChatEmotePicker } from "./ChatEmotePicker";
import { ChatMessageText } from "./ChatMessageText";

interface GlobalChatDrawerProps {
  wsUrl: string | null;
}

const DEFAULT_SANCTION: GlobalChatSanctionState = {
  canGlobalChat: false,
  isModerator: false,
  mutedUntil: null,
  isChatBanned: false,
  reason: null,
};

const EMPTY_CHANNELS: Record<GlobalChatChannel, GlobalChatMessageItem[]> = {
  umum: [],
  "cari-party": [],
};

const SLOW_MODE_MS = 4_000;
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

export function GlobalChatDrawer({ wsUrl }: GlobalChatDrawerProps) {
  const pathname = usePathname();
  const isSubmittingRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const intentionalCloseRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const activeChannelRef = useRef<GlobalChatChannel>("umum");
  const openRef = useRef(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [activeChannel, setActiveChannel] = useState<GlobalChatChannel>("umum");
  const [channels, setChannels] =
    useState<Record<GlobalChatChannel, GlobalChatMessageItem[]>>(
      EMPTY_CHANNELS,
    );
  const [unread, setUnread] = useState<Record<GlobalChatChannel, boolean>>({
    umum: false,
    "cari-party": false,
  });
  const [onlineCount, setOnlineCount] = useState(0);
  const [status, setStatus] = useState<
    "idle" | "connecting" | "connected" | "reconnecting" | "error"
  >("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [sanction, setSanction] =
    useState<GlobalChatSanctionState>(DEFAULT_SANCTION);
  const [myCharacterId, setMyCharacterId] = useState<string | null>(null);
  const [blockedList, setBlockedList] = useState<BlockedCharacterItem[]>([]);
  const [draft, setDraft] = useState("");
  const [slowModeUntil, setSlowModeUntil] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [blocksModalOpen, setBlocksModalOpen] = useState(false);
  const [modTarget, setModTarget] = useState<ChatSenderView | null>(null);
  const [modAction, setModAction] = useState<"mute" | "ban" | "unmute">("mute");
  const [modDuration, setModDuration] = useState(15);
  const [modReason, setModReason] = useState("");
  const [modBusy, setModBusy] = useState(false);

  const routeMode = wsUrl ? resolveGlobalChatRouteMode(pathname) : "hidden";

  activeChannelRef.current = activeChannel;
  openRef.current = open;

  const blockedIds = useMemo(
    () => new Set(blockedList.map((b) => b.characterId)),
    [blockedList],
  );

  const visibleMessages = useMemo(
    () =>
      channels[activeChannel].filter(
        (m) => !m.sender || !blockedIds.has(m.sender.characterId),
      ),
    [channels, activeChannel, blockedIds],
  );

  const closeSocket = useCallback(() => {
    intentionalCloseRef.current = true;
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close(1000, "CLOSE");
      wsRef.current = null;
    }
    setStatus("idle");
  }, []);

  const connectGlobalChat = useCallback(async () => {
    if (!wsUrl || !openRef.current || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    intentionalCloseRef.current = false;
    setStatus((prev) => (prev === "idle" ? "connecting" : "reconnecting"));
    setErrorMsg(null);

    try {
      const [ticketRes, blocksRes] = await Promise.all([
        fetch("/api/multiplayer/ticket", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }),
        fetch("/api/chat/blocks", {
          method: "GET",
          cache: "no-store",
        }),
      ]);

      const ticketJson = (await ticketRes.json().catch(() => null)) as {
        ticket?: string;
        chatStatus?: {
          canGlobalChat: boolean;
          isModerator: boolean;
          mutedUntil: number | null;
          isPermanentBan: boolean;
          lastReason: string | null;
        };
        error?: { message?: string };
      } | null;

      if (!ticketRes.ok || !ticketJson?.ticket) {
        setStatus("error");
        setErrorMsg(
          ticketJson?.error?.message ?? "Gagal memperoleh tiket Chat Global.",
        );
        return;
      }

      if (blocksRes.ok) {
        const blocksJson = (await blocksRes.json().catch(() => null)) as {
          blockedCharacters?: BlockedCharacterItem[];
        } | null;
        if (Array.isArray(blocksJson?.blockedCharacters)) {
          setBlockedList(blocksJson.blockedCharacters);
        }
      }

      setMyCharacterId(extractCharacterIdFromTicket(ticketJson.ticket));
      if (ticketJson.chatStatus) {
        setSanction({
          canGlobalChat: ticketJson.chatStatus.canGlobalChat,
          isModerator: ticketJson.chatStatus.isModerator,
          mutedUntil: ticketJson.chatStatus.mutedUntil,
          isChatBanned: ticketJson.chatStatus.isPermanentBan,
          reason: ticketJson.chatStatus.lastReason,
        });
      }

      if (!openRef.current) return;

      const cleanBase = wsUrl.replace(/\/+$/, "");
      const socket = new WebSocket(
        `${cleanBase}/ws/global-chat?ticket=${encodeURIComponent(ticketJson.ticket)}`,
      );
      wsRef.current = socket;

      socket.onopen = () => {
        setStatus("connected");
        setErrorMsg(null);
      };

      socket.onmessage = (event) => {
        let msg: GlobalChatServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as GlobalChatServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case "PONG":
            return;
          case "GLOBAL_CHAT_INIT":
            setChannels(msg.channels);
            setOnlineCount(msg.onlineCount);
            setSanction(msg.sanction);
            return;
          case "GLOBAL_CHAT_MESSAGE": {
            const incoming = msg.message;
            setChannels((prev) => {
              const list = prev[incoming.channel];
              if (list.some((m) => m.id === incoming.id)) return prev;
              return {
                ...prev,
                [incoming.channel]: [...list, incoming].slice(-100),
              };
            });
            if (incoming.channel !== activeChannelRef.current) {
              setUnread((prev) => ({ ...prev, [incoming.channel]: true }));
            }
            return;
          }
          case "GLOBAL_CHAT_MESSAGE_DELETED":
            setChannels((prev) => ({
              ...prev,
              [msg.channel]: prev[msg.channel].filter(
                (m) => m.id !== msg.messageId,
              ),
            }));
            return;
          case "GLOBAL_CHAT_ONLINE":
            setOnlineCount(msg.onlineCount);
            return;
          case "CHAT_SANCTION_UPDATED":
            setSanction(msg.sanction);
            return;
          case "REPORT_ACK":
            setNoticeMsg(msg.message);
            window.setTimeout(() => setNoticeMsg(null), 4_000);
            return;
          case "CHAT_ERROR":
            setErrorMsg(msg.message);
            if (typeof msg.retryAfterMs === "number" && msg.retryAfterMs > 0) {
              const retryAfterMs = msg.retryAfterMs;
              const t = Date.now();
              setNowMs(t);
              setSlowModeUntil((prev) => Math.max(prev, t + retryAfterMs));
            }
            return;
        }
      };

      socket.onclose = (evt) => {
        if (intentionalCloseRef.current || evt.code === 4001) {
          setStatus("idle");
          if (evt.code === 4001) {
            setErrorMsg("Sesi digantikan oleh tab atau perangkat lain.");
          }
          return;
        }
        if (openRef.current) {
          setStatus("reconnecting");
          reconnectTimerRef.current = window.setTimeout(() => {
            void connectGlobalChat();
          }, 3_000);
        }
      };
    } catch {
      setStatus("error");
      setErrorMsg("Tidak dapat terhubung ke server Chat Global.");
    } finally {
      isSubmittingRef.current = false;
    }
  }, [wsUrl]);

  useEffect(() => {
    if (routeMode === "hidden") {
      setOpen(false);
      closeSocket();
    }
  }, [routeMode, closeSocket]);

  useEffect(() => {
    if (!open || routeMode === "hidden" || !wsUrl) {
      closeSocket();
      return;
    }

    void connectGlobalChat();
    const pingId = window.setInterval(() => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "PING", ts: Date.now() }));
      }
    }, 25_000);

    return () => {
      window.clearInterval(pingId);
      closeSocket();
    };
  }, [open, routeMode, wsUrl, connectGlobalChat, closeSocket]);

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);
    return () => window.clearInterval(id);
  }, [open]);

  const lastVisibleMessageId =
    visibleMessages[visibleMessages.length - 1]?.id ?? "";

  useEffect(() => {
    if (!open || !lastVisibleMessageId) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [open, lastVisibleMessageId]);

  const sendWs = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    setErrorMsg("Koneksi Chat Global belum siap. Mohon tunggu sebentar.");
    return false;
  }, []);

  function handleSendMessage(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (
      sanction.isChatBanned ||
      !sanction.canGlobalChat ||
      (sanction.mutedUntil !== null && sanction.mutedUntil > nowMs) ||
      slowModeUntil > nowMs
    ) {
      return;
    }
    const ok = sendWs({
      type: "SEND_CHAT",
      channel: activeChannel,
      text,
    });
    if (ok) {
      const t = Date.now();
      setNowMs(t);
      setSlowModeUntil(t + SLOW_MODE_MS);
      setDraft("");
      setErrorMsg(null);
    }
  }

  async function handleBlockPlayer(sender: ChatSenderView) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      const res = await fetch("/api/chat/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCharacterId: sender.characterId }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal memblokir pemain.");
        return;
      }
      setBlockedList((prev) => {
        if (prev.some((item) => item.characterId === sender.characterId)) {
          return prev;
        }
        return [
          {
            characterId: sender.characterId,
            name: sender.name,
            gender: sender.gender,
            level: sender.level,
            blockedAt: Date.now(),
          },
          ...prev,
        ];
      });
      setNoticeMsg(`${sender.name} berhasil diblokir.`);
      window.setTimeout(() => setNoticeMsg(null), 3_500);
    } catch {
      setErrorMsg("Gagal menghubungi server saat memblokir pemain.");
    } finally {
      isSubmittingRef.current = false;
    }
  }

  async function handleUnblockPlayer(targetCharacterId: string) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    try {
      const res = await fetch("/api/chat/blocks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCharacterId }),
      });
      if (!res.ok) {
        setErrorMsg("Gagal membuka blokir pemain.");
        return;
      }
      setBlockedList((prev) =>
        prev.filter((item) => item.characterId !== targetCharacterId),
      );
    } catch {
      setErrorMsg("Gagal menghubungi server saat membuka blokir.");
    } finally {
      isSubmittingRef.current = false;
    }
  }

  async function handleModerateSubmit(event: FormEvent) {
    event.preventDefault();
    if (!modTarget || isSubmittingRef.current) return;
    const reason = modReason.trim();
    if (reason.length < 3) {
      setErrorMsg("Alasan moderasi minimal 3 karakter.");
      return;
    }

    isSubmittingRef.current = true;
    setModBusy(true);
    try {
      const res = await fetch("/api/chat/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetCharacterId: modTarget.characterId,
          action: modAction,
          durationMinutes: modAction === "mute" ? modDuration : undefined,
          reason,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? "Gagal menerapkan sanksi chat.");
        return;
      }
      setNoticeMsg(`Sanksi "${modAction}" diterapkan ke ${modTarget.name}.`);
      window.setTimeout(() => setNoticeMsg(null), 4_000);
      setModTarget(null);
      setModReason("");
    } catch {
      setErrorMsg("Gagal menghubungi server moderasi.");
    } finally {
      setModBusy(false);
      isSubmittingRef.current = false;
    }
  }

  if (routeMode === "hidden") return null;

  const isMuted = sanction.mutedUntil !== null && sanction.mutedUntil > nowMs;
  const mutedRemaining = isMuted
    ? formatChatCountdown((sanction.mutedUntil ?? 0) - nowMs)
    : null;
  const slowRemaining =
    slowModeUntil > nowMs ? formatChatCountdown(slowModeUntil - nowMs) : null;
  const composerDisabled =
    status !== "connected" ||
    !sanction.canGlobalChat ||
    sanction.isChatBanned ||
    isMuted;
  const hasAnyUnread = unread.umum || unread["cari-party"];

  return (
    <>
      {!open ? (
        routeMode === "compact" ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka Chat Global"
            title="Buka Chat Global"
            className="fixed right-4 bottom-4 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-700/90 bg-night-900/95 text-slate-100 shadow-xl shadow-black/60 transition hover:border-gold-400/70 hover:text-gold-400"
          >
            <MessageCircle className="h-5 w-5" />
            {hasAnyUnread ? (
              <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-crimson-500 ring-2 ring-night-900" />
            ) : null}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-2 rounded-full border border-slate-700/90 bg-night-900/95 px-4 py-2.5 text-xs font-bold text-slate-100 shadow-xl shadow-black/60 backdrop-blur transition hover:border-gold-400/70 hover:text-gold-300"
          >
            <MessageCircle className="h-4 w-4 text-gold-400" />
            <span>Chat Global</span>
            {hasAnyUnread ? (
              <span className="h-2 w-2 rounded-full bg-crimson-500" />
            ) : null}
          </button>
        )
      ) : (
        <aside
          aria-label="Panel Chat Global"
          className="fixed right-4 bottom-4 z-40 flex h-[min(76vh,560px)] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-night-900/98 text-slate-100 shadow-2xl shadow-black/75 backdrop-blur"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-night-950/90 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-gold-400" />
              <h2 className="text-sm font-bold text-slate-50">Chat Global</h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                <Users className="h-3 w-3" />
                {status === "connected" ? `${onlineCount} online` : status}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBlocksModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-night-900 px-2 py-1 text-[10px] font-semibold text-slate-300 transition hover:border-amber-400/60 hover:text-amber-200"
              >
                <Ban className="h-3 w-3" />
                <span>Blokir ({blockedList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup Chat Global"
                className="rounded-lg border border-slate-700 bg-night-900 p-1 text-slate-300 transition hover:border-crimson-500/60 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Channel Tabs */}
          <div className="grid grid-cols-2 gap-1.5 border-b border-slate-800 bg-night-950/50 p-2">
            {(["umum", "cari-party"] as const).map((channel) => {
              const active = activeChannel === channel;
              return (
                <button
                  key={channel}
                  type="button"
                  onClick={() => {
                    setActiveChannel(channel);
                    setUnread((prev) => ({ ...prev, [channel]: false }));
                  }}
                  className={`relative rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-crimson-600/90 text-white shadow-sm"
                      : "bg-night-900 text-slate-400 hover:text-slate-100"
                  }`}
                >
                  #{channel}
                  {!active && unread[channel] ? (
                    <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-gold-400" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Alerts */}
          {errorMsg ? (
            <div className="border-b border-rose-500/35 bg-rose-950/50 px-3 py-1.5 text-[11px] font-medium text-rose-200">
              {errorMsg}
            </div>
          ) : null}
          {noticeMsg ? (
            <div className="border-b border-emerald-500/35 bg-emerald-950/50 px-3 py-1.5 text-[11px] font-medium text-emerald-200">
              {noticeMsg}
            </div>
          ) : null}

          {/* Stream Pesan */}
          <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3 text-xs">
            {visibleMessages.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                Belum ada pesan di #{activeChannel}.
              </p>
            ) : (
              visibleMessages.map((msg) => {
                if (msg.kind === "system") {
                  return (
                    <div
                      key={msg.id}
                      className="rounded-xl border border-amber-500/30 bg-amber-950/25 px-3 py-1.5 text-center text-[11px] text-amber-200"
                    >
                      <ChatMessageText text={msg.text} />
                    </div>
                  );
                }

                const sender = msg.sender;
                const isSelf =
                  sender !== null &&
                  myCharacterId !== null &&
                  sender.characterId === myCharacterId;
                const portrait = sender
                  ? CHARACTER_ASSETS[sender.gender].portrait
                  : null;
                const invite = msg.invite;
                const inviteExpired = invite ? nowMs > invite.expiresAt : false;

                return (
                  <article
                    key={msg.id}
                    className={`rounded-2xl border p-2.5 ${
                      isSelf
                        ? "border-gold-400/30 bg-amber-950/15"
                        : "border-slate-800 bg-night-950/85"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {portrait ? (
                        <img
                          src={portrait}
                          alt={sender?.name ?? "Pemain"}
                          width={30}
                          height={30}
                          loading="lazy"
                          className={`h-8 w-8 shrink-0 rounded-full border object-cover ${
                            sender?.frameMeta?.borderClass ?? "border-slate-700"
                          }`}
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="font-bold text-slate-100">
                            {sender?.name ?? "Anonim"}
                          </span>
                          {sender ? (
                            <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] font-bold text-slate-300">
                              Lv.{sender.level}
                            </span>
                          ) : null}
                          {sender?.titleLabel ? (
                            <span
                              className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${
                                sender.titleBadgeClass ??
                                "border-slate-600/70 bg-slate-800 text-slate-200"
                              }`}
                            >
                              {sender.titleLabel}
                            </span>
                          ) : null}
                          {sender?.isModerator ? (
                            <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-300">
                              <Shield className="h-2.5 w-2.5" />
                              MOD
                            </span>
                          ) : null}
                          <span className="ml-auto text-[10px] text-slate-500">
                            {formatClock(msg.sentAt)}
                          </span>
                        </div>

                        {msg.kind === "invite" && invite ? (
                          <div className="mt-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-bold">
                              <span className="text-emerald-300">
                                {invite.roomType === "coop"
                                  ? "Co-op Boss Raid"
                                  : "Friendly Duel"}{" "}
                                · {invite.jlptLevel}
                              </span>
                              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-slate-200">
                                {invite.playerCount}/{invite.maxPlayers} Pemain
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-semibold text-slate-100">
                              {invite.label}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              Host: {invite.hostName} · Mode {invite.difficulty}
                            </p>
                            {inviteExpired ? (
                              <span className="mt-2 inline-block rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-slate-400">
                                Undangan Kedaluwarsa
                              </span>
                            ) : (
                              <Link
                                href={
                                  invite.roomType === "coop"
                                    ? `/multiplayer/coop/${invite.roomCode}`
                                    : `/multiplayer/versus/${invite.roomCode}`
                                }
                                onClick={() => setOpen(false)}
                                className="mt-2 inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-500"
                              >
                                Gabung Room
                              </Link>
                            )}
                          </div>
                        ) : (
                          <p className="mt-1 leading-relaxed text-slate-200">
                            <ChatMessageText text={msg.text} />
                          </p>
                        )}

                        {sender && !isSelf ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                            <button
                              type="button"
                              onClick={() => void handleBlockPlayer(sender)}
                              className="inline-flex items-center gap-0.5 transition hover:text-amber-300"
                            >
                              <Ban className="h-3 w-3" />
                              Blokir
                            </button>
                            {sanction.canGlobalChat ? (
                              <button
                                type="button"
                                onClick={() =>
                                  sendWs({
                                    type: "REPORT_MESSAGE",
                                    channel: msg.channel,
                                    messageId: msg.id,
                                  })
                                }
                                className="inline-flex items-center gap-0.5 transition hover:text-rose-300"
                              >
                                <Flag className="h-3 w-3" />
                                Laporkan
                              </button>
                            ) : null}
                            {sanction.isModerator ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    sendWs({
                                      type: "MOD_DELETE_MESSAGE",
                                      channel: msg.channel,
                                      messageId: msg.id,
                                    })
                                  }
                                  className="inline-flex items-center gap-0.5 text-rose-300 transition hover:text-rose-200"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModTarget(sender);
                                    setModAction("mute");
                                    setModDuration(15);
                                    setModReason("");
                                  }}
                                  className="inline-flex items-center gap-0.5 text-sky-300 transition hover:text-sky-200"
                                >
                                  <ShieldBan className="h-3 w-3" />
                                  Sanksi
                                </button>
                              </>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Banner Status / Syarat Kirim */}
          {sanction.isChatBanned ? (
            <div className="border-t border-rose-500/40 bg-rose-950/60 px-3 py-2 text-[11px] font-semibold text-rose-200">
              Akses kirim Chat Global diblokir permanen oleh moderator.
              {sanction.reason ? ` (${sanction.reason})` : ""}
            </div>
          ) : isMuted ? (
            <div className="border-t border-amber-500/40 bg-amber-950/50 px-3 py-2 text-[11px] font-semibold text-amber-200">
              Kamu sedang dibisukan selama {mutedRemaining}.
              {sanction.reason ? ` Alasan: ${sanction.reason}` : ""}
            </div>
          ) : !sanction.canGlobalChat && status === "connected" ? (
            <div className="border-t border-slate-700 bg-night-950 px-3 py-2 text-[11px] text-slate-300">
              Capai Level 2 atau selesaikan 1 sesi Dojo / Petualangan untuk
              mulai mengirim pesan.
            </div>
          ) : null}

          {/* Composer */}
          <form
            onSubmit={handleSendMessage}
            className="border-t border-slate-800 bg-night-950/95 p-2.5"
          >
            <div className="flex items-end gap-1.5">
              <ChatEmotePicker
                disabled={composerDisabled}
                onSelect={(shortcode) =>
                  setDraft((prev) =>
                    `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${shortcode} `.slice(
                      0,
                      MAX_CHAT_CHARS,
                    ),
                  )
                }
              />
              <textarea
                aria-label="Ketik pesan chat global"
                rows={1}
                maxLength={MAX_CHAT_CHARS}
                disabled={composerDisabled}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={`Tulis pesan di #${activeChannel}...`}
                className="max-h-20 min-h-[36px] flex-1 resize-none rounded-xl border border-slate-700 bg-night-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-gold-400/70 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={
                  composerDisabled || !draft.trim() || slowRemaining !== null
                }
                aria-label="Kirim pesan"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-600 text-white transition hover:bg-crimson-500 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
              <span>
                {slowRemaining
                  ? `Tunggu ${slowRemaining} sebelum kirim lagi`
                  : "Tanpa tautan eksternal · Maks 5 emote"}
              </span>
              <span>
                {draft.length}/{MAX_CHAT_CHARS}
              </span>
            </div>
          </form>
        </aside>
      )}

      {/* Modal Daftar Blokir */}
      <Modal
        open={blocksModalOpen}
        onClose={() => setBlocksModalOpen(false)}
        title="Daftar Pemain Diblokir"
        description="Pesan dari pemain di daftar ini otomatis disembunyikan di perangkatmu."
      >
        {blockedList.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">
            Belum ada pemain yang diblokir.
          </p>
        ) : (
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {blockedList.map((item) => (
              <div
                key={item.characterId}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-night-950 px-3 py-2"
              >
                <div>
                  <p className="text-sm font-bold text-slate-100">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-slate-400">Lv. {item.level}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleUnblockPlayer(item.characterId)}
                  className="rounded-lg border border-slate-700 bg-night-900 px-2.5 py-1 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/60 hover:text-emerald-300"
                >
                  Buka Blokir
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Modal Moderasi (Khusus Moderator) */}
      <Modal
        open={Boolean(modTarget)}
        onClose={() => setModTarget(null)}
        title={`Moderasi: ${modTarget?.name ?? ""}`}
        description="Sanksi disimpan ke database utama dan langsung disinkronkan ke server Chat Global."
      >
        <form onSubmit={handleModerateSubmit} className="space-y-3">
          <label
            htmlFor="mod-action-select"
            className="block space-y-1 text-xs font-semibold text-slate-300"
          >
            <span>Tindakan Sanksi</span>
            <select
              id="mod-action-select"
              value={modAction}
              onChange={(e) =>
                setModAction(e.target.value as "mute" | "ban" | "unmute")
              }
              className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100"
            >
              <option value="mute">Mute Sementara</option>
              <option value="ban">Ban Permanen Chat Global</option>
              <option value="unmute">Cabut Sanksi (Unmute)</option>
            </select>
          </label>

          {modAction === "mute" ? (
            <label
              htmlFor="mod-duration-select"
              className="block space-y-1 text-xs font-semibold text-slate-300"
            >
              <span>Durasi Mute</span>
              <select
                id="mod-duration-select"
                value={modDuration}
                onChange={(e) => setModDuration(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100"
              >
                <option value={5}>5 Menit</option>
                <option value={15}>15 Menit</option>
                <option value={60}>1 Jam</option>
                <option value={1440}>24 Jam</option>
              </select>
            </label>
          ) : null}

          <label
            htmlFor="mod-reason-input"
            className="block space-y-1 text-xs font-semibold text-slate-300"
          >
            <span>Alasan (min. 3 karakter)</span>
            <input
              id="mod-reason-input"
              type="text"
              required
              minLength={3}
              maxLength={240}
              value={modReason}
              onChange={(e) => setModReason(e.target.value)}
              placeholder="Contoh: Spam promosi berulang di #umum"
              className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModTarget(null)}
              className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={modBusy || modReason.trim().length < 3}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
            >
              {modBusy ? "Menyimpan..." : "Terapkan Sanksi"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
