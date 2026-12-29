import type { Env, PublicRoomSummary } from "../types";

const MAX_ROOMS_PER_MINUTE = 3;
const RATE_WINDOW_MS = 60_000;
const STALE_ROOM_MS = 10 * 60_000;

interface MatchmakerState {
  publicRooms: Record<string, PublicRoomSummary>;
  createTimestampsByChar: Record<string, number[]>;
  activeRoomByChar: Record<string, string>;
}

const DEFAULT_STATE: MatchmakerState = {
  publicRooms: {},
  createTimestampsByChar: {},
  activeRoomByChar: {},
};

export class Matchmaker implements DurableObject {
  private readonly ctx: DurableObjectState;
  private readonly env: Env;
  private state: MatchmakerState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
  }

  private async loadState(): Promise<MatchmakerState> {
    if (this.state) return this.state;
    const saved = await this.ctx.storage.get<MatchmakerState>("mm_state");
    this.state = saved ?? {
      publicRooms: {},
      createTimestampsByChar: {},
      activeRoomByChar: {},
    };
    return this.state;
  }

  private async saveState(state: MatchmakerState): Promise<void> {
    this.state = state;
    await this.ctx.storage.put("mm_state", state);
  }

  private prune(state: MatchmakerState, nowMs: number): void {
    for (const [code, room] of Object.entries(state.publicRooms)) {
      if (nowMs - room.updatedAt > STALE_ROOM_MS || room.playerCount <= 0) {
        delete state.publicRooms[code];
      }
    }
    for (const [charId, list] of Object.entries(state.createTimestampsByChar)) {
      const fresh = list.filter((ts) => nowMs - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) {
        delete state.createTimestampsByChar[charId];
      } else {
        state.createTimestampsByChar[charId] = fresh;
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const nowMs = Date.now();
    const state = await this.loadState();
    this.prune(state, nowMs);

    if (url.pathname === "/public-rooms" && request.method === "GET") {
      const rooms = Object.values(state.publicRooms)
        .filter((r) => r.phase === "LOBBY" && r.playerCount < r.maxPlayers)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 30);
      return Response.json({ rooms });
    }

    if (url.pathname === "/check-create-limit" && request.method === "POST") {
      const body = (await request.json()) as { characterId: string };
      const list = (
        state.createTimestampsByChar[body.characterId] ?? []
      ).filter((ts) => nowMs - ts < RATE_WINDOW_MS);
      if (list.length >= MAX_ROOMS_PER_MINUTE) {
        return Response.json({ allowed: false }, { status: 429 });
      }
      list.push(nowMs);
      state.createTimestampsByChar[body.characterId] = list;
      await this.saveState(state);
      return Response.json({ allowed: true });
    }

    if (url.pathname === "/upsert-room" && request.method === "POST") {
      const room = (await request.json()) as PublicRoomSummary;
      state.publicRooms[room.code] = { ...room, updatedAt: nowMs };
      await this.saveState(state);
      return Response.json({ ok: true });
    }

    if (url.pathname === "/remove-room" && request.method === "POST") {
      const body = (await request.json()) as { code: string };
      delete state.publicRooms[body.code];
      await this.saveState(state);
      return Response.json({ ok: true });
    }

    if (url.pathname === "/claim-session" && request.method === "POST") {
      const body = (await request.json()) as {
        characterId: string;
        roomCode: string;
      };
      const previousCode = state.activeRoomByChar[body.characterId];
      state.activeRoomByChar[body.characterId] = body.roomCode;
      await this.saveState(state);

      if (previousCode && previousCode !== body.roomCode) {
        const oldStub = this.env.COOP_RAID_ROOM.get(
          this.env.COOP_RAID_ROOM.idFromName(previousCode),
        );
        await oldStub
          .fetch("https://internal/kick", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ characterId: body.characterId }),
          })
          .catch(() => {
            // Abaikan bila room lama sudah hancur
          });
      }
      return Response.json({ ok: true });
    }

    if (url.pathname === "/release-session" && request.method === "POST") {
      const body = (await request.json()) as {
        characterId: string;
        roomCode: string;
      };
      if (state.activeRoomByChar[body.characterId] === body.roomCode) {
        delete state.activeRoomByChar[body.characterId];
        await this.saveState(state);
      }
      return Response.json({ ok: true });
    }

    return new Response("Not Found", { status: 404 });
  }
}

export const _UNUSED_DEFAULT_STATE: MatchmakerState = DEFAULT_STATE;
