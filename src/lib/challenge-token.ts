import { createHmac, timingSafeEqual } from "node:crypto";
import type { JlptLevel, QuestionDifficulty } from "@/db/schema";

export interface ChallengeTokenPayload {
  characterId: string;
  questionId: string;
  jlptLevel: JlptLevel;
  difficulty: QuestionDifficulty;
  issuedAt: number;
  timeLimitMs: number;
}

const TOKEN_GRACE_MS = 30_000;
const DEV_FALLBACK_SECRET = "aruji-quest-dev-fallback-secret-change-in-env";

function resolveSecret(secretOverride?: string): string {
  return (
    secretOverride ?? process.env.BETTER_AUTH_SECRET ?? DEV_FALLBACK_SECRET
  );
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

export function createChallengeToken(
  payload: ChallengeTokenPayload,
  secretOverride?: string,
): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = sign(encodedPayload, resolveSecret(secretOverride));
  return `${encodedPayload}.${signature}`;
}

export type VerifyChallengeTokenResult =
  | {
      valid: true;
      payload: ChallengeTokenPayload;
      elapsedMs: number;
    }
  | {
      valid: false;
    };

export function verifyChallengeToken(
  token: string,
  expected: { characterId: string; questionId: string },
  nowMs = Date.now(),
  secretOverride?: string,
): VerifyChallengeTokenResult {
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false };

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return { valid: false };

  const expectedSig = sign(encodedPayload, resolveSecret(secretOverride));
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false };
  }

  try {
    const raw = Buffer.from(encodedPayload, "base64url").toString("utf8");
    const payload = JSON.parse(raw) as Partial<ChallengeTokenPayload>;

    if (
      typeof payload.characterId !== "string" ||
      typeof payload.questionId !== "string" ||
      typeof payload.jlptLevel !== "string" ||
      typeof payload.difficulty !== "string" ||
      typeof payload.issuedAt !== "number" ||
      typeof payload.timeLimitMs !== "number" ||
      !Number.isFinite(payload.issuedAt) ||
      !Number.isFinite(payload.timeLimitMs) ||
      payload.timeLimitMs <= 0
    ) {
      return { valid: false };
    }

    if (
      payload.characterId !== expected.characterId ||
      payload.questionId !== expected.questionId
    ) {
      return { valid: false };
    }

    const elapsedMs = nowMs - payload.issuedAt;
    if (
      elapsedMs < -5_000 ||
      elapsedMs > payload.timeLimitMs + TOKEN_GRACE_MS
    ) {
      return { valid: false };
    }

    return {
      valid: true,
      payload: payload as ChallengeTokenPayload,
      elapsedMs: Math.max(0, elapsedMs),
    };
  } catch {
    return { valid: false };
  }
}
