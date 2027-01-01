import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type {
  JlptLevel,
  QuestionDifficulty,
  QuestionFormat,
  SrsSourceType,
  StudyMode,
} from "@/db/schema";

export interface SealedAnswerData {
  format: QuestionFormat;
  answerIndex?: number;
  expectedTokens?: string[];
  answerText: string;
  explanation: string;
  sourceType: SrsSourceType;
  sourceId: string;
  cardKey: string;
  direction: StudyMode;
  lessonId: string | null;
  furiganaHint?: string;
}

export interface ChallengeTokenPayload {
  challengeId?: string;
  characterId: string;
  questionId: string;
  jlptLevel: JlptLevel;
  difficulty: QuestionDifficulty;
  issuedAt: number;
  timeLimitMs: number;
  sealedAnswer?: string;
}

const TOKEN_GRACE_MS = 35_000;
const MIN_PRODUCTION_SECRET_LENGTH = 32;
const DEV_FALLBACK_SECRET = "aruji-quest-dev-fallback-secret-change-in-env";

export function resolveChallengeSecret(
  secretOverride?: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const direct = (secretOverride ?? env.BETTER_AUTH_SECRET ?? "").trim();
  if (direct.length > 0) {
    if (
      env.NODE_ENV === "production" &&
      !secretOverride &&
      direct.length < MIN_PRODUCTION_SECRET_LENGTH
    ) {
      throw new Error(
        "BETTER_AUTH_SECRET pada produksi wajib minimal 32 karakter.",
      );
    }
    return direct;
  }
  if (env.NODE_ENV === "production") {
    throw new Error(
      "BETTER_AUTH_SECRET wajib dikonfigurasi di lingkungan produksi.",
    );
  }
  return DEV_FALLBACK_SECRET;
}

function resolveSecret(secretOverride?: string): string {
  return resolveChallengeSecret(secretOverride);
}

function deriveAesKey(secret: string): Buffer {
  return createHash("sha256").update(`aruji-quest-aes-v1:${secret}`).digest();
}

export function sealAnswerData(
  data: SealedAnswerData,
  secretOverride?: string,
): string {
  const key = deriveAesKey(resolveSecret(secretOverride));
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function unsealAnswerData(
  sealed: string,
  secretOverride?: string,
): SealedAnswerData | null {
  try {
    const raw = Buffer.from(sealed, "base64url");
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const key = deriveAesKey(resolveSecret(secretOverride));
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    const parsed = JSON.parse(
      decrypted.toString("utf8"),
    ) as Partial<SealedAnswerData>;
    if (
      (parsed.format !== "mcq" && parsed.format !== "sentence_builder") ||
      typeof parsed.answerText !== "string" ||
      typeof parsed.explanation !== "string" ||
      (parsed.sourceType !== "question" && parsed.sourceType !== "lesson") ||
      typeof parsed.sourceId !== "string" ||
      typeof parsed.cardKey !== "string" ||
      typeof parsed.direction !== "string"
    ) {
      return null;
    }
    return parsed as SealedAnswerData;
  } catch {
    return null;
  }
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
      (payload.challengeId !== undefined &&
        (typeof payload.challengeId !== "string" ||
          payload.challengeId.length < 8 ||
          payload.challengeId.length > 80)) ||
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

export type SkillChallengeTokenKind = "skill_writing" | "skill_mcq";

export interface SkillChallengeTokenPayload {
  kind: SkillChallengeTokenKind;
  challengeId: string;
  characterId: string;
  jlptLevel: JlptLevel;
  lessonId: string;
  strokeCount?: number;
  issuedAt: number;
  timeLimitMs: number;
  sealedAnswer?: string;
}

const SKILL_TOKEN_GRACE_MS = 30_000;

export function createSkillChallengeToken(
  payload: SkillChallengeTokenPayload,
  secretOverride?: string,
): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = sign(encodedPayload, resolveSecret(secretOverride));
  return `${encodedPayload}.${signature}`;
}

export type VerifySkillChallengeTokenResult =
  | {
      valid: true;
      payload: SkillChallengeTokenPayload;
      elapsedMs: number;
    }
  | {
      valid: false;
    };

export function verifySkillChallengeToken(
  token: string,
  expected: {
    characterId: string;
    jlptLevel: JlptLevel;
    kind: SkillChallengeTokenKind;
  },
  nowMs = Date.now(),
  secretOverride?: string,
): VerifySkillChallengeTokenResult {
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
    const payload = JSON.parse(raw) as Partial<SkillChallengeTokenPayload>;

    if (
      (payload.kind !== "skill_writing" && payload.kind !== "skill_mcq") ||
      payload.kind !== expected.kind ||
      typeof payload.challengeId !== "string" ||
      !payload.challengeId.startsWith("skill:") ||
      payload.challengeId.length < 12 ||
      payload.challengeId.length > 80 ||
      payload.characterId !== expected.characterId ||
      payload.jlptLevel !== expected.jlptLevel ||
      typeof payload.lessonId !== "string" ||
      payload.lessonId.length < 1 ||
      payload.lessonId.length > 64 ||
      typeof payload.issuedAt !== "number" ||
      !Number.isFinite(payload.issuedAt) ||
      typeof payload.timeLimitMs !== "number" ||
      !Number.isFinite(payload.timeLimitMs) ||
      payload.timeLimitMs <= 0
    ) {
      return { valid: false };
    }

    const elapsedMs = nowMs - payload.issuedAt;
    if (
      elapsedMs < -5_000 ||
      elapsedMs > payload.timeLimitMs + SKILL_TOKEN_GRACE_MS
    ) {
      return { valid: false };
    }

    return {
      valid: true,
      payload: payload as SkillChallengeTokenPayload,
      elapsedMs: Math.max(0, elapsedMs),
    };
  } catch {
    return { valid: false };
  }
}
