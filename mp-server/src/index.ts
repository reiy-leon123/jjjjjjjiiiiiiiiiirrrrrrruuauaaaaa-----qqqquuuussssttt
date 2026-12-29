import { normalizeCoopCategory } from "./lib/combat";
import { generateRoomCode, isValidRoomCode } from "./lib/room-code";
import {
  buildCorsHeaders,
  isAllowedOrigin,
  verifyTicketJwt,
} from "./lib/security";
import type { CoopCategory, Env, JlptLevel } from "./types";

export { CoopRaidRoom } from "./rooms/CoopRaidRoom";
export { Matchmaker } from "./rooms/Matchmaker";

const VALID_JLPT = new Set<JlptLevel>(["N5", "N4", "N3", "N2", "N1"]);
const VALID_CAT = new Set<CoopCategory>([
  "mixed",
  "kana",
  "kanji",
  "vocab",
  "grammar",
]);

function jsonWithCors(
  data: unknown,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const corsHeaders = buildCorsHeaders(origin, env.APP_ORIGIN);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === "/" && request.method === "GET") {
      return jsonWithCors(
        {
          ok: true,
          service: "aruji-quest-mp",
          hint: "Buka game di /multiplayer pada aplikasi Next.js.",
        },
        200,
        corsHeaders,
      );
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return jsonWithCors(
        { ok: true, service: "aruji-quest-mp" },
        200,
        corsHeaders,
      );
    }

    if (url.pathname === "/public-rooms" && request.method === "GET") {
      const mm = env.MATCHMAKER.get(env.MATCHMAKER.idFromName("global"));
      const res = await mm.fetch("https://internal/public-rooms");
      const data = await res.json();
      return jsonWithCors(data, 200, corsHeaders);
    }

    if (url.pathname === "/rooms/coop" && request.method === "POST") {
      if (!isAllowedOrigin(origin, env.APP_ORIGIN)) {
        return jsonWithCors(
          { error: "Origin tidak diizinkan." },
          403,
          corsHeaders,
        );
      }

      const authHeader = request.headers.get("Authorization") ?? "";
      const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";
      const verified = await verifyTicketJwt(token, env.MULTIPLAYER_SECRET);
      if (!verified.valid) {
        return jsonWithCors(
          { error: "Tiket sesi multiplayer tidak valid." },
          401,
          corsHeaders,
        );
      }

      const mm = env.MATCHMAKER.get(env.MATCHMAKER.idFromName("global"));
      const rateRes = await mm.fetch("https://internal/check-create-limit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId: verified.payload.characterId }),
      });
      if (!rateRes.ok) {
        return jsonWithCors(
          { error: "Terlalu banyak membuat room. Coba lagi dalam 1 menit." },
          429,
          corsHeaders,
        );
      }

      let body: {
        jlptLevel?: JlptLevel;
        category?: CoopCategory;
        isPublic?: boolean;
      } = {};
      try {
        body = (await request.json()) as typeof body;
      } catch {
        // Default config bila body kosong
      }

      const jlptLevel: JlptLevel =
        body.jlptLevel && VALID_JLPT.has(body.jlptLevel)
          ? body.jlptLevel
          : "N5";
      const rawCat: CoopCategory =
        body.category && VALID_CAT.has(body.category) ? body.category : "mixed";
      const category = normalizeCoopCategory(jlptLevel, rawCat);
      const isPublic = Boolean(body.isPublic);
      const code = generateRoomCode();

      const roomStub = env.COOP_RAID_ROOM.get(
        env.COOP_RAID_ROOM.idFromName(code),
      );
      await roomStub.fetch("https://internal/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          jlptLevel,
          category,
          isPublic,
          host: verified.payload,
        }),
      });

      return jsonWithCors(
        { code, jlptLevel, category, isPublic },
        201,
        corsHeaders,
      );
    }

    const wsMatch = url.pathname.match(/^\/ws\/coop\/([A-Za-z0-9]{6})$/);
    if (wsMatch && request.headers.get("Upgrade") === "websocket") {
      if (!isAllowedOrigin(origin, env.APP_ORIGIN)) {
        return new Response("Origin tidak diizinkan.", { status: 403 });
      }
      const code = (wsMatch[1] ?? "").toUpperCase();
      if (!isValidRoomCode(code)) {
        return new Response("Kode room tidak valid.", { status: 400 });
      }

      const ticket = url.searchParams.get("ticket") ?? "";
      const verified = await verifyTicketJwt(ticket, env.MULTIPLAYER_SECRET);
      if (!verified.valid) {
        return new Response("Tiket tidak valid atau kedaluwarsa.", {
          status: 401,
        });
      }

      const mm = env.MATCHMAKER.get(env.MATCHMAKER.idFromName("global"));
      await mm.fetch("https://internal/claim-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: verified.payload.characterId,
          roomCode: code,
        }),
      });

      const roomStub = env.COOP_RAID_ROOM.get(
        env.COOP_RAID_ROOM.idFromName(code),
      );
      return roomStub.fetch(
        `https://internal/ws?ticket=${encodeURIComponent(ticket)}`,
        {
          headers: request.headers,
        },
      );
    }

    return jsonWithCors(
      { error: "Endpoint tidak ditemukan." },
      404,
      corsHeaders,
    );
  },
};
