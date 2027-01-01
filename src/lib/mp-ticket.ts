import { createHmac, timingSafeEqual } from "node:crypto";
import {
  type CharacterGender,
  HERO_IDS,
  type HeroId,
  type JlptLevel,
} from "@/db/schema";
import type { EquippedCosmeticsSnapshot } from "./mp-cosmetics";
import { resolveMultiplayerSecret } from "./mp-internal-guard";

export const MP_TICKET_TTL_SEC = 60;

export interface MultiplayerConsumableSnapshot {
  onigiri: number;
  timeScroll: number;
}

export interface MultiplayerChatClaims {
  canGlobalChat: boolean;
  isModerator: boolean;
  mutedUntil: number | null;
  isChatBanned: boolean;
}

export interface MultiplayerTicketInput {
  userId: string;
  characterId: string;
  name: string;
  heroId?: HeroId;
  gender: CharacterGender;
  level: number;
  weaponBonus: number;
  cosmetics: EquippedCosmeticsSnapshot;
  consumables: MultiplayerConsumableSnapshot;
  mmrByJlpt?: Record<JlptLevel, number>;
  chat?: MultiplayerChatClaims;
}

export interface MultiplayerTicketPayload extends MultiplayerTicketInput {
  iat: number;
  exp: number;
}

function toBase64Url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function signSegment(unsignedToken: string, secret: string): string {
  return createHmac("sha256", secret).update(unsignedToken).digest("base64url");
}

/**
 * Menerbitkan JWT HS256 berumur pendek (60 detik) yang dapat diverifikasi
 * langsung oleh Web Crypto API (`crypto.subtle`) di Cloudflare Workers.
 */
export function signMultiplayerTicket(
  input: MultiplayerTicketInput,
  nowSec = Math.floor(Date.now() / 1000),
  secretOverride?: string,
): { ticket: string; expiresAt: number } | null {
  const secret = resolveMultiplayerSecret(secretOverride);
  if (!secret) return null;

  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payloadObj: MultiplayerTicketPayload = {
    ...input,
    iat: nowSec,
    exp: nowSec + MP_TICKET_TTL_SEC,
  };
  const payload = toBase64Url(JSON.stringify(payloadObj));
  const unsigned = `${header}.${payload}`;
  const sig = signSegment(unsigned, secret);

  return {
    ticket: `${unsigned}.${sig}`,
    expiresAt: payloadObj.exp * 1000,
  };
}

export type VerifyMpTicketResult =
  | { valid: true; payload: MultiplayerTicketPayload }
  | {
      valid: false;
      reason: "missing_secret" | "malformed" | "bad_sig" | "expired";
    };

export function verifyMultiplayerTicket(
  token: string,
  nowSec = Math.floor(Date.now() / 1000),
  secretOverride?: string,
): VerifyMpTicketResult {
  const secret = resolveMultiplayerSecret(secretOverride);
  if (!secret) return { valid: false, reason: "missing_secret" };

  const parts = token.split(".");
  if (parts.length !== 3) return { valid: false, reason: "malformed" };
  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg || !payloadSeg || !sigSeg) {
    return { valid: false, reason: "malformed" };
  }

  const unsigned = `${headerSeg}.${payloadSeg}`;
  const expectedSig = signSegment(unsigned, secret);
  const providedBuf = Buffer.from(sigSeg, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: "bad_sig" };
  }

  try {
    const header = JSON.parse(
      Buffer.from(headerSeg, "base64url").toString("utf8"),
    ) as { alg?: string };
    if (header.alg !== "HS256") return { valid: false, reason: "malformed" };

    const parsed = JSON.parse(
      Buffer.from(payloadSeg, "base64url").toString("utf8"),
    ) as Partial<MultiplayerTicketPayload>;

    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.characterId !== "string" ||
      typeof parsed.name !== "string" ||
      (parsed.gender !== "male" && parsed.gender !== "female") ||
      typeof parsed.level !== "number" ||
      typeof parsed.weaponBonus !== "number" ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number" ||
      !parsed.cosmetics ||
      !parsed.consumables
    ) {
      return { valid: false, reason: "malformed" };
    }

    if (
      parsed.heroId !== undefined &&
      (typeof parsed.heroId !== "string" ||
        !(HERO_IDS as readonly string[]).includes(parsed.heroId))
    ) {
      return { valid: false, reason: "malformed" };
    }

    if (parsed.exp < nowSec || parsed.iat > nowSec + 15) {
      return { valid: false, reason: "expired" };
    }

    if (parsed.chat !== undefined) {
      const chat = parsed.chat as Partial<MultiplayerChatClaims>;
      if (
        !chat ||
        typeof chat !== "object" ||
        typeof chat.canGlobalChat !== "boolean" ||
        typeof chat.isModerator !== "boolean" ||
        typeof chat.isChatBanned !== "boolean" ||
        !(
          chat.mutedUntil === null ||
          (typeof chat.mutedUntil === "number" &&
            Number.isFinite(chat.mutedUntil))
        )
      ) {
        return { valid: false, reason: "malformed" };
      }
    }

    return { valid: true, payload: parsed as MultiplayerTicketPayload };
  } catch {
    return { valid: false, reason: "malformed" };
  }
}
