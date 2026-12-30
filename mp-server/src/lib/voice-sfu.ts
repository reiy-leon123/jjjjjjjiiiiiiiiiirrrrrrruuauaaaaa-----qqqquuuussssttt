import type { Env, VoiceIceServer } from "../types";

export const DEFAULT_SFU_BASE_URL = "https://rtc.live.cloudflare.com/v1";
export const DEFAULT_SFU_TIMEOUT_MS = 8_000;

export interface VoiceSfuConfig {
  appId: string;
  apiToken: string;
  turnKeyId: string;
  turnApiToken: string;
}

export interface SfuRequestOptions {
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface SfuSessionDescription {
  type: "offer" | "answer" | "pranswer" | "rollback";
  sdp: string;
}

export interface SfuTrackDescriptor {
  location: "local" | "remote";
  mid?: string;
  trackName?: string;
  sessionId?: string;
}

export interface AddSfuTracksRequest {
  sessionDescription?: SfuSessionDescription;
  tracks: SfuTrackDescriptor[];
}

export interface SfuTrackResponseItem {
  location?: "local" | "remote";
  mid?: string;
  trackName?: string;
  sessionId?: string;
  errorCode?: string;
  errorDescription?: string;
}

export interface AddSfuTracksResponse {
  requiresImmediateRenegotiation: boolean;
  sessionDescription?: SfuSessionDescription;
  tracks: SfuTrackResponseItem[];
}

export interface CloseSfuTracksRequest {
  tracks: Array<{ mid: string }>;
  force: boolean;
  sessionDescription?: SfuSessionDescription;
}

export interface CloseSfuTracksResponse {
  requiresImmediateRenegotiation: boolean;
  sessionDescription?: SfuSessionDescription;
  tracks: SfuTrackResponseItem[];
}

export type SfuResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number;
      code: "TIMEOUT" | "NETWORK" | "UPSTREAM_ERROR" | "INVALID_RESPONSE";
      message: string;
      upstreamErrorCode?: string;
      upstreamErrorDescription?: string;
    };

export interface KeyedSerialQueue {
  enqueue<T>(key: string, task: () => Promise<T>): Promise<T>;
  delete(key: string): void;
}

/**
 * Fail-closed: seluruh 4 kredensial Cloudflare Realtime SFU & TURN wajib terisi.
 * Tidak pernah memakai fallback hardcoded.
 */
export function resolveVoiceSfuConfig(
  env: Pick<
    Env,
    | "CF_REALTIME_APP_ID"
    | "CF_REALTIME_API_TOKEN"
    | "CF_TURN_KEY_ID"
    | "CF_TURN_API_TOKEN"
  >,
): VoiceSfuConfig | null {
  const appId = (env.CF_REALTIME_APP_ID ?? "").trim();
  const apiToken = (env.CF_REALTIME_API_TOKEN ?? "").trim();
  const turnKeyId = (env.CF_TURN_KEY_ID ?? "").trim();
  const turnApiToken = (env.CF_TURN_API_TOKEN ?? "").trim();

  if (!appId || !apiToken || !turnKeyId || !turnApiToken) {
    return null;
  }

  return { appId, apiToken, turnKeyId, turnApiToken };
}

export function isVoiceConfigured(
  env: Pick<
    Env,
    | "CF_REALTIME_APP_ID"
    | "CF_REALTIME_API_TOKEN"
    | "CF_TURN_KEY_ID"
    | "CF_TURN_API_TOKEN"
  >,
): boolean {
  return resolveVoiceSfuConfig(env) !== null;
}

export function buildVoiceTrackName(
  roomCode: string,
  characterId: string,
  generation?: number,
): string {
  if (generation !== undefined && generation > 1) {
    return `voice-${roomCode}-${characterId}-${Math.floor(generation)}`;
  }
  return `voice-${roomCode}-${characterId}`;
}

/**
 * Serialisasi mutasi per `sessionId` agar tidak terjadi race condition SDP
 * pada Cloudflare Realtime SFU (`tracks/new`, `renegotiate`, `tracks/close`).
 */
export function createKeyedSerialQueue(): KeyedSerialQueue {
  const tails = new Map<string, Promise<void>>();

  return {
    enqueue<T>(key: string, task: () => Promise<T>): Promise<T> {
      const prev = tails.get(key) ?? Promise.resolve();
      const run = prev.then(task, task);
      const nextTail = run.then(
        () => undefined,
        () => undefined,
      );
      tails.set(key, nextTail);

      void nextTail.then(() => {
        if (tails.get(key) === nextTail) {
          tails.delete(key);
        }
      });

      return run;
    },
    delete(key: string): void {
      tails.delete(key);
    },
  };
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function normalizeBaseUrl(raw?: string): string {
  return (raw ?? DEFAULT_SFU_BASE_URL).replace(/\/+$/, "");
}

function normalizeIceServerItem(raw: unknown): VoiceIceServer | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  const urlsRaw = candidate.urls;

  let urls: string | string[] | null = null;
  if (typeof urlsRaw === "string" && urlsRaw.trim().length > 0) {
    urls = urlsRaw.trim();
  } else if (Array.isArray(urlsRaw)) {
    const clean = urlsRaw
      .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
      .map((u) => u.trim());
    if (clean.length > 0) {
      urls = clean;
    }
  }

  if (!urls) return null;

  const item: VoiceIceServer = { urls };
  if (typeof candidate.username === "string" && candidate.username.length > 0) {
    item.username = candidate.username;
  }
  if (
    typeof candidate.credential === "string" &&
    candidate.credential.length > 0
  ) {
    item.credential = candidate.credential;
  }
  return item;
}

async function requestSfuJson(
  url: string,
  method: "POST" | "PUT",
  bearerToken: string,
  body: unknown | undefined,
  opts?: SfuRequestOptions,
): Promise<SfuResult<Record<string, unknown>>> {
  const fetchFn = opts?.fetchImpl ?? fetch;
  const timeoutMs = clampInt(
    opts?.timeoutMs ?? DEFAULT_SFU_TIMEOUT_MS,
    500,
    30_000,
  );
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${bearerToken}`,
  };
  const init: RequestInit = {
    method,
    headers,
    signal: controller.signal,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  try {
    const res = await fetchFn(url, init);
    if (!res.ok) {
      const errText = await res.text().catch(() => {
        // Kegagalan membaca body error upstream tetap ditangani lewat status HTTP
        return "";
      });
      let upstreamErrorCode: string | undefined;
      let upstreamErrorDescription: string | undefined;
      if (errText.trim().length > 0) {
        try {
          const parsedErr = JSON.parse(errText) as Record<string, unknown>;
          if (
            typeof parsedErr.errorCode === "string" &&
            /^[a-zA-Z0-9_.-]{1,64}$/.test(parsedErr.errorCode)
          ) {
            upstreamErrorCode = parsedErr.errorCode;
          }
          if (typeof parsedErr.errorDescription === "string") {
            const cleaned = parsedErr.errorDescription.trim().slice(0, 200);
            if (cleaned.length > 0 && !cleaned.includes(bearerToken)) {
              upstreamErrorDescription = cleaned;
            }
          }
        } catch {
          // Body error upstream bukan JSON; abaikan isi mentah demi keamanan
        }
      }
      return {
        ok: false,
        status: res.status,
        code: "UPSTREAM_ERROR",
        message: `Layanan Cloudflare Realtime menolak permintaan (HTTP ${res.status}).`,
        upstreamErrorCode,
        upstreamErrorDescription,
      };
    }

    const rawText = await res.text();
    if (!rawText.trim()) {
      return { ok: true, data: {} };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return {
        ok: false,
        status: res.status,
        code: "INVALID_RESPONSE",
        message: "Respons JSON dari Cloudflare Realtime tidak valid.",
      };
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        status: res.status,
        code: "INVALID_RESPONSE",
        message: "Format objek respons Cloudflare Realtime tidak sesuai.",
      };
    }

    return { ok: true, data: parsed as Record<string, unknown> };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" ||
        err.message.toLowerCase().includes("abort"));
    if (isAbort) {
      return {
        ok: false,
        status: 504,
        code: "TIMEOUT",
        message: "Permintaan ke layanan voice melewati batas waktu.",
      };
    }
    return {
      ok: false,
      status: 502,
      code: "NETWORK",
      message: "Tidak dapat terhubung ke layanan Cloudflare Realtime.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function generateIceServers(
  config: VoiceSfuConfig,
  params?: { ttl?: number; customIdentifier?: string },
  opts?: SfuRequestOptions,
): Promise<SfuResult<{ iceServers: VoiceIceServer[] }>> {
  const baseUrl = normalizeBaseUrl(opts?.baseUrl);
  const url = `${baseUrl}/turn/keys/${encodeURIComponent(config.turnKeyId)}/credentials/generate-ice-servers`;
  const payload: { ttl: number; customIdentifier?: string } = {
    ttl: clampInt(params?.ttl ?? 3600, 60, 86_400),
  };
  if (params?.customIdentifier && params.customIdentifier.trim().length > 0) {
    payload.customIdentifier = params.customIdentifier.trim();
  }

  const res = await requestSfuJson(
    url,
    "POST",
    config.turnApiToken,
    payload,
    opts,
  );
  if (!res.ok) return res;

  const rawIce = res.data.iceServers;
  const rawList = Array.isArray(rawIce)
    ? rawIce
    : rawIce !== undefined
      ? [rawIce]
      : [];
  const iceServers = rawList
    .map(normalizeIceServerItem)
    .filter((item): item is VoiceIceServer => item !== null);

  if (iceServers.length === 0) {
    return {
      ok: false,
      status: 502,
      code: "INVALID_RESPONSE",
      message: "Server TURN tidak mengembalikan daftar iceServers yang valid.",
    };
  }

  return { ok: true, data: { iceServers } };
}

export async function createSfuSession(
  config: VoiceSfuConfig,
  opts?: SfuRequestOptions,
): Promise<SfuResult<{ sessionId: string }>> {
  const baseUrl = normalizeBaseUrl(opts?.baseUrl);
  const url = `${baseUrl}/apps/${encodeURIComponent(config.appId)}/sessions/new`;
  const res = await requestSfuJson(
    url,
    "POST",
    config.apiToken,
    undefined,
    opts,
  );
  if (!res.ok) return res;

  const sessionId =
    typeof res.data.sessionId === "string" ? res.data.sessionId.trim() : "";
  if (!sessionId) {
    return {
      ok: false,
      status: 502,
      code: "INVALID_RESPONSE",
      message: "Server SFU tidak mengembalikan sessionId yang valid.",
    };
  }

  return { ok: true, data: { sessionId } };
}

export async function addSfuTracks(
  config: VoiceSfuConfig,
  sessionId: string,
  payload: AddSfuTracksRequest,
  opts?: SfuRequestOptions,
): Promise<SfuResult<AddSfuTracksResponse>> {
  const baseUrl = normalizeBaseUrl(opts?.baseUrl);
  const url = `${baseUrl}/apps/${encodeURIComponent(config.appId)}/sessions/${encodeURIComponent(sessionId)}/tracks/new`;
  const res = await requestSfuJson(url, "POST", config.apiToken, payload, opts);
  if (!res.ok) return res;

  return {
    ok: true,
    data: {
      requiresImmediateRenegotiation: Boolean(
        res.data.requiresImmediateRenegotiation,
      ),
      sessionDescription: res.data.sessionDescription as
        | SfuSessionDescription
        | undefined,
      tracks: Array.isArray(res.data.tracks)
        ? (res.data.tracks as SfuTrackResponseItem[])
        : [],
    },
  };
}

export async function renegotiateSfuSession(
  config: VoiceSfuConfig,
  sessionId: string,
  sessionDescription: SfuSessionDescription,
  opts?: SfuRequestOptions,
): Promise<SfuResult<{ ok: true }>> {
  const baseUrl = normalizeBaseUrl(opts?.baseUrl);
  const url = `${baseUrl}/apps/${encodeURIComponent(config.appId)}/sessions/${encodeURIComponent(sessionId)}/renegotiate`;
  const res = await requestSfuJson(
    url,
    "PUT",
    config.apiToken,
    { sessionDescription },
    opts,
  );
  if (!res.ok) return res;
  return { ok: true, data: { ok: true } };
}

export async function closeSfuTracks(
  config: VoiceSfuConfig,
  sessionId: string,
  payload: CloseSfuTracksRequest,
  opts?: SfuRequestOptions,
): Promise<SfuResult<CloseSfuTracksResponse>> {
  const baseUrl = normalizeBaseUrl(opts?.baseUrl);
  const url = `${baseUrl}/apps/${encodeURIComponent(config.appId)}/sessions/${encodeURIComponent(sessionId)}/tracks/close`;
  const body: CloseSfuTracksRequest = {
    tracks: payload.tracks,
    force: payload.force,
  };
  if (payload.sessionDescription) {
    body.sessionDescription = payload.sessionDescription;
  }

  const res = await requestSfuJson(url, "PUT", config.apiToken, body, opts);
  if (!res.ok) return res;

  return {
    ok: true,
    data: {
      requiresImmediateRenegotiation: Boolean(
        res.data.requiresImmediateRenegotiation,
      ),
      sessionDescription: res.data.sessionDescription as
        | SfuSessionDescription
        | undefined,
      tracks: Array.isArray(res.data.tracks)
        ? (res.data.tracks as SfuTrackResponseItem[])
        : [],
    },
  };
}
