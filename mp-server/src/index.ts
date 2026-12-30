import {
  normalizeCoopCategory,
  normalizeMpDifficulty,
  sanitizeCustomLessonIds,
} from "./lib/combat";
import { generateRoomCode, isValidRoomCode } from "./lib/room-code";
import {
  buildCorsHeaders,
  isAllowedOrigin,
  MP_MAX_JSON_BODY_BYTES,
  readBoundedJson,
  readBoundedText,
  verifyS2sHeaders,
  verifyTicketJwt,
} from "./lib/security";
import type {
  CoopCategory,
  Env,
  JlptLevel,
  MpDifficulty,
  VersusFriendlyConfig,
  VersusModifier,
} from "./types";

export { CoopRaidRoom } from "./rooms/CoopRaidRoom";
export { GlobalChatRoom } from "./rooms/GlobalChatRoom";
export { Matchmaker } from "./rooms/Matchmaker";
export { VersusRoom } from "./rooms/VersusRoom";

const VALID_JLPT = new Set<JlptLevel>(["N5", "N4", "N3", "N2", "N1"]);
const VALID_CAT = new Set<CoopCategory>([
  "mixed",
  "kana",
  "kanji",
  "vocab",
  "grammar",
  "listening",
]);
const VALID_MODIFIERS = new Set<VersusModifier>([
  "normal",
  "sudden_death",
  "blitz_5s",
  "kanji_only",
  "listening",
]);
const VALID_ROUNDS = new Set<number>([5, 8, 10]);
const VALID_TIMERS = new Set<number>([5, 10, 12]);

function jsonWithCors(
  data: unknown,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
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
      if (!isAllowedOrigin(origin, env.APP_ORIGIN)) {
        return jsonWithCors(
          { error: "Origin tidak diizinkan." },
          403,
          corsHeaders,
        );
      }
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
          {
            error:
              verified.reason === "missing_secret"
                ? "Konfigurasi rahasia multiplayer belum siap."
                : "Tiket sesi multiplayer tidak valid.",
          },
          verified.reason === "missing_secret" ? 500 : 401,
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

      const parsedBody = await readBoundedJson<{
        jlptLevel?: JlptLevel;
        category?: CoopCategory;
        difficulty?: MpDifficulty;
        isPublic?: boolean;
        customLessonIds?: string[];
      }>(request, MP_MAX_JSON_BODY_BYTES);
      if (!parsedBody.ok) {
        return jsonWithCors(
          { error: parsedBody.error },
          parsedBody.status,
          corsHeaders,
        );
      }
      const body = parsedBody.data;

      const customResult = sanitizeCustomLessonIds(body.customLessonIds);
      if (!customResult.ok) {
        return jsonWithCors({ error: customResult.error }, 400, corsHeaders);
      }

      const jlptLevel: JlptLevel =
        body.jlptLevel && VALID_JLPT.has(body.jlptLevel)
          ? body.jlptLevel
          : "N5";
      const rawCat: CoopCategory =
        body.category && VALID_CAT.has(body.category) ? body.category : "mixed";
      const category = normalizeCoopCategory(jlptLevel, rawCat);
      const difficulty = normalizeMpDifficulty(body.difficulty);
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
          difficulty,
          customLessonIds: customResult.ids,
          isPublic,
          host: verified.payload,
        }),
      });

      return jsonWithCors(
        {
          code,
          jlptLevel,
          category,
          difficulty,
          customLessonCount: customResult.ids.length,
          isPublic,
        },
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
          roomType: "coop",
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

    if (url.pathname === "/rooms/versus" && request.method === "POST") {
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
          {
            error:
              verified.reason === "missing_secret"
                ? "Konfigurasi rahasia multiplayer belum siap."
                : "Tiket sesi multiplayer tidak valid.",
          },
          verified.reason === "missing_secret" ? 500 : 401,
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

      const parsedBody = await readBoundedJson<Partial<VersusFriendlyConfig>>(
        request,
        MP_MAX_JSON_BODY_BYTES,
      );
      if (!parsedBody.ok) {
        return jsonWithCors(
          { error: parsedBody.error },
          parsedBody.status,
          corsHeaders,
        );
      }
      const body = parsedBody.data;

      const jlptLevel: JlptLevel =
        body.jlptLevel && VALID_JLPT.has(body.jlptLevel)
          ? body.jlptLevel
          : "N5";
      const modifier: VersusModifier =
        body.modifier && VALID_MODIFIERS.has(body.modifier)
          ? body.modifier
          : "normal";
      const totalRounds = (
        body.totalRounds && VALID_ROUNDS.has(body.totalRounds)
          ? body.totalRounds
          : 10
      ) as 5 | 8 | 10;
      const timeLimitSec = (
        modifier === "blitz_5s"
          ? 5
          : body.timeLimitSec && VALID_TIMERS.has(body.timeLimitSec)
            ? body.timeLimitSec
            : 10
      ) as 5 | 10 | 12;

      const customResult = sanitizeCustomLessonIds(body.customLessonIds);
      if (!customResult.ok) {
        return jsonWithCors({ error: customResult.error }, 400, corsHeaders);
      }

      const config: VersusFriendlyConfig = {
        jlptLevel,
        totalRounds,
        timeLimitSec,
        modifier,
        difficulty: normalizeMpDifficulty(body.difficulty),
        customLessonIds: customResult.ids,
      };
      const code = generateRoomCode();
      const roomStub = env.VERSUS_ROOM.get(env.VERSUS_ROOM.idFromName(code));
      await roomStub.fetch("https://internal/init-friendly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          config,
          host: verified.payload,
        }),
      });

      return jsonWithCors({ code, config }, 201, corsHeaders);
    }

    if (
      url.pathname === "/ws/global-chat" &&
      request.headers.get("Upgrade") === "websocket"
    ) {
      if (!isAllowedOrigin(origin, env.APP_ORIGIN)) {
        return new Response("Origin tidak diizinkan.", { status: 403 });
      }
      const ticket = url.searchParams.get("ticket") ?? "";
      const verified = await verifyTicketJwt(ticket, env.MULTIPLAYER_SECRET);
      if (!verified.valid) {
        return new Response("Tiket tidak valid atau kedaluwarsa.", {
          status: 401,
        });
      }
      const chatStub = env.GLOBAL_CHAT_ROOM.get(
        env.GLOBAL_CHAT_ROOM.idFromName("global-main"),
      );
      return chatStub.fetch(
        `https://internal/ws?ticket=${encodeURIComponent(ticket)}`,
        { headers: request.headers },
      );
    }

    if (
      url.pathname === "/internal/global-chat/sanction" &&
      request.method === "POST"
    ) {
      const read = await readBoundedText(request, MP_MAX_JSON_BODY_BYTES);
      if (!read.ok) {
        return jsonWithCors({ error: read.error }, read.status, corsHeaders);
      }

      const guard = await verifyS2sHeaders(
        request,
        read.text,
        env.MULTIPLAYER_SECRET,
      );
      if (!guard.ok) {
        return jsonWithCors(
          {
            error:
              guard.reason === "missing_secret"
                ? "Konfigurasi rahasia multiplayer belum siap."
                : "Tanda tangan S2S tidak valid.",
          },
          guard.reason === "missing_secret" ? 500 : 401,
          corsHeaders,
        );
      }

      let payload: {
        characterId?: string;
        action?: "mute" | "ban" | "unmute";
        mutedUntil?: number | null;
        isChatBanned?: boolean;
        reason?: string | null;
      };
      try {
        payload = JSON.parse(read.text) as typeof payload;
      } catch {
        return jsonWithCors(
          { error: "Format JSON tidak valid." },
          400,
          corsHeaders,
        );
      }

      if (
        !payload.characterId ||
        (payload.action !== "mute" &&
          payload.action !== "ban" &&
          payload.action !== "unmute")
      ) {
        return jsonWithCors(
          { error: "Payload sanksi chat tidak valid." },
          400,
          corsHeaders,
        );
      }

      const chatStub = env.GLOBAL_CHAT_ROOM.get(
        env.GLOBAL_CHAT_ROOM.idFromName("global-main"),
      );
      const res = await chatStub.fetch("https://internal/internal/sanction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return jsonWithCors(
          { error: "Gagal memperbarui sanksi chat realtime." },
          502,
          corsHeaders,
        );
      }
      return jsonWithCors({ ok: true }, 200, corsHeaders);
    }

    if (
      url.pathname === "/ws/queue" &&
      request.headers.get("Upgrade") === "websocket"
    ) {
      if (!isAllowedOrigin(origin, env.APP_ORIGIN)) {
        return new Response("Origin tidak diizinkan.", { status: 403 });
      }
      const ticket = url.searchParams.get("ticket") ?? "";
      const verified = await verifyTicketJwt(ticket, env.MULTIPLAYER_SECRET);
      if (!verified.valid) {
        return new Response("Tiket tidak valid atau kedaluwarsa.", {
          status: 401,
        });
      }
      const rawJlpt = (url.searchParams.get("jlpt") ?? "N5").toUpperCase();
      const jlptLevel: JlptLevel = VALID_JLPT.has(rawJlpt as JlptLevel)
        ? (rawJlpt as JlptLevel)
        : "N5";
      const mm = env.MATCHMAKER.get(env.MATCHMAKER.idFromName("global"));
      return mm.fetch(
        `https://internal/ws/queue?jlpt=${encodeURIComponent(jlptLevel)}&ticket=${encodeURIComponent(ticket)}`,
        { headers: request.headers },
      );
    }

    const vsMatch = url.pathname.match(/^\/ws\/versus\/([A-Za-z0-9]{6})$/);
    if (vsMatch && request.headers.get("Upgrade") === "websocket") {
      if (!isAllowedOrigin(origin, env.APP_ORIGIN)) {
        return new Response("Origin tidak diizinkan.", { status: 403 });
      }
      const code = (vsMatch[1] ?? "").toUpperCase();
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
          roomType: "versus",
        }),
      });

      const roomStub = env.VERSUS_ROOM.get(env.VERSUS_ROOM.idFromName(code));
      return roomStub.fetch(
        `https://internal/ws?ticket=${encodeURIComponent(ticket)}`,
        { headers: request.headers },
      );
    }

    return jsonWithCors(
      { error: "Endpoint tidak ditemukan." },
      404,
      corsHeaders,
    );
  },
};
