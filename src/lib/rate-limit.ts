import { createHash } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import type { NextResponse } from "next/server";
import { db, rateLimits } from "@/db";
import { apiError } from "./api-response";

export interface RateLimitPolicy {
  scope: string;
  limit: number;
  windowMs: number;
}

export const RATE_LIMIT_POLICIES = {
  authLoginIp: {
    scope: "auth:login:ip",
    limit: 20,
    windowMs: 15 * 60 * 1000,
  },
  authLoginEmail: {
    scope: "auth:login:email",
    limit: 10,
    windowMs: 15 * 60 * 1000,
  },
  authRegisterIp: {
    scope: "auth:register:ip",
    limit: 8,
    windowMs: 30 * 60 * 1000,
  },
  authForgotIp: {
    scope: "auth:forgot:ip",
    limit: 6,
    windowMs: 15 * 60 * 1000,
  },
  authForgotEmail: {
    scope: "auth:forgot:email",
    limit: 3,
    windowMs: 15 * 60 * 1000,
  },
  authResetIp: {
    scope: "auth:reset:ip",
    limit: 10,
    windowMs: 15 * 60 * 1000,
  },
  authSocialIp: {
    scope: "auth:social:ip",
    limit: 20,
    windowMs: 15 * 60 * 1000,
  },
  authPasswordChange: {
    scope: "auth:password-change",
    limit: 8,
    windowMs: 15 * 60 * 1000,
  },
  adventureQuestion: {
    scope: "adv:question",
    limit: 60,
    windowMs: 60 * 1000,
  },
  adventureAnswer: {
    scope: "adv:answer",
    limit: 60,
    windowMs: 60 * 1000,
  },
  adventureCheckpoint: {
    scope: "adv:checkpoint",
    limit: 20,
    windowMs: 60 * 1000,
  },
  adventureUseItem: {
    scope: "adv:use-item",
    limit: 30,
    windowMs: 60 * 1000,
  },
  adventureSkillChallenge: {
    scope: "adv:skill-challenge",
    limit: 30,
    windowMs: 60 * 1000,
  },
  adventureSkillResolve: {
    scope: "adv:skill-resolve",
    limit: 30,
    windowMs: 60 * 1000,
  },
  shopBuy: {
    scope: "shop:buy",
    limit: 30,
    windowMs: 60 * 1000,
  },
  mpTicket: {
    scope: "mp:ticket",
    limit: 20,
    windowMs: 60 * 1000,
  },
  chatBlocks: {
    scope: "chat:blocks",
    limit: 30,
    windowMs: 60 * 1000,
  },
  chatModerate: {
    scope: "chat:moderate",
    limit: 30,
    windowMs: 60 * 1000,
  },
  goalsUpdate: {
    scope: "goals:update",
    limit: 30,
    windowMs: 60 * 1000,
  },
  missionsClaim: {
    scope: "missions:claim",
    limit: 30,
    windowMs: 60 * 1000,
  },
  dojoBulkProgress: {
    scope: "dojo:progress-bulk",
    limit: 20,
    windowMs: 60 * 1000,
  },
} as const satisfies Record<string, RateLimitPolicy>;

/**
 * Alamat IP pemanggil untuk rate limit.
 * Membaca entri PALING KANAN `X-Forwarded-For` dikurangi jumlah proxy tepercaya
 * (`ARUJI_TRUSTED_PROXY_HOPS`, bawaan 1) agar klien tidak bisa memalsukan entri
 * paling kiri untuk lolos rate limit.
 */
export function getClientAddress(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string {
  const rawHops = env.ARUJI_TRUSTED_PROXY_HOPS;
  const parsedHops =
    rawHops !== undefined && rawHops.trim() !== ""
      ? Math.trunc(Number(rawHops))
      : 1;
  const hops = Number.isFinite(parsedHops) ? Math.max(0, parsedHops) : 1;
  if (hops === 0) return "unknown";

  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const chain = xff
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean);
    const picked = chain[chain.length - hops];
    if (picked) return picked;
  }

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

export function buildRateLimitKey(scope: string, subject: string): string {
  const normalized = subject.trim().toLowerCase() || "unknown";
  const digest = createHash("sha256")
    .update(`${scope}:${normalized}`)
    .digest("hex")
    .slice(0, 32);
  return `${scope}:${digest}`;
}

export interface ConsumeRateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  retryAfterSec: number;
}

/**
 * Menyimpan & menghitung rate limit secara atomik dalam 1 query SQL
 * (`INSERT ... ON CONFLICT DO UPDATE ... RETURNING`) sehingga bebas race condition
 * di Vercel serverless maupun SQLite standalone.
 */
export async function consumeRateLimit(params: {
  policy: RateLimitPolicy;
  subject: string;
  nowMs?: number;
}): Promise<ConsumeRateLimitResult> {
  const nowMs = params.nowMs ?? Date.now();
  const { policy } = params;
  const key = buildRateLimitKey(policy.scope, params.subject);
  const nextResetAt = nowMs + policy.windowMs;

  const [row] = await db
    .insert(rateLimits)
    .values({
      key,
      count: 1,
      resetAt: nextResetAt,
      updatedAt: nowMs,
    })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.resetAt} <= ${nowMs} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        resetAt: sql`CASE WHEN ${rateLimits.resetAt} <= ${nowMs} THEN ${nextResetAt} ELSE ${rateLimits.resetAt} END`,
        updatedAt: nowMs,
      },
    })
    .returning({
      count: rateLimits.count,
      resetAt: rateLimits.resetAt,
    });

  // Pembersihan oportunistik baris kedaluwarsa (hemat kuota & jaga tabel ramping)
  if (Math.random() < 0.02) {
    void db
      .delete(rateLimits)
      .where(lt(rateLimits.resetAt, nowMs - 3_600_000))
      .catch((err) => {
        console.error(
          "[rate-limit] gagal membersihkan entri kedaluwarsa:",
          err,
        );
      });
  }

  const count = row?.count ?? 1;
  const resetAt = row?.resetAt ?? nextResetAt;
  const allowed = count <= policy.limit;
  const remaining = Math.max(0, policy.limit - count);
  const retryAfterSec = Math.max(1, Math.ceil((resetAt - nowMs) / 1000));

  return { allowed, count, remaining, retryAfterSec };
}

/**
 * Pola T-25: saat login berhasil, kuota IP hanya dikurangi 1 (bukan di-reset ke 0)
 * sehingga satu akun sah tidak dapat dipakai menyetel ulang kuota IP untuk menyemprot akun lain.
 */
export async function relaxRateLimitByOne(
  policy: RateLimitPolicy,
  subject: string,
  nowMs = Date.now(),
): Promise<void> {
  const key = buildRateLimitKey(policy.scope, subject);
  await db
    .update(rateLimits)
    .set({
      count: sql`MAX(0, ${rateLimits.count} - 1)`,
      updatedAt: nowMs,
    })
    .where(and(eq(rateLimits.key, key), gt(rateLimits.resetAt, nowMs)));
}

export async function enforceRateLimit(params: {
  policy: RateLimitPolicy;
  subject: string;
  message?: string;
  nowMs?: number;
}): Promise<NextResponse | null> {
  const res = await consumeRateLimit({
    policy: params.policy,
    subject: params.subject,
    nowMs: params.nowMs,
  });

  if (!res.allowed) {
    return apiError(
      429,
      "RATE_LIMITED",
      params.message ??
        `Terlalu banyak permintaan. Coba lagi dalam ${res.retryAfterSec} detik.`,
      { "Retry-After": String(res.retryAfterSec) },
    );
  }
  return null;
}
