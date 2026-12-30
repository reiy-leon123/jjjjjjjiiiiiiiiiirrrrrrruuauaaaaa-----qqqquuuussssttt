import {
  CHAT_MODERATION_CONFIG,
  calculateGlobalMuteDurationMs,
  type RecentChatMessage,
  validateChatMessage,
} from "../lib/chat-moderation";
import {
  appendCappedHistory,
  buildSenderFromTicket,
  type CommunityReportEntry,
  GLOBAL_CHAT_MAX_HISTORY,
  recordCommunityReport,
} from "../lib/chat-room-logic";
import { postInternalApi } from "../lib/s2s";
import { verifyTicketJwt } from "../lib/security";
import type {
  ChatSenderView,
  Env,
  GlobalChatChannel,
  GlobalChatClientMessage,
  GlobalChatInviteCard,
  GlobalChatMessageItem,
  GlobalChatSanctionState,
  GlobalChatServerMessage,
} from "../types";

const MAX_WS_PAYLOAD_BYTES = 2048;
const MAX_RECENT_MESSAGES = 10;
const RECENT_PRUNE_WINDOW_MS = 2 * 60_000;
const SANCTION_PRUNE_AGE_MS = 24 * 60 * 60_000;

interface StoredGlobalSanction {
  mutedUntil: number | null;
  isChatBanned: boolean;
  strikeCount: number;
  lastStrikeAt: number | null;
  reason: string | null;
  updatedAt: number;
}

interface StoredGlobalChatState {
  channels: Record<GlobalChatChannel, GlobalChatMessageItem[]>;
  sanctions: Record<string, StoredGlobalSanction>;
  recentByChar: Record<string, RecentChatMessage[]>;
  reportsByTarget: Record<string, CommunityReportEntry[]>;
}

interface GlobalChatSocketMeta {
  characterId: string;
  sender: ChatSenderView;
  canGlobalChat: boolean;
  isModerator: boolean;
  mutedUntil: number | null;
  isChatBanned: boolean;
  ticketIssuedAtMs: number;
}

function isValidChannel(value: unknown): value is GlobalChatChannel {
  return value === "umum" || value === "cari-party";
}

function createEmptyState(): StoredGlobalChatState {
  return {
    channels: {
      umum: [],
      "cari-party": [],
    },
    sanctions: {},
    recentByChar: {},
    reportsByTarget: {},
  };
}

export class GlobalChatRoom implements DurableObject {
  private readonly ctx: DurableObjectState;
  private readonly env: Env;
  private state: StoredGlobalChatState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
  }

  private async loadState(): Promise<StoredGlobalChatState> {
    if (this.state) return this.state;
    const saved =
      await this.ctx.storage.get<StoredGlobalChatState>("global_chat_state");
    if (saved) {
      this.state = {
        channels: {
          umum: saved.channels?.umum ?? [],
          "cari-party": saved.channels?.["cari-party"] ?? [],
        },
        sanctions: saved.sanctions ?? {},
        recentByChar: saved.recentByChar ?? {},
        reportsByTarget: saved.reportsByTarget ?? {},
      };
    } else {
      this.state = createEmptyState();
    }
    return this.state;
  }

  private pruneState(state: StoredGlobalChatState, nowMs: number): void {
    const reportWindow = CHAT_MODERATION_CONFIG.global.reportWindowMs;

    for (const [charId, list] of Object.entries(state.recentByChar)) {
      const fresh = list.filter(
        (item) => nowMs - item.sentAt <= RECENT_PRUNE_WINDOW_MS,
      );
      if (fresh.length === 0) {
        delete state.recentByChar[charId];
      } else {
        state.recentByChar[charId] = fresh.slice(-MAX_RECENT_MESSAGES);
      }
    }

    for (const [targetId, reports] of Object.entries(state.reportsByTarget)) {
      const fresh = reports.filter(
        (entry) => nowMs - entry.reportedAt <= reportWindow,
      );
      if (fresh.length === 0) {
        delete state.reportsByTarget[targetId];
      } else {
        state.reportsByTarget[targetId] = fresh;
      }
    }

    for (const [charId, sanction] of Object.entries(state.sanctions)) {
      if (sanction.isChatBanned) continue;
      const muteExpired =
        sanction.mutedUntil === null || nowMs - sanction.mutedUntil > 0;
      const stale = nowMs - sanction.updatedAt > SANCTION_PRUNE_AGE_MS;
      if (muteExpired && stale) {
        delete state.sanctions[charId];
      }
    }
  }

  private async saveState(state: StoredGlobalChatState): Promise<void> {
    this.state = state;
    await this.ctx.storage.put("global_chat_state", state);
  }

  private countOnlineCharacters(): number {
    const ids = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as GlobalChatSocketMeta | null;
      if (meta?.characterId) {
        ids.add(meta.characterId);
      }
    }
    return ids.size;
  }

  private send(ws: WebSocket, msg: GlobalChatServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Koneksi WebSocket klien sudah tertutup sebelum pesan dapat dikirim
    }
  }

  private broadcast(msg: GlobalChatServerMessage): void {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(raw);
      } catch {
        // Koneksi WebSocket klien sudah tertutup saat siaran pesan global
      }
    }
  }

  private sendToCharacter(
    characterId: string,
    msg: GlobalChatServerMessage,
  ): void {
    const raw = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as GlobalChatSocketMeta | null;
      if (meta?.characterId !== characterId) continue;
      try {
        ws.send(raw);
      } catch {
        // Koneksi WebSocket target sudah tertutup sebelum pembaruan sanksi
      }
    }
  }

  private resolveSanction(
    state: StoredGlobalChatState,
    meta: GlobalChatSocketMeta,
    nowMs: number,
  ): GlobalChatSanctionState {
    const stored = state.sanctions[meta.characterId];
    if (stored && stored.updatedAt >= meta.ticketIssuedAtMs) {
      const activeMute =
        stored.mutedUntil !== null && stored.mutedUntil > nowMs
          ? stored.mutedUntil
          : null;
      return {
        canGlobalChat: meta.canGlobalChat,
        isModerator: meta.isModerator,
        mutedUntil: activeMute,
        isChatBanned: stored.isChatBanned,
        reason: stored.isChatBanned || activeMute ? stored.reason : null,
      };
    }

    const activeTicketMute =
      meta.mutedUntil !== null && meta.mutedUntil > nowMs
        ? meta.mutedUntil
        : null;
    return {
      canGlobalChat: meta.canGlobalChat,
      isModerator: meta.isModerator,
      mutedUntil: activeTicketMute,
      isChatBanned: meta.isChatBanned,
      reason: null,
    };
  }

  private applyEscalatingStrike(
    state: StoredGlobalChatState,
    characterId: string,
    reason: string,
    nowMs: number,
  ): StoredGlobalSanction {
    const existing = state.sanctions[characterId];
    const resetWindow = CHAT_MODERATION_CONFIG.global.strikeResetWindowMs;
    const prevStrikes =
      existing?.lastStrikeAt && nowMs - existing.lastStrikeAt <= resetWindow
        ? existing.strikeCount
        : 0;
    const nextStrikes = prevStrikes + 1;
    const durationMs = calculateGlobalMuteDurationMs(nextStrikes);
    const updated: StoredGlobalSanction = {
      mutedUntil: nowMs + durationMs,
      isChatBanned: existing?.isChatBanned ?? false,
      strikeCount: nextStrikes,
      lastStrikeAt: nowMs,
      reason,
      updatedAt: nowMs,
    };
    state.sanctions[characterId] = updated;
    return updated;
  }

  private notifySanctionUpdate(
    characterId: string,
    sanction: StoredGlobalSanction,
    nowMs: number,
  ): void {
    for (const ws of this.ctx.getWebSockets()) {
      const meta = ws.deserializeAttachment() as GlobalChatSocketMeta | null;
      if (meta?.characterId !== characterId) continue;
      const nextMeta: GlobalChatSocketMeta = {
        ...meta,
        mutedUntil: sanction.mutedUntil,
        isChatBanned: sanction.isChatBanned,
      };
      ws.serializeAttachment(nextMeta);
      const activeMute =
        sanction.mutedUntil !== null && sanction.mutedUntil > nowMs
          ? sanction.mutedUntil
          : null;
      this.send(ws, {
        type: "CHAT_SANCTION_UPDATED",
        sanction: {
          canGlobalChat: meta.canGlobalChat,
          isModerator: meta.isModerator,
          mutedUntil: activeMute,
          isChatBanned: sanction.isChatBanned,
          reason: sanction.isChatBanned || activeMute ? sanction.reason : null,
        },
      });
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (
      url.pathname === "/ws" &&
      request.headers.get("Upgrade") === "websocket"
    ) {
      const ticket = url.searchParams.get("ticket") ?? "";
      const verified = await verifyTicketJwt(
        ticket,
        this.env.MULTIPLAYER_SECRET,
      );
      if (!verified.valid) {
        return new Response("Tiket tidak valid atau kedaluwarsa.", {
          status: 401,
        });
      }

      const payload = verified.payload;
      const nowMs = Date.now();
      const state = await this.loadState();
      this.pruneState(state, nowMs);

      const meta: GlobalChatSocketMeta = {
        characterId: payload.characterId,
        sender: buildSenderFromTicket(payload),
        canGlobalChat: payload.chat?.canGlobalChat ?? payload.level >= 2,
        isModerator: payload.chat?.isModerator ?? false,
        mutedUntil: payload.chat?.mutedUntil ?? null,
        isChatBanned: payload.chat?.isChatBanned ?? false,
        ticketIssuedAtMs: payload.iat * 1000,
      };

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment(meta);

      for (const oldWs of this.ctx.getWebSockets()) {
        if (oldWs === server) continue;
        const oldMeta =
          oldWs.deserializeAttachment() as GlobalChatSocketMeta | null;
        if (oldMeta?.characterId === payload.characterId) {
          try {
            oldWs.close(4001, "SESSION_REPLACED");
          } catch {
            // Koneksi chat global lama sudah tertutup sebelum sesi baru aktif
          }
        }
      }

      const onlineCount = this.countOnlineCharacters();
      this.send(server, {
        type: "GLOBAL_CHAT_INIT",
        channels: {
          umum: state.channels.umum,
          "cari-party": state.channels["cari-party"],
        },
        onlineCount,
        sanction: this.resolveSanction(state, meta, nowMs),
      });

      this.broadcast({
        type: "GLOBAL_CHAT_ONLINE",
        onlineCount,
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === "/internal/invite" && request.method === "POST") {
      let body: {
        invite?: GlobalChatInviteCard;
        sender?: ChatSenderView;
        text?: string;
      };
      try {
        body = (await request.json()) as {
          invite?: GlobalChatInviteCard;
          sender?: ChatSenderView;
          text?: string;
        };
      } catch {
        return Response.json(
          { ok: false, error: "Format undangan tidak valid." },
          { status: 400 },
        );
      }

      if (!body.invite || !body.sender) {
        return Response.json(
          { ok: false, error: "Data undangan belum lengkap." },
          { status: 400 },
        );
      }

      const nowMs = Date.now();
      const state = await this.loadState();
      this.pruneState(state, nowMs);

      const item: GlobalChatMessageItem = {
        id: `gc-${crypto.randomUUID()}`,
        channel: "cari-party",
        kind: "invite",
        sender: body.sender,
        text:
          body.text?.trim() ||
          `Membuka party ${body.invite.label} (${body.invite.jlptLevel})`,
        invite: body.invite,
        sentAt: nowMs,
      };
      state.channels["cari-party"] = appendCappedHistory(
        state.channels["cari-party"],
        item,
        GLOBAL_CHAT_MAX_HISTORY,
      );
      await this.saveState(state);
      this.broadcast({ type: "GLOBAL_CHAT_MESSAGE", message: item });
      return Response.json({ ok: true, id: item.id });
    }

    if (url.pathname === "/internal/sanction" && request.method === "POST") {
      let body: {
        characterId?: string;
        action?: "mute" | "ban" | "unmute";
        mutedUntil?: number | null;
        isChatBanned?: boolean;
        reason?: string | null;
      };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return Response.json(
          { ok: false, error: "Format sanksi tidak valid." },
          { status: 400 },
        );
      }

      if (!body.characterId || !body.action) {
        return Response.json(
          { ok: false, error: "characterId dan action wajib diisi." },
          { status: 400 },
        );
      }

      const nowMs = Date.now();
      const state = await this.loadState();
      const existing = state.sanctions[body.characterId];
      const updated: StoredGlobalSanction =
        body.action === "unmute"
          ? {
              mutedUntil: null,
              isChatBanned: false,
              strikeCount: 0,
              lastStrikeAt: null,
              reason: null,
              updatedAt: nowMs,
            }
          : {
              mutedUntil:
                body.action === "ban"
                  ? null
                  : (body.mutedUntil ?? existing?.mutedUntil ?? null),
              isChatBanned:
                body.action === "ban" ? true : Boolean(body.isChatBanned),
              strikeCount: existing?.strikeCount ?? 0,
              lastStrikeAt: existing?.lastStrikeAt ?? null,
              reason: body.reason ?? existing?.reason ?? null,
              updatedAt: nowMs,
            };

      state.sanctions[body.characterId] = updated;
      await this.saveState(state);
      this.notifySanctionUpdate(body.characterId, updated, nowMs);
      return Response.json({ ok: true });
    }

    return new Response("Not Found", { status: 404 });
  }

  async webSocketMessage(
    ws: WebSocket,
    rawMessage: string | ArrayBuffer,
  ): Promise<void> {
    const rawStr =
      typeof rawMessage === "string"
        ? rawMessage
        : new TextDecoder().decode(rawMessage);
    if (rawStr.length > MAX_WS_PAYLOAD_BYTES) {
      this.send(ws, { type: "CHAT_ERROR", message: "Payload terlalu besar." });
      return;
    }

    const meta = ws.deserializeAttachment() as GlobalChatSocketMeta | null;
    if (!meta?.characterId) return;

    let msg: GlobalChatClientMessage;
    try {
      msg = JSON.parse(rawStr) as GlobalChatClientMessage;
    } catch {
      return;
    }

    const nowMs = Date.now();

    if (msg.type === "PING") {
      this.send(ws, {
        type: "PONG",
        ts: typeof msg.ts === "number" ? msg.ts : nowMs,
      });
      return;
    }

    const state = await this.loadState();
    this.pruneState(state, nowMs);

    if (msg.type === "SEND_CHAT") {
      if (!isValidChannel(msg.channel) || typeof msg.text !== "string") {
        this.send(ws, {
          type: "CHAT_ERROR",
          message: "Channel atau format pesan tidak valid.",
        });
        return;
      }

      const sanction = this.resolveSanction(state, meta, nowMs);
      if (!sanction.canGlobalChat) {
        this.send(ws, {
          type: "CHAT_ERROR",
          message:
            "Capai Level 2 atau selesaikan minimal 1 latihan untuk mengirim pesan di Global Chat.",
        });
        return;
      }
      if (sanction.isChatBanned) {
        this.send(ws, {
          type: "CHAT_ERROR",
          message: sanction.reason
            ? `Akses Global Chat diblokir: ${sanction.reason}`
            : "Akses Global Chat kamu sedang diblokir oleh moderator.",
        });
        return;
      }
      if (sanction.mutedUntil !== null && sanction.mutedUntil > nowMs) {
        const retryAfterMs = sanction.mutedUntil - nowMs;
        this.send(ws, {
          type: "CHAT_ERROR",
          message: `Kamu sedang dibisukan. Coba lagi dalam ${Math.ceil(retryAfterMs / 1000)} detik.`,
          retryAfterMs,
        });
        return;
      }

      const recentMessages = state.recentByChar[meta.characterId] ?? [];
      const validation = validateChatMessage({
        rawText: msg.text,
        scope: "global",
        recentMessages,
        nowMs,
      });

      if (!validation.ok) {
        if (validation.shouldStrike) {
          const strikeSanction = this.applyEscalatingStrike(
            state,
            meta.characterId,
            validation.message,
            nowMs,
          );
          await this.saveState(state);
          this.notifySanctionUpdate(meta.characterId, strikeSanction, nowMs);
          const durationMs = strikeSanction.mutedUntil
            ? Math.max(60_000, strikeSanction.mutedUntil - nowMs)
            : 60_000;
          this.ctx.waitUntil(
            postInternalApi(
              this.env,
              "/api/internal/multiplayer/chat-sanction",
              {
                characterId: meta.characterId,
                kind: "auto_spam",
                durationMs,
                reason: validation.message,
              },
              "GlobalChatRoom",
            ),
          );
        }
        this.send(ws, {
          type: "CHAT_ERROR",
          message: validation.message,
          retryAfterMs: validation.retryAfterMs,
        });
        return;
      }

      const nextRecent: RecentChatMessage[] = [
        ...recentMessages,
        { text: validation.sanitizedText, sentAt: nowMs },
      ].slice(-MAX_RECENT_MESSAGES);
      state.recentByChar[meta.characterId] = nextRecent;

      const item: GlobalChatMessageItem = {
        id: `gc-${crypto.randomUUID()}`,
        channel: msg.channel,
        kind: "text",
        sender: meta.sender,
        text: validation.sanitizedText,
        sentAt: nowMs,
      };
      state.channels[msg.channel] = appendCappedHistory(
        state.channels[msg.channel],
        item,
        GLOBAL_CHAT_MAX_HISTORY,
      );
      await this.saveState(state);
      this.broadcast({ type: "GLOBAL_CHAT_MESSAGE", message: item });
      return;
    }

    if (msg.type === "REPORT_MESSAGE") {
      if (!isValidChannel(msg.channel) || typeof msg.messageId !== "string") {
        this.send(ws, {
          type: "REPORT_ACK",
          messageId: String(msg.messageId ?? ""),
          ok: false,
          message: "Laporan tidak valid.",
        });
        return;
      }
      if (!meta.canGlobalChat) {
        this.send(ws, {
          type: "REPORT_ACK",
          messageId: msg.messageId,
          ok: false,
          message:
            "Fitur laporan hanya tersedia bagi pemain Level 2 atau yang sudah berlatih.",
        });
        return;
      }

      const channelList = state.channels[msg.channel];
      const targetMsg = channelList.find(
        (m) => m.id === msg.messageId && m.kind === "text" && m.sender,
      );
      if (!targetMsg?.sender) {
        this.send(ws, {
          type: "REPORT_ACK",
          messageId: msg.messageId,
          ok: false,
          message: "Pesan tidak ditemukan atau sudah dihapus.",
        });
        return;
      }
      if (targetMsg.sender.characterId === meta.characterId) {
        this.send(ws, {
          type: "REPORT_ACK",
          messageId: msg.messageId,
          ok: false,
          message: "Tidak dapat melaporkan pesan sendiri.",
        });
        return;
      }
      if (targetMsg.sender.isModerator) {
        this.send(ws, {
          type: "REPORT_ACK",
          messageId: msg.messageId,
          ok: false,
          message: "Pesan moderator tidak dapat dilaporkan otomatis.",
        });
        return;
      }

      const targetId = targetMsg.sender.characterId;
      const reportOutcome = recordCommunityReport({
        existingReports: state.reportsByTarget[targetId] ?? [],
        reporterId: meta.characterId,
        messageId: targetMsg.id,
        nowMs,
        windowMs: CHAT_MODERATION_CONFIG.global.reportWindowMs,
        threshold: CHAT_MODERATION_CONFIG.global.reportMuteThreshold,
      });

      if (reportOutcome.duplicate) {
        this.send(ws, {
          type: "REPORT_ACK",
          messageId: msg.messageId,
          ok: false,
          message: "Kamu sudah melaporkan pemain ini baru saja.",
        });
        return;
      }

      if (reportOutcome.thresholdReached) {
        const muteDurationMs =
          CHAT_MODERATION_CONFIG.global.reportMuteDurationMs;
        const reason = "Laporan komunitas (3 pelapor unik dalam 10 menit).";
        state.channels[msg.channel] = channelList.filter(
          (m) => m.id !== targetMsg.id,
        );
        delete state.reportsByTarget[targetId];

        const existingSanction = state.sanctions[targetId];
        const nextMutedUntil = Math.max(
          existingSanction?.mutedUntil ?? 0,
          nowMs + muteDurationMs,
        );
        const updatedSanction: StoredGlobalSanction = {
          mutedUntil: nextMutedUntil,
          isChatBanned: existingSanction?.isChatBanned ?? false,
          strikeCount: (existingSanction?.strikeCount ?? 0) + 1,
          lastStrikeAt: nowMs,
          reason,
          updatedAt: nowMs,
        };
        state.sanctions[targetId] = updatedSanction;

        await this.saveState(state);
        this.broadcast({
          type: "GLOBAL_CHAT_MESSAGE_DELETED",
          channel: msg.channel,
          messageId: targetMsg.id,
          reason: "community_report",
        });
        this.notifySanctionUpdate(targetId, updatedSanction, nowMs);
        this.sendToCharacter(meta.characterId, {
          type: "REPORT_ACK",
          messageId: msg.messageId,
          ok: true,
          message:
            "Laporan diterima. Pesan disembunyikan dan pengirim dibisukan 15 menit.",
        });
        this.ctx.waitUntil(
          postInternalApi(
            this.env,
            "/api/internal/multiplayer/chat-sanction",
            {
              characterId: targetId,
              kind: "community_report",
              durationMs: muteDurationMs,
              reason,
            },
            "GlobalChatRoom",
          ),
        );
        return;
      }

      state.reportsByTarget[targetId] = reportOutcome.reports;
      await this.saveState(state);
      this.send(ws, {
        type: "REPORT_ACK",
        messageId: msg.messageId,
        ok: true,
        message: `Laporan terkirim (${reportOutcome.count}/${CHAT_MODERATION_CONFIG.global.reportMuteThreshold}).`,
      });
      return;
    }

    if (msg.type === "MOD_DELETE_MESSAGE") {
      if (!meta.isModerator) {
        this.send(ws, {
          type: "CHAT_ERROR",
          message: "Hanya moderator yang dapat menghapus pesan.",
        });
        return;
      }
      if (!isValidChannel(msg.channel) || typeof msg.messageId !== "string") {
        return;
      }
      const before = state.channels[msg.channel];
      const after = before.filter((m) => m.id !== msg.messageId);
      if (after.length === before.length) return;
      state.channels[msg.channel] = after;
      await this.saveState(state);
      this.broadcast({
        type: "GLOBAL_CHAT_MESSAGE_DELETED",
        channel: msg.channel,
        messageId: msg.messageId,
        reason: "moderator",
      });
    }
  }

  async webSocketClose(): Promise<void> {
    this.broadcast({
      type: "GLOBAL_CHAT_ONLINE",
      onlineCount: this.countOnlineCharacters(),
    });
  }

  async webSocketError(): Promise<void> {
    await this.webSocketClose();
  }
}
