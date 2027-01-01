import { audioEngine, type SpeechFeedback } from "./audio";

export interface VoiceIceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface VoiceParticipantView {
  characterId: string;
  joined: boolean;
  publishing: boolean;
  mutedByHost: boolean;
  canSpeak: boolean;
  trackId: string | null;
}

export type VoiceForcedMuteReason =
  | "host_muted"
  | "chat_banned"
  | "chat_muted"
  | "public_coop_gate"
  | "kicked"
  | "afk_timeout"
  | "monthly_cap_reached";

export type VoiceClientMessage =
  | { type: "VOICE_JOIN" }
  | { type: "VOICE_LEAVE" }
  | { type: "VOICE_PUBLISH_OFFER"; sdp: string; mid: string }
  | { type: "VOICE_UNPUBLISH" }
  | { type: "VOICE_PULL_TRACKS"; targetCharacterIds: string[] }
  | { type: "VOICE_RENEGOTIATE_ANSWER"; sdp: string }
  | { type: "VOICE_BLOCK_SYNC" };

export type VoiceServerMessage =
  | {
      type: "VOICE_JOINED";
      iceServers: VoiceIceServer[];
      canSpeak: boolean;
      speakBlockedReason: string | null;
      speakBlockedMessage: string | null;
      participants: VoiceParticipantView[];
    }
  | {
      type: "VOICE_SDP_ANSWER";
      sdp: string;
      requiresImmediateRenegotiation: boolean;
      mid?: string;
      trackId?: string;
    }
  | {
      type: "VOICE_SDP_OFFER";
      sdp: string;
      requiresImmediateRenegotiation: boolean;
      pulledTracks: Array<{
        characterId: string;
        mid: string;
        trackId: string;
      }>;
    }
  | {
      type: "VOICE_STATE_UPDATE";
      voiceEnabled: boolean;
      voiceCapReached: boolean;
      participants: VoiceParticipantView[];
    }
  | {
      type: "VOICE_FORCED_MUTE";
      reason: VoiceForcedMuteReason;
      message: string;
    }
  | {
      type: "VOICE_ERROR";
      code?: string;
      message: string;
      retryAfterMs?: number;
    };

const VOICE_SERVER_MESSAGE_TYPES = new Set<VoiceServerMessage["type"]>([
  "VOICE_JOINED",
  "VOICE_SDP_ANSWER",
  "VOICE_SDP_OFFER",
  "VOICE_STATE_UPDATE",
  "VOICE_FORCED_MUTE",
  "VOICE_ERROR",
]);

export function isVoiceServerMessage(msg: {
  type?: unknown;
}): msg is VoiceServerMessage {
  return (
    typeof msg.type === "string" &&
    VOICE_SERVER_MESSAGE_TYPES.has(msg.type as VoiceServerMessage["type"])
  );
}

export type VoiceConnectionStatus =
  "idle" | "joining" | "connected" | "reconnecting" | "error";

export type VoiceSignalQuality = "unknown" | "good" | "fair" | "poor";

export interface VoiceClientSnapshot {
  status: VoiceConnectionStatus;
  voiceEnabled: boolean;
  voiceCapReached: boolean;
  canSpeak: boolean;
  speakBlockedReason: string | null;
  speakBlockedMessage: string | null;
  muted: boolean;
  pttActive: boolean;
  publishing: boolean;
  deafened: boolean;
  signalQuality: VoiceSignalQuality;
  participants: VoiceParticipantView[];
  speakingCharacterIds: string[];
  peerVolumes: Record<string, number>;
  peerLocalMutes: Record<string, boolean>;
  forcedMuteReason: VoiceForcedMuteReason | null;
  notice: string | null;
  error: string | null;
  errorCode: string | null;
  reconnectAttempt: number;
}

export interface VoiceAudioDuckingBridge {
  setVoiceDucking: (active: boolean) => void;
  subscribeSpeechFeedback: (
    listener: (feedback: SpeechFeedback) => void,
  ) => () => void;
}

export interface VoiceClientOptions {
  localCharacterId: string;
  send: (msg: VoiceClientMessage) => void;
  audioDucking?: VoiceAudioDuckingBridge;
  createPeerConnection?: (config: RTCConfiguration) => RTCPeerConnection;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  createAudioContext?: () => AudioContext | null;
  attachHiddenAudioElement?: (
    stream: MediaStream,
    muted?: boolean,
  ) => () => void;
  pttReleaseGraceMs?: number;
  micMuteInterruptGraceMs?: number;
  listeningDuckFailsafeMs?: number;
  iceDisconnectedGraceMs?: number;
  speakingPollIntervalMs?: number;
  statsPollIntervalMs?: number;
  now?: () => number;
}

export const MAX_VOICE_BITRATE_BPS = 24_000;
export const MIC_MUTE_INTERRUPT_GRACE_MS = 10_000;
const MIC_TEMP_PAUSED_NOTICE = "Mikrofon dijeda sementara oleh perangkat...";
export const VOICE_PEER_VOLUME_MIN = 0;
export const VOICE_PEER_VOLUME_MAX = 150;
export const VOICE_PEER_VOLUME_DEFAULT = 100;
export const LISTENING_VOICE_DUCK_GAIN = 0.2;
export const LISTENING_DUCK_RAMP_SEC = 0.12;
export const LISTENING_DUCK_FAILSAFE_MS = 8_000;
export const SPEAKING_POLL_INTERVAL_MS = 100;
export const SPEAKING_RMS_THRESHOLD = 0.025;
export const SPEAKING_HOLD_MS = 250;
export const STATS_POLL_INTERVAL_MS = 3_000;
export const ICE_DISCONNECTED_GRACE_MS = 4_000;
export const MAX_VOICE_RECONNECT_ATTEMPTS = 3;
export const PTT_RELEASE_GRACE_MS = 4_000;

const MIN_OPUS_BITRATE_BPS = 6_000;
const MAX_OPUS_BITRATE_BPS = 64_000;
const ANALYSER_FFT_SIZE = 256;

const LIMITER_THRESHOLD_DB = -12;
const LIMITER_KNEE_DB = 6;
const LIMITER_RATIO = 12;
const LIMITER_ATTACK_SEC = 0.002;
const LIMITER_RELEASE_SEC = 0.15;

const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: {
    channelCount: 1,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
  video: false,
};

const TERMINATING_FORCED_MUTE_REASONS = new Set<VoiceForcedMuteReason>([
  "kicked",
  "afk_timeout",
  "monthly_cap_reached",
]);

export function clampPeerVolume(percent: number): number {
  if (!Number.isFinite(percent)) return VOICE_PEER_VOLUME_DEFAULT;
  return Math.max(
    VOICE_PEER_VOLUME_MIN,
    Math.min(VOICE_PEER_VOLUME_MAX, Math.round(percent)),
  );
}

export function peerVolumePercentToGain(percent: number): number {
  return clampPeerVolume(percent) / 100;
}

export function computeReconnectDelayMs(attempt: number): number {
  if (attempt <= 1) return 2_000;
  if (attempt === 2) return 5_000;
  return 10_000;
}

export function classifySignalQuality(stats: {
  rttMs?: number | null;
  packetLossRatio?: number | null;
  jitterMs?: number | null;
}): VoiceSignalQuality {
  const rttMs =
    typeof stats.rttMs === "number" && Number.isFinite(stats.rttMs)
      ? stats.rttMs
      : null;
  const packetLossRatio =
    typeof stats.packetLossRatio === "number" &&
    Number.isFinite(stats.packetLossRatio)
      ? stats.packetLossRatio
      : null;
  const jitterMs =
    typeof stats.jitterMs === "number" && Number.isFinite(stats.jitterMs)
      ? stats.jitterMs
      : null;

  if (rttMs === null && packetLossRatio === null && jitterMs === null) {
    return "unknown";
  }

  if (
    (rttMs ?? 0) >= 300 ||
    (packetLossRatio ?? 0) >= 0.08 ||
    (jitterMs ?? 0) >= 50
  ) {
    return "poor";
  }

  if (
    (rttMs ?? 0) >= 150 ||
    (packetLossRatio ?? 0) >= 0.03 ||
    (jitterMs ?? 0) >= 25
  ) {
    return "fair";
  }

  return "good";
}

export function mungeOpusSdp(
  sdp: string,
  opts?: {
    maxBitrateBps?: number;
    useDtx?: boolean;
    useInbandFec?: boolean;
  },
): string {
  if (!sdp) return sdp;
  const rtpmapMatch = /^a=rtpmap:(\d+)\s+opus\/48000(?:\/2)?/im.exec(sdp);
  if (!rtpmapMatch?.[1]) return sdp;

  const pt = rtpmapMatch[1];
  const rawBitrate = opts?.maxBitrateBps ?? MAX_VOICE_BITRATE_BPS;
  const clampedBitrate = Number.isFinite(rawBitrate)
    ? Math.max(
        MIN_OPUS_BITRATE_BPS,
        Math.min(MAX_OPUS_BITRATE_BPS, Math.round(rawBitrate)),
      )
    : MAX_VOICE_BITRATE_BPS;
  const useDtx = opts?.useDtx !== false;
  const useInbandFec = opts?.useInbandFec !== false;

  const eol = sdp.includes("\r\n") ? "\r\n" : "\n";
  const lines = sdp.split(/\r?\n/);
  const fmtpPrefix = `a=fmtp:${pt} `;
  const fmtpIndex = lines.findIndex((line) => line.startsWith(fmtpPrefix));

  const paramEntries = new Map<string, string>();
  if (fmtpIndex >= 0) {
    const existingParams = lines[fmtpIndex]?.slice(fmtpPrefix.length) ?? "";
    for (const part of existingParams.split(";")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) {
        paramEntries.set(trimmed, "");
      } else {
        paramEntries.set(
          trimmed.slice(0, eqIdx).trim(),
          trimmed.slice(eqIdx + 1).trim(),
        );
      }
    }
  }

  paramEntries.set("maxaveragebitrate", String(clampedBitrate));
  paramEntries.set("usedtx", useDtx ? "1" : "0");
  paramEntries.set("useinbandfec", useInbandFec ? "1" : "0");
  paramEntries.set("stereo", "0");
  paramEntries.set("sprop-stereo", "0");

  const mergedParams = Array.from(paramEntries.entries())
    .map(([key, value]) => (value === "" ? key : `${key}=${value}`))
    .join(";");
  const nextFmtpLine = `${fmtpPrefix}${mergedParams}`;

  if (fmtpIndex >= 0) {
    lines[fmtpIndex] = nextFmtpLine;
  } else {
    const rtpmapIndex = lines.findIndex((line) =>
      new RegExp(`^a=rtpmap:${pt}\\s+opus/48000(?:/2)?`, "i").test(line),
    );
    if (rtpmapIndex >= 0) {
      lines.splice(rtpmapIndex + 1, 0, nextFmtpLine);
    }
  }

  return lines.join(eol);
}

interface RemotePeerAudioChain {
  characterId: string;
  trackId: string;
  track: MediaStreamTrack;
  stream: MediaStream;
  source: MediaStreamAudioSourceNode | null;
  compressor: DynamicsCompressorNode | null;
  gainNode: GainNode | null;
  analyser: AnalyserNode | null;
  cleanupHiddenAudio: () => void;
}

interface LocalAnalyserChain {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
}

function defaultCreatePeerConnection(
  config: RTCConfiguration,
): RTCPeerConnection {
  return new RTCPeerConnection(config);
}

function defaultGetUserMedia(
  constraints: MediaStreamConstraints,
): Promise<MediaStream> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    return Promise.reject(new Error("Mikrofon tidak didukung di browser ini."));
  }
  return navigator.mediaDevices.getUserMedia(constraints);
}

function defaultCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  try {
    return new Ctx();
  } catch {
    // Browser tidak mengizinkan pembuatan AudioContext saat ini
    return null;
  }
}

function defaultAttachHiddenAudioElement(
  stream: MediaStream,
  muted = true,
): () => void {
  if (typeof document === "undefined") return () => {};
  try {
    const audioEl = document.createElement("audio");
    audioEl.autoplay = true;
    audioEl.muted = muted;
    audioEl.setAttribute("playsinline", "true");
    audioEl.style.display = "none";
    audioEl.srcObject = stream;
    document.body?.appendChild(audioEl);
    const playPromise = audioEl.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Chromium kadang menolak autoplay elemen bisu sebelum gestur user pertama
      });
    }
    return () => {
      try {
        audioEl.pause();
        audioEl.srcObject = null;
        audioEl.remove();
      } catch {
        // Elemen audio mungkin sudah dilepas saat teardown sesi
      }
    };
  } catch {
    // Fallback aman bila lingkungan tidak mendukung elemen audio HTML
    return () => {};
  }
}

function safeDisconnect(node: { disconnect?: () => void } | null): void {
  if (!node || typeof node.disconnect !== "function") return;
  try {
    node.disconnect();
  } catch {
    // Node Web Audio mungkin sudah terputus lebih dulu saat cleanup
  }
}

function stringArraysEqual(
  a: readonly string[],
  b: readonly string[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function computeTimeDomainRms(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const centered = ((samples[i] ?? 128) - 128) / 128;
    sumSq += centered * centered;
  }
  return Math.sqrt(sumSq / samples.length);
}

export class VoiceClient {
  private readonly localCharacterId: string;
  private readonly send: (msg: VoiceClientMessage) => void;
  private readonly audioDucking: VoiceAudioDuckingBridge;
  private readonly createPeerConnectionFn: (
    config: RTCConfiguration,
  ) => RTCPeerConnection;
  private readonly getUserMediaFn: (
    constraints: MediaStreamConstraints,
  ) => Promise<MediaStream>;
  private readonly createAudioContextFn: () => AudioContext | null;
  private readonly attachHiddenAudioElementFn: (
    stream: MediaStream,
    muted?: boolean,
  ) => () => void;
  private readonly pttReleaseGraceMs: number;
  private readonly micMuteInterruptGraceMs: number;
  private readonly listeningDuckFailsafeMs: number;
  private readonly iceDisconnectedGraceMs: number;
  private readonly speakingPollIntervalMs: number;
  private readonly statsPollIntervalMs: number;
  private readonly now: () => number;

  private readonly listeners = new Set<
    (snapshot: VoiceClientSnapshot) => void
  >();

  private snapshot: VoiceClientSnapshot = {
    status: "idle",
    voiceEnabled: false,
    voiceCapReached: false,
    canSpeak: true,
    speakBlockedReason: null,
    speakBlockedMessage: null,
    muted: true,
    pttActive: false,
    publishing: false,
    deafened: false,
    signalQuality: "unknown",
    participants: [],
    speakingCharacterIds: [],
    peerVolumes: {},
    peerLocalMutes: {},
    forcedMuteReason: null,
    notice: null,
    error: null,
    errorCode: null,
    reconnectAttempt: 0,
  };

  private pc: RTCPeerConnection | null = null;
  private sdpQueue: Promise<void> = Promise.resolve();
  private sessionEpoch = 0;

  private audioCtx: AudioContext | null = null;
  private masterVoiceGain: GainNode | null = null;
  private listeningDuckActive = false;
  private listeningDuckTimer: ReturnType<typeof setTimeout> | null = null;
  private unsubscribeSpeechFeedback: (() => void) | null = null;

  private localStream: MediaStream | null = null;
  private localTrack: MediaStreamTrack | null = null;
  private localTransceiver: RTCRtpTransceiver | null = null;
  private localAnalyser: LocalAnalyserChain | null = null;
  private publishInFlight = false;
  private pendingPublishAnswer = false;
  private micAcquireToken = 0;
  private shouldRetryPublishAfterAnswer = false;
  private publishNotReadyRetries = 0;
  private publishRetryTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly midToRemote = new Map<
    string,
    { characterId: string; trackId: string }
  >();
  private readonly pullRequestedTrackIds = new Map<string, string>();
  private readonly pullRetryCounts = new Map<string, number>();
  private readonly remotePeers = new Map<string, RemotePeerAudioChain>();
  private readonly speakingHoldUntil = new Map<string, number>();
  private readonly analyserBuffer = new Uint8Array(ANALYSER_FFT_SIZE);

  private pttReleaseTimer: ReturnType<typeof setTimeout> | null = null;
  private micMuteInterruptTimer: ReturnType<typeof setTimeout> | null = null;
  private pullRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private speakingTimer: ReturnType<typeof setInterval> | null = null;
  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private iceDisconnectedTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private prevPacketsLost = 0;
  private prevPacketsReceived = 0;
  private pageUnloadBound = false;
  private destroyed = false;

  private readonly handlePageHide = (event?: PageTransitionEvent) => {
    if (event?.persisted) return;
    this.leave();
  };

  private readonly handleBeforeUnload = () => {
    this.leave();
  };

  private readonly handleVisibilityChange = () => {
    if (typeof document === "undefined") return;
    this.handleVisibilityState(document.hidden);
  };

  private syncMediaSession(active: boolean): void {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    try {
      navigator.mediaSession.playbackState = active ? "playing" : "none";
      if (active && typeof MediaMetadata === "function") {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: "Live Voice Aktif",
          artist: "Aruji Quest",
        });
      } else if (!active) {
        navigator.mediaSession.metadata = null;
      }
    } catch {
      // Abaikan bila browser membatasi akses MediaSession API pada konteks ini
    }
  }

  private clearMicMuteInterruptTimer(): void {
    if (this.micMuteInterruptTimer !== null) {
      clearTimeout(this.micMuteInterruptTimer);
      this.micMuteInterruptTimer = null;
    }
  }

  private bindLocalTrackInterruptionHandlers(track: MediaStreamTrack): void {
    const handleHardInterruption = () => {
      if (this.destroyed || this.localTrack !== track) return;
      if (
        this.snapshot.muted &&
        !this.snapshot.pttActive &&
        !this.snapshot.publishing
      ) {
        return;
      }
      this.clearPttReleaseTimer();
      this.clearMicMuteInterruptTimer();
      this.stopLocalPublishing(true);
      this.updateSnapshot({
        muted: true,
        pttActive: false,
        notice:
          "Mikrofon dialihkan ke aplikasi lain. Nyalakan ulang mic jika ingin bicara.",
      });
    };
    track.onended = handleHardInterruption;
    track.onmute = () => {
      if (this.destroyed || this.localTrack !== track) return;
      if (
        this.snapshot.muted &&
        !this.snapshot.pttActive &&
        !this.snapshot.publishing
      ) {
        return;
      }
      this.clearMicMuteInterruptTimer();
      this.updateSnapshot({ notice: MIC_TEMP_PAUSED_NOTICE });
      this.micMuteInterruptTimer = setTimeout(() => {
        this.micMuteInterruptTimer = null;
        if (this.destroyed || this.localTrack !== track) return;
        handleHardInterruption();
      }, this.micMuteInterruptGraceMs);
    };
    track.onunmute = () => {
      if (this.destroyed || this.localTrack !== track) return;
      this.clearMicMuteInterruptTimer();
      if (this.snapshot.notice === MIC_TEMP_PAUSED_NOTICE) {
        this.updateSnapshot({ notice: null });
      }
    };
  }

  private unbindLocalTrackInterruptionHandlers(
    track: MediaStreamTrack | null,
  ): void {
    this.clearMicMuteInterruptTimer();
    if (!track) return;
    track.onended = null;
    track.onmute = null;
    track.onunmute = null;
  }

  /**
   * Menjaga Live Voice (Open Mic & suara teman) tetap aktif saat pindah tab/aplikasi.
   * Hanya menghentikan polling visual (hemat baterai) dan melepas Push-to-Talk agar tidak nyangkut.
   */
  public handleVisibilityState(hidden: boolean): void {
    if (this.destroyed) return;
    if (hidden) {
      if (this.speakingTimer !== null) {
        clearInterval(this.speakingTimer);
        this.speakingTimer = null;
      }
      if (this.statsTimer !== null) {
        clearInterval(this.statsTimer);
        this.statsTimer = null;
      }
      if (this.snapshot.pttActive) {
        this.clearPttReleaseTimer();
        this.updateSnapshot({ pttActive: false });
        if (this.snapshot.muted) {
          this.stopLocalPublishing(true);
        }
      }
      if (this.isConnectedLike()) {
        this.ensureAudioContext();
      }
      return;
    }

    if (this.isConnectedLike()) {
      this.ensureAudioContext();
      this.startPollingLoops();
      if (this.pc?.iceConnectionState === "failed") {
        this.scheduleIsolatedReconnect();
      }
    }
  }

  constructor(options: VoiceClientOptions) {
    this.localCharacterId = options.localCharacterId;
    this.send = options.send;
    this.audioDucking = options.audioDucking ?? audioEngine;
    this.createPeerConnectionFn =
      options.createPeerConnection ?? defaultCreatePeerConnection;
    this.getUserMediaFn = options.getUserMedia ?? defaultGetUserMedia;
    this.createAudioContextFn =
      options.createAudioContext ?? defaultCreateAudioContext;
    this.attachHiddenAudioElementFn =
      options.attachHiddenAudioElement ?? defaultAttachHiddenAudioElement;
    this.pttReleaseGraceMs = options.pttReleaseGraceMs ?? PTT_RELEASE_GRACE_MS;
    this.micMuteInterruptGraceMs =
      options.micMuteInterruptGraceMs ?? MIC_MUTE_INTERRUPT_GRACE_MS;
    this.listeningDuckFailsafeMs =
      options.listeningDuckFailsafeMs ?? LISTENING_DUCK_FAILSAFE_MS;
    this.iceDisconnectedGraceMs =
      options.iceDisconnectedGraceMs ?? ICE_DISCONNECTED_GRACE_MS;
    this.speakingPollIntervalMs =
      options.speakingPollIntervalMs ?? SPEAKING_POLL_INTERVAL_MS;
    this.statsPollIntervalMs =
      options.statsPollIntervalMs ?? STATS_POLL_INTERVAL_MS;
    this.now = options.now ?? (() => Date.now());
  }

  public getSnapshot(): VoiceClientSnapshot {
    return this.snapshot;
  }

  public subscribe(
    listener: (snapshot: VoiceClientSnapshot) => void,
  ): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateSnapshot(patch: Partial<VoiceClientSnapshot>): void {
    let changed = false;
    const next: VoiceClientSnapshot = { ...this.snapshot };
    for (const key of Object.keys(patch) as Array<keyof VoiceClientSnapshot>) {
      const val = patch[key];
      if (!Object.is(next[key], val)) {
        (next as unknown as Record<string, unknown>)[key] = val;
        changed = true;
      }
    }
    if (!changed) return;
    this.snapshot = next;
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  private isConnectedLike(): boolean {
    return (
      this.snapshot.status === "connected" ||
      this.snapshot.status === "reconnecting"
    );
  }

  private enqueueSdp(task: () => Promise<void>): void {
    const epoch = this.sessionEpoch;
    this.sdpQueue = this.sdpQueue
      .then(async () => {
        if (this.destroyed || epoch !== this.sessionEpoch) return;
        await task();
      })
      .catch(() => {
        // Error SDP individu ditangani di masing-masing task agar antrean tidak macet
      });
  }

  private ensureAudioContext(): AudioContext | null {
    if (!this.audioCtx) {
      const created = this.createAudioContextFn();
      if (!created) return null;
      this.audioCtx = created;
      created.onstatechange = () => {
        if (
          !this.destroyed &&
          this.isConnectedLike() &&
          !this.snapshot.deafened &&
          this.audioCtx?.state === "suspended" &&
          typeof this.audioCtx.resume === "function"
        ) {
          void this.audioCtx.resume().catch(() => {
            // AudioContext akan dipulihkan ulang saat pengguna kembali ke tab
          });
        }
      };
      if (typeof created.createGain === "function") {
        const master = created.createGain();
        master.connect(created.destination);
        this.masterVoiceGain = master;
        this.applyMasterVoiceGain(true);
      }
    }
    if (
      this.audioCtx.state === "suspended" &&
      typeof this.audioCtx.resume === "function"
    ) {
      void this.audioCtx.resume().catch(() => {
        // AudioContext resume gagal akan dicoba ulang pada gestur user berikutnya
      });
    }
    return this.audioCtx;
  }

  private applyMasterVoiceGain(immediate = false): void {
    const master = this.masterVoiceGain;
    if (!master) return;
    const target = this.snapshot.deafened
      ? 0
      : this.listeningDuckActive
        ? LISTENING_VOICE_DUCK_GAIN
        : 1;
    const gainParam = master.gain;
    const ctxTime = this.audioCtx?.currentTime ?? 0;

    if (
      !immediate &&
      typeof gainParam.cancelScheduledValues === "function" &&
      typeof gainParam.setValueAtTime === "function" &&
      typeof gainParam.linearRampToValueAtTime === "function"
    ) {
      gainParam.cancelScheduledValues(ctxTime);
      gainParam.setValueAtTime(gainParam.value, ctxTime);
      gainParam.linearRampToValueAtTime(
        target,
        ctxTime + LISTENING_DUCK_RAMP_SEC,
      );
      return;
    }

    if (typeof gainParam.setValueAtTime === "function") {
      gainParam.setValueAtTime(target, ctxTime);
    }
    gainParam.value = target;
  }

  private handleSpeechFeedback(feedback: SpeechFeedback): void {
    if (feedback.state === "playing") {
      this.listeningDuckActive = true;
      this.applyMasterVoiceGain(false);
      if (this.listeningDuckTimer !== null) {
        clearTimeout(this.listeningDuckTimer);
      }
      this.listeningDuckTimer = setTimeout(() => {
        this.listeningDuckTimer = null;
        if (this.listeningDuckActive) {
          this.listeningDuckActive = false;
          this.applyMasterVoiceGain(false);
        }
      }, this.listeningDuckFailsafeMs);
      return;
    }

    if (this.listeningDuckTimer !== null) {
      clearTimeout(this.listeningDuckTimer);
      this.listeningDuckTimer = null;
    }
    if (this.listeningDuckActive) {
      this.listeningDuckActive = false;
      this.applyMasterVoiceGain(false);
    }
  }

  private bindPageUnload(): void {
    if (this.pageUnloadBound || typeof window === "undefined") return;
    this.pageUnloadBound = true;
    window.addEventListener("pagehide", this.handlePageHide);
    window.addEventListener("beforeunload", this.handleBeforeUnload);
    if (typeof document !== "undefined") {
      document.addEventListener(
        "visibilitychange",
        this.handleVisibilityChange,
      );
    }
  }

  private unbindPageUnload(): void {
    if (!this.pageUnloadBound || typeof window === "undefined") return;
    this.pageUnloadBound = false;
    window.removeEventListener("pagehide", this.handlePageHide);
    window.removeEventListener("beforeunload", this.handleBeforeUnload);
    if (typeof document !== "undefined") {
      document.removeEventListener(
        "visibilitychange",
        this.handleVisibilityChange,
      );
    }
  }

  private clearTimerHandles(): void {
    if (this.pttReleaseTimer !== null) {
      clearTimeout(this.pttReleaseTimer);
      this.pttReleaseTimer = null;
    }
    this.clearMicMuteInterruptTimer();
    if (this.speakingTimer !== null) {
      clearInterval(this.speakingTimer);
      this.speakingTimer = null;
    }
    if (this.statsTimer !== null) {
      clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
    if (this.iceDisconnectedTimer !== null) {
      clearTimeout(this.iceDisconnectedTimer);
      this.iceDisconnectedTimer = null;
    }
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.listeningDuckTimer !== null) {
      clearTimeout(this.listeningDuckTimer);
      this.listeningDuckTimer = null;
    }
    if (this.publishRetryTimer !== null) {
      clearTimeout(this.publishRetryTimer);
      this.publishRetryTimer = null;
    }
    if (this.pullRetryTimer !== null) {
      clearTimeout(this.pullRetryTimer);
      this.pullRetryTimer = null;
    }
  }

  public syncRoomState(state: {
    voiceEnabled: boolean;
    voiceCapReached: boolean;
    participants: VoiceParticipantView[];
  }): void {
    const localView = state.participants.find(
      (p) => p.characterId === this.localCharacterId,
    );
    const patch: Partial<VoiceClientSnapshot> = {
      voiceEnabled: state.voiceEnabled,
      voiceCapReached: state.voiceCapReached,
      participants: state.participants,
    };
    if (localView) {
      patch.canSpeak = localView.canSpeak;
      if (localView.canSpeak) {
        patch.speakBlockedReason = null;
        patch.speakBlockedMessage = null;
      }
    }
    this.updateSnapshot(patch);

    if (
      this.isConnectedLike() &&
      (!state.voiceEnabled || state.voiceCapReached)
    ) {
      this.teardownSession({
        nextStatus: "idle",
        sendLeave: false,
        keepError: false,
      });
      return;
    }

    if (this.snapshot.status === "connected") {
      this.reconcileRemoteParticipants(state.participants);
    }
  }

  public join(): void {
    if (this.destroyed) return;
    if (this.snapshot.voiceCapReached) {
      this.updateSnapshot({
        error:
          "Kuota Live Voice bulan ini sedang penuh. Gunakan Chat Room sementara sampai bulan depan.",
        errorCode: "monthly_cap_reached",
      });
      return;
    }
    if (
      this.snapshot.status === "joining" ||
      this.snapshot.status === "connected"
    ) {
      return;
    }

    this.ensureAudioContext();
    this.updateSnapshot({
      status: "joining",
      error: null,
      errorCode: null,
      notice: null,
      forcedMuteReason: null,
      reconnectAttempt: 0,
    });
    this.send({ type: "VOICE_JOIN" });
  }

  public leave(): void {
    const wasActive =
      this.snapshot.status === "joining" ||
      this.snapshot.status === "connected" ||
      this.snapshot.status === "reconnecting" ||
      this.pc !== null;

    this.teardownSession({
      nextStatus: "idle",
      sendLeave: wasActive,
      keepError: false,
    });
  }

  public notifyBlockChanged(): void {
    if (this.destroyed || !this.snapshot.voiceEnabled) return;
    this.send({ type: "VOICE_BLOCK_SYNC" });
  }

  public setMuted(muted: boolean): void {
    if (this.destroyed) return;
    this.ensureAudioContext();
    if (muted) {
      this.clearPttReleaseTimer();
      this.updateSnapshot({ muted: true, pttActive: false });
      this.stopLocalPublishing(true);
      return;
    }

    if (!this.canAttemptSpeak()) return;
    if (this.snapshot.deafened) {
      this.setDeafened(false);
    }
    this.clearPttReleaseTimer();
    this.updateSnapshot({
      muted: false,
      notice: null,
      error: null,
      errorCode: null,
      forcedMuteReason: null,
    });
    this.activateLocalMic();
  }

  public toggleMute(): void {
    this.setMuted(!this.snapshot.muted);
  }

  public startPushToTalk(): void {
    if (this.destroyed) return;
    this.ensureAudioContext();
    if (!this.canAttemptSpeak()) return;
    if (this.snapshot.deafened) {
      this.setDeafened(false);
    }
    this.clearPttReleaseTimer();
    this.updateSnapshot({
      pttActive: true,
      notice: null,
      error: null,
      errorCode: null,
      forcedMuteReason: null,
    });
    this.activateLocalMic();
  }

  public stopPushToTalk(): void {
    if (this.destroyed || !this.snapshot.pttActive) return;
    this.updateSnapshot({ pttActive: false });
    if (!this.snapshot.muted) return;

    if (this.localTrack) {
      this.localTrack.enabled = false;
    }

    if (this.pttReleaseGraceMs <= 0) {
      this.stopLocalPublishing(true);
      return;
    }

    this.clearPttReleaseTimer();
    this.pttReleaseTimer = setTimeout(() => {
      this.pttReleaseTimer = null;
      if (this.snapshot.muted && !this.snapshot.pttActive) {
        this.stopLocalPublishing(true);
      }
    }, this.pttReleaseGraceMs);
  }

  public setDeafened(deafened: boolean): void {
    if (this.destroyed) return;
    if (this.snapshot.deafened === deafened) return;
    this.ensureAudioContext();
    this.updateSnapshot({ deafened });
    this.applyMasterVoiceGain(false);
    if (this.isConnectedLike()) {
      this.audioDucking.setVoiceDucking(!deafened);
    }
    if (deafened) {
      this.clearPttReleaseTimer();
      this.updateSnapshot({ muted: true, pttActive: false });
      this.stopLocalPublishing(true);
    }
  }

  public toggleDeafen(): void {
    this.setDeafened(!this.snapshot.deafened);
  }

  public setPeerVolume(characterId: string, percent: number): void {
    if (!characterId) return;
    this.ensureAudioContext();
    const clamped = clampPeerVolume(percent);
    const nextVolumes = {
      ...this.snapshot.peerVolumes,
      [characterId]: clamped,
    };
    this.updateSnapshot({ peerVolumes: nextVolumes });
    this.syncRemotePeerGain(characterId);
  }

  public setPeerLocalMute(characterId: string, muted: boolean): void {
    if (!characterId) return;
    this.ensureAudioContext();
    const nextMutes = {
      ...this.snapshot.peerLocalMutes,
      [characterId]: muted,
    };
    this.updateSnapshot({ peerLocalMutes: nextMutes });
    this.syncRemotePeerGain(characterId);
  }

  public handleServerMessage(msg: VoiceServerMessage): void {
    if (this.destroyed) return;

    switch (msg.type) {
      case "VOICE_JOINED":
        this.handleVoiceJoined(msg);
        break;
      case "VOICE_SDP_ANSWER":
        this.handleSdpAnswer(msg);
        break;
      case "VOICE_SDP_OFFER":
        this.handleSdpOffer(msg);
        break;
      case "VOICE_STATE_UPDATE":
        this.syncRoomState({
          voiceEnabled: msg.voiceEnabled,
          voiceCapReached: msg.voiceCapReached,
          participants: msg.participants,
        });
        break;
      case "VOICE_FORCED_MUTE":
        this.handleForcedMute(msg);
        break;
      case "VOICE_ERROR":
        this.handleVoiceError(msg);
        break;
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.teardownSession({
      nextStatus: "idle",
      sendLeave:
        this.snapshot.status === "joining" ||
        this.snapshot.status === "connected" ||
        this.snapshot.status === "reconnecting",
      keepError: false,
    });
    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      this.masterVoiceGain = null;
      ctx.onstatechange = null;
      if (typeof ctx.close === "function") {
        void ctx.close().catch(() => {
          // Penutupan AudioContext bisa melempar galat bila sudah closed
        });
      }
    }
    this.listeners.clear();
  }

  private clearPttReleaseTimer(): void {
    if (this.pttReleaseTimer !== null) {
      clearTimeout(this.pttReleaseTimer);
      this.pttReleaseTimer = null;
    }
  }

  private canAttemptSpeak(): boolean {
    if (this.snapshot.status !== "connected") {
      return false;
    }
    if (!this.snapshot.canSpeak) {
      this.updateSnapshot({
        error:
          this.snapshot.speakBlockedMessage ??
          "Kamu belum memiliki izin berbicara di sesi ini.",
        errorCode: this.snapshot.speakBlockedReason ?? "speak_blocked",
      });
      return false;
    }
    return true;
  }

  private syncRemotePeerGain(characterId: string): void {
    const peer = this.remotePeers.get(characterId);
    if (!peer?.gainNode) return;
    const isMuted = Boolean(this.snapshot.peerLocalMutes[characterId]);
    const volumePercent =
      this.snapshot.peerVolumes[characterId] ?? VOICE_PEER_VOLUME_DEFAULT;
    const nextGain = isMuted ? 0 : peerVolumePercentToGain(volumePercent);
    const ctxTime = this.audioCtx?.currentTime ?? 0;
    if (typeof peer.gainNode.gain.setValueAtTime === "function") {
      peer.gainNode.gain.setValueAtTime(nextGain, ctxTime);
    }
    peer.gainNode.gain.value = nextGain;
  }

  private handleVoiceJoined(
    msg: Extract<VoiceServerMessage, { type: "VOICE_JOINED" }>,
  ): void {
    this.teardownPeerResourcesOnly();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.publishNotReadyRetries = 0;
    this.sessionEpoch += 1;

    const pc = this.createPeerConnectionFn({
      iceServers: msg.iceServers,
      bundlePolicy: "max-bundle",
    });
    this.pc = pc;

    pc.ontrack = (event: RTCTrackEvent) => {
      if (this.pc !== pc) return;
      const mid = event.transceiver?.mid ?? null;
      if (!mid) return;
      const mapped = this.midToRemote.get(mid);
      if (!mapped) return;
      this.attachRemotePeerTrack(
        mapped.characterId,
        mapped.trackId,
        event.track,
      );
    };

    pc.oniceconnectionstatechange = () => {
      if (this.pc !== pc) return;
      this.handleIceStateChange(pc.iceConnectionState);
    };

    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      if (pc.connectionState === "failed") {
        this.scheduleIsolatedReconnect();
      }
    };

    this.ensureAudioContext();
    this.applyMasterVoiceGain(true);

    if (!this.unsubscribeSpeechFeedback) {
      this.unsubscribeSpeechFeedback =
        this.audioDucking.subscribeSpeechFeedback((feedback) =>
          this.handleSpeechFeedback(feedback),
        );
    }
    this.audioDucking.setVoiceDucking(!this.snapshot.deafened);
    this.bindPageUnload();
    this.startPollingLoops();
    this.syncMediaSession(true);

    this.updateSnapshot({
      status: "connected",
      voiceEnabled: true,
      canSpeak: msg.canSpeak,
      speakBlockedReason: msg.speakBlockedReason,
      speakBlockedMessage: msg.speakBlockedMessage,
      muted: true,
      pttActive: false,
      publishing: false,
      signalQuality: "unknown",
      participants: msg.participants,
      reconnectAttempt: 0,
      error: null,
      errorCode: null,
    });

    this.reconcileRemoteParticipants(msg.participants);
  }

  private reconcileRemoteParticipants(
    participants: VoiceParticipantView[],
  ): void {
    const activePublishing = new Map<string, string>();
    for (const p of participants) {
      if (p.characterId === this.localCharacterId) continue;
      if (p.joined && p.publishing && p.trackId) {
        activePublishing.set(p.characterId, p.trackId);
      }
    }

    for (const [charId, peer] of this.remotePeers.entries()) {
      const currentTrackId = activePublishing.get(charId);
      if (!currentTrackId || currentTrackId !== peer.trackId) {
        this.disposeRemotePeer(charId);
      }
    }

    for (const [
      charId,
      requestedTrackId,
    ] of this.pullRequestedTrackIds.entries()) {
      if (activePublishing.get(charId) !== requestedTrackId) {
        this.pullRequestedTrackIds.delete(charId);
      }
    }

    const toPull: string[] = [];
    for (const [charId, trackId] of activePublishing.entries()) {
      if (this.pullRequestedTrackIds.get(charId) === trackId) continue;
      this.pullRequestedTrackIds.set(charId, trackId);
      toPull.push(charId);
    }

    if (toPull.length > 0 && this.pc) {
      this.send({
        type: "VOICE_PULL_TRACKS",
        targetCharacterIds: toPull,
      });
    }
  }

  private activateLocalMic(): void {
    if (
      this.localTrack &&
      this.localTrack.readyState === "live" &&
      (this.snapshot.publishing || this.pendingPublishAnswer)
    ) {
      this.localTrack.enabled = true;
      return;
    }

    if (this.publishInFlight || !this.pc) return;
    this.publishInFlight = true;
    this.micAcquireToken += 1;
    const token = this.micAcquireToken;
    const epoch = this.sessionEpoch;

    void this.getUserMediaFn(MIC_CONSTRAINTS)
      .then((stream) => {
        const track = stream.getAudioTracks()[0];
        if (!track) {
          this.stopStreamTracks(stream);
          throw new Error("Track mikrofon tidak ditemukan.");
        }

        const stillWantsMic =
          !this.destroyed &&
          epoch === this.sessionEpoch &&
          token === this.micAcquireToken &&
          this.pc !== null &&
          this.snapshot.status === "connected" &&
          (!this.snapshot.muted || this.snapshot.pttActive) &&
          this.snapshot.canSpeak;

        if (!stillWantsMic) {
          this.stopStreamTracks(stream);
          this.publishInFlight = false;
          return;
        }

        this.localStream = stream;
        this.localTrack = track;
        this.bindLocalTrackInterruptionHandlers(track);
        this.attachLocalAnalyser(stream);
        this.publishInFlight = false;
        this.enqueueLocalPublishOffer();
      })
      .catch((err: unknown) => {
        if (token === this.micAcquireToken) {
          this.publishInFlight = false;
        }
        if (this.destroyed || epoch !== this.sessionEpoch) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Izin mikrofon ditolak atau perangkat mic tidak tersedia.";
        this.updateSnapshot({
          muted: true,
          pttActive: false,
          publishing: false,
          error: message,
          errorCode: "mic_unavailable",
        });
      });
  }

  private enqueueLocalPublishOffer(): void {
    const pc = this.pc;
    const track = this.localTrack;
    const stream = this.localStream;
    if (!pc || !track || !stream) return;

    this.enqueueSdp(async () => {
      if (this.pc !== pc || !this.localTrack || !this.localStream) return;

      if (
        this.midToRemote.size > 0 &&
        (pc.iceConnectionState === "new" ||
          pc.iceConnectionState === "checking") &&
        typeof pc.addEventListener === "function"
      ) {
        await new Promise<void>((resolve) => {
          const timeout = setTimeout(() => {
            pc.removeEventListener("iceconnectionstatechange", onStateChange);
            resolve();
          }, 1_500);
          const onStateChange = () => {
            if (
              pc.iceConnectionState === "connected" ||
              pc.iceConnectionState === "completed"
            ) {
              clearTimeout(timeout);
              pc.removeEventListener("iceconnectionstatechange", onStateChange);
              resolve();
            }
          };
          pc.addEventListener("iceconnectionstatechange", onStateChange);
        });
        if (this.pc !== pc || !this.localTrack || !this.localStream) return;
      }

      let transceiver = this.localTransceiver;
      if (!transceiver || transceiver.sender.track !== track) {
        transceiver = pc.addTransceiver(track, {
          direction: "sendonly",
          streams: [stream],
          sendEncodings: [{ maxBitrate: MAX_VOICE_BITRATE_BPS }],
        });
        this.localTransceiver = transceiver;
        await this.applySenderBitrateCap(transceiver.sender);
      }

      const rawOffer = await pc.createOffer();
      const mungedSdp = mungeOpusSdp(rawOffer.sdp ?? "", {
        maxBitrateBps: MAX_VOICE_BITRATE_BPS,
        useDtx: true,
        useInbandFec: true,
      });

      await pc.setLocalDescription({
        type: "offer",
        sdp: mungedSdp,
      });

      const finalSdp = pc.localDescription?.sdp || mungedSdp;
      const mid = transceiver.mid ?? "0";
      this.pendingPublishAnswer = true;
      this.send({
        type: "VOICE_PUBLISH_OFFER",
        sdp: finalSdp,
        mid,
      });
    });
  }

  private async applySenderBitrateCap(sender: RTCRtpSender): Promise<void> {
    if (
      typeof sender.getParameters !== "function" ||
      typeof sender.setParameters !== "function"
    ) {
      return;
    }
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{ maxBitrate: MAX_VOICE_BITRATE_BPS }];
      } else {
        params.encodings = params.encodings.map((enc) => ({
          ...enc,
          maxBitrate: MAX_VOICE_BITRATE_BPS,
        }));
      }
      await sender.setParameters(params);
    } catch {
      // Beberapa browser mengabaikan setParameters sebelum negosiasi SDP selesai
    }
  }

  private handleSdpAnswer(
    msg: Extract<VoiceServerMessage, { type: "VOICE_SDP_ANSWER" }>,
  ): void {
    const pc = this.pc;
    if (!pc) return;

    this.enqueueSdp(async () => {
      if (this.pc !== pc) return;
      if (pc.signalingState !== "have-local-offer") return;
      await pc.setRemoteDescription({
        type: "answer",
        sdp: msg.sdp,
      });
      this.pendingPublishAnswer = false;
      this.publishNotReadyRetries = 0;
      this.updateSnapshot({ publishing: true });
    });
  }

  private handleSdpOffer(
    msg: Extract<VoiceServerMessage, { type: "VOICE_SDP_OFFER" }>,
  ): void {
    const pc = this.pc;
    if (!pc) return;

    for (const pulled of msg.pulledTracks) {
      this.midToRemote.set(pulled.mid, {
        characterId: pulled.characterId,
        trackId: pulled.trackId,
      });
    }

    this.enqueueSdp(async () => {
      if (this.pc !== pc) return;

      if (pc.signalingState === "have-local-offer") {
        if (this.pendingPublishAnswer) {
          this.shouldRetryPublishAfterAnswer = true;
          this.pendingPublishAnswer = false;
        }
        await pc.setLocalDescription({ type: "rollback" });
      }

      await pc.setRemoteDescription({
        type: "offer",
        sdp: msg.sdp,
      });

      const answer = await pc.createAnswer();
      await pc.setLocalDescription({
        type: "answer",
        sdp: answer.sdp ?? "",
      });

      this.send({
        type: "VOICE_RENEGOTIATE_ANSWER",
        sdp: pc.localDescription?.sdp || answer.sdp || "",
      });

      this.scanTransceiversForRemoteTracks(pc);

      const pulledCharSet = new Set(msg.pulledTracks.map((t) => t.characterId));
      let hasMissingPulledPeer = false;
      for (const p of this.snapshot.participants) {
        if (p.characterId === this.localCharacterId) continue;
        if (!p.joined || !p.publishing || !p.trackId) continue;
        if (pulledCharSet.has(p.characterId)) continue;
        const attached = this.remotePeers.get(p.characterId);
        if (attached && attached.trackId === p.trackId) continue;
        this.pullRequestedTrackIds.delete(p.characterId);
        hasMissingPulledPeer = true;
      }
      if (hasMissingPulledPeer) {
        this.schedulePullRetry();
      }

      if (this.shouldRetryPublishAfterAnswer) {
        this.shouldRetryPublishAfterAnswer = false;
        const wantsMic =
          this.snapshot.status === "connected" &&
          this.snapshot.canSpeak &&
          (!this.snapshot.muted || this.snapshot.pttActive) &&
          this.localTrack !== null &&
          this.localTrack.readyState === "live";
        if (wantsMic) {
          this.enqueueLocalPublishOffer();
        }
      }
    });
  }

  private scanTransceiversForRemoteTracks(pc: RTCPeerConnection): void {
    if (typeof pc.getTransceivers !== "function") return;
    for (const transceiver of pc.getTransceivers()) {
      const mid = transceiver.mid;
      const track = transceiver.receiver?.track;
      if (!mid || !track || track.kind !== "audio") continue;
      const mapped = this.midToRemote.get(mid);
      if (!mapped) continue;
      const existing = this.remotePeers.get(mapped.characterId);
      if (existing && existing.trackId === mapped.trackId) continue;
      this.attachRemotePeerTrack(mapped.characterId, mapped.trackId, track);
    }
  }

  private attachLocalAnalyser(stream: MediaStream): void {
    this.disposeLocalAnalyser();
    const ctx = this.ensureAudioContext();
    if (
      !ctx ||
      typeof ctx.createMediaStreamSource !== "function" ||
      typeof ctx.createAnalyser !== "function"
    ) {
      return;
    }
    try {
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = ANALYSER_FFT_SIZE;
      analyser.smoothingTimeConstant = 0.5;
      source.connect(analyser);
      this.localAnalyser = { stream, source, analyser };
    } catch {
      // Deteksi bicara lokal bersifat opsional bila createMediaStreamSource gagal
    }
  }

  private disposeLocalAnalyser(): void {
    if (!this.localAnalyser) return;
    safeDisconnect(this.localAnalyser.source);
    safeDisconnect(this.localAnalyser.analyser);
    this.localAnalyser = null;
  }

  private attachRemotePeerTrack(
    characterId: string,
    trackId: string,
    track: MediaStreamTrack,
  ): void {
    this.disposeRemotePeer(characterId);
    this.pullRetryCounts.delete(`${characterId}:${trackId}`);
    const stream =
      typeof MediaStream !== "undefined"
        ? new MediaStream([track])
        : ({
            getTracks: () => [track],
            getAudioTracks: () => [track],
          } as unknown as MediaStream);

    const ctx = this.ensureAudioContext();
    let source: MediaStreamAudioSourceNode | null = null;
    let compressor: DynamicsCompressorNode | null = null;
    let gainNode: GainNode | null = null;
    let analyser: AnalyserNode | null = null;

    if (
      ctx &&
      this.masterVoiceGain &&
      typeof ctx.createMediaStreamSource === "function" &&
      typeof ctx.createDynamicsCompressor === "function" &&
      typeof ctx.createGain === "function"
    ) {
      try {
        source = ctx.createMediaStreamSource(stream);
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = LIMITER_THRESHOLD_DB;
        compressor.knee.value = LIMITER_KNEE_DB;
        compressor.ratio.value = LIMITER_RATIO;
        compressor.attack.value = LIMITER_ATTACK_SEC;
        compressor.release.value = LIMITER_RELEASE_SEC;

        gainNode = ctx.createGain();
        const isLocalMuted = Boolean(this.snapshot.peerLocalMutes[characterId]);
        const volPercent =
          this.snapshot.peerVolumes[characterId] ?? VOICE_PEER_VOLUME_DEFAULT;
        gainNode.gain.value = isLocalMuted
          ? 0
          : peerVolumePercentToGain(volPercent);

        source.connect(compressor);
        compressor.connect(gainNode);
        gainNode.connect(this.masterVoiceGain);

        if (typeof ctx.createAnalyser === "function") {
          analyser = ctx.createAnalyser();
          analyser.fftSize = ANALYSER_FFT_SIZE;
          analyser.smoothingTimeConstant = 0.5;
          source.connect(analyser);
        }
      } catch {
        // Fallback aman: elemen audio tersembunyi akan memutar stream langsung
      }
    }

    const webAudioConnected = Boolean(source && gainNode);
    const cleanupHiddenAudio = this.attachHiddenAudioElementFn(
      stream,
      webAudioConnected,
    );

    if (typeof track === "object" && track !== null) {
      track.onunmute = () => {
        if (!this.destroyed) {
          this.ensureAudioContext();
        }
      };
    }

    this.remotePeers.set(characterId, {
      characterId,
      trackId,
      track,
      stream,
      source,
      compressor,
      gainNode,
      analyser,
      cleanupHiddenAudio,
    });
  }

  private disposeRemotePeer(characterId: string): void {
    const peer = this.remotePeers.get(characterId);
    if (!peer) return;
    this.remotePeers.delete(characterId);
    this.speakingHoldUntil.delete(characterId);
    peer.track.onunmute = null;
    safeDisconnect(peer.source);
    safeDisconnect(peer.compressor);
    safeDisconnect(peer.gainNode);
    safeDisconnect(peer.analyser);
    peer.cleanupHiddenAudio();
  }

  private stopLocalPublishing(sendUnpublish: boolean): void {
    this.micAcquireToken += 1;
    this.publishInFlight = false;
    if (this.publishRetryTimer !== null) {
      clearTimeout(this.publishRetryTimer);
      this.publishRetryTimer = null;
    }
    const wasPublishing =
      this.snapshot.publishing ||
      this.pendingPublishAnswer ||
      this.localTrack !== null;
    this.pendingPublishAnswer = false;
    this.shouldRetryPublishAfterAnswer = false;

    if (this.localTransceiver) {
      try {
        this.localTransceiver.direction = "inactive";
        if (typeof this.localTransceiver.sender?.replaceTrack === "function") {
          void this.localTransceiver.sender.replaceTrack(null).catch(() => {
            // Abaikan kegagalan replaceTrack saat sender sudah ditutup browser
          });
        }
      } catch {
        // Transceiver lokal mungkin sudah dihentikan oleh browser saat mute
      }
    }

    this.disposeLocalAnalyser();
    // Lepaskan listener interupsi sebelum stop() disengaja agar mute manual tidak memicu notice aplikasi lain
    this.unbindLocalTrackInterruptionHandlers(this.localTrack);
    if (this.localStream) {
      this.stopStreamTracks(this.localStream);
      this.localStream = null;
      this.localTrack = null;
    } else if (this.localTrack) {
      try {
        this.localTrack.stop();
      } catch {
        // Track mikrofon mungkin sudah dihentikan oleh browser atau OS
      }
      this.localTrack = null;
    }
    this.localTransceiver = null;
    this.speakingHoldUntil.delete(this.localCharacterId);

    this.updateSnapshot({ publishing: false });
    if (
      sendUnpublish &&
      wasPublishing &&
      this.snapshot.status === "connected"
    ) {
      this.send({ type: "VOICE_UNPUBLISH" });
    }
  }

  private stopStreamTracks(stream: MediaStream): void {
    for (const track of stream.getTracks()) {
      try {
        track.stop();
      } catch {
        // Track mungkin sudah dalam status ended
      }
    }
  }

  private handleForcedMute(
    msg: Extract<VoiceServerMessage, { type: "VOICE_FORCED_MUTE" }>,
  ): void {
    this.clearPttReleaseTimer();
    this.stopLocalPublishing(false);

    if (TERMINATING_FORCED_MUTE_REASONS.has(msg.reason)) {
      this.teardownSession({
        nextStatus: "idle",
        sendLeave: false,
        keepError: false,
      });
      this.updateSnapshot({
        forcedMuteReason: msg.reason,
        notice: msg.message,
      });
      return;
    }

    this.updateSnapshot({
      muted: true,
      pttActive: false,
      publishing: false,
      canSpeak: false,
      speakBlockedReason: msg.reason,
      speakBlockedMessage: msg.message,
      forcedMuteReason: msg.reason,
      notice: msg.message,
    });
  }

  private rollbackLocalOfferIfNeeded(): void {
    const pc = this.pc;
    if (!pc) return;
    this.enqueueSdp(async () => {
      if (this.pc !== pc || pc.signalingState !== "have-local-offer") return;
      try {
        await pc.setLocalDescription({ type: "rollback" });
      } catch {
        // Rollback SDP mungkin gagal bila PeerConnection sudah berpindah state
      }
    });
  }

  private clearPendingUnattachedPulls(): boolean {
    let clearedAny = false;
    for (const [charId, trackId] of Array.from(
      this.pullRequestedTrackIds.entries(),
    )) {
      const attached = this.remotePeers.get(charId);
      if (
        !attached ||
        attached.trackId !== trackId ||
        attached.track.readyState === "ended"
      ) {
        this.pullRequestedTrackIds.delete(charId);
        clearedAny = true;
      }
    }
    return clearedAny;
  }

  private schedulePullRetry(): void {
    if (
      this.destroyed ||
      !this.pc ||
      this.snapshot.status !== "connected" ||
      this.pullRetryTimer !== null
    ) {
      return;
    }

    let maxAttempt = 0;
    let hasEligible = false;
    for (const p of this.snapshot.participants) {
      if (p.characterId === this.localCharacterId) continue;
      if (!p.joined || !p.publishing || !p.trackId) continue;
      const attached = this.remotePeers.get(p.characterId);
      if (
        attached &&
        attached.trackId === p.trackId &&
        attached.track.readyState !== "ended"
      ) {
        continue;
      }
      const key = `${p.characterId}:${p.trackId}`;
      const attempt = this.pullRetryCounts.get(key) ?? 0;
      if (attempt >= 5) continue;
      hasEligible = true;
      if (attempt > maxAttempt) maxAttempt = attempt;
    }

    if (!hasEligible) return;

    const delayMs = Math.min(2_500, 700 + maxAttempt * 450);
    this.pullRetryTimer = setTimeout(() => {
      this.pullRetryTimer = null;
      if (this.destroyed || !this.pc || this.snapshot.status !== "connected") {
        return;
      }
      this.clearPendingUnattachedPulls();
      for (const p of this.snapshot.participants) {
        if (p.characterId === this.localCharacterId) continue;
        if (!p.joined || !p.publishing || !p.trackId) continue;
        const attached = this.remotePeers.get(p.characterId);
        if (
          attached &&
          attached.trackId === p.trackId &&
          attached.track.readyState !== "ended"
        ) {
          continue;
        }
        const key = `${p.characterId}:${p.trackId}`;
        const prev = this.pullRetryCounts.get(key) ?? 0;
        if (prev < 5) {
          this.pullRetryCounts.set(key, prev + 1);
        }
      }
      this.reconcileRemoteParticipants(this.snapshot.participants);
    }, delayMs);
  }

  private handleVoiceError(
    msg: Extract<VoiceServerMessage, { type: "VOICE_ERROR" }>,
  ): void {
    if (msg.code === "session_expired") {
      this.scheduleIsolatedReconnect();
      return;
    }

    if (msg.code === "pull_not_ready") {
      this.clearPendingUnattachedPulls();
      this.schedulePullRetry();
      return;
    }

    if (msg.code === "pull_failed") {
      this.clearPendingUnattachedPulls();
      this.schedulePullRetry();
      return;
    }

    if (msg.code === "session_not_ready") {
      this.pendingPublishAnswer = false;
      this.rollbackLocalOfferIfNeeded();
      if (
        (!this.snapshot.muted || this.snapshot.pttActive) &&
        this.localTrack &&
        this.publishNotReadyRetries < 3
      ) {
        this.publishNotReadyRetries += 1;
        this.updateSnapshot({
          notice: "Menunggu koneksi voice siap...",
          error: null,
          errorCode: null,
        });
        if (this.publishRetryTimer !== null) {
          clearTimeout(this.publishRetryTimer);
        }
        this.publishRetryTimer = setTimeout(() => {
          this.publishRetryTimer = null;
          if (
            !this.destroyed &&
            this.pc &&
            this.localTrack &&
            (!this.snapshot.muted || this.snapshot.pttActive)
          ) {
            this.enqueueLocalPublishOffer();
          }
        }, 800);
        return;
      }
      this.clearPttReleaseTimer();
      this.stopLocalPublishing(false);
      this.updateSnapshot({
        muted: true,
        pttActive: false,
        error: msg.message,
        errorCode: msg.code,
      });
      return;
    }

    if (
      msg.code === "publish_failed" ||
      msg.code === "invalid_sdp" ||
      msg.code === "host_muted" ||
      msg.code === "chat_banned" ||
      msg.code === "chat_muted" ||
      msg.code === "public_coop_gate"
    ) {
      this.clearPttReleaseTimer();
      this.rollbackLocalOfferIfNeeded();
      this.stopLocalPublishing(false);
      this.updateSnapshot({
        muted: true,
        pttActive: false,
        error: msg.message,
        errorCode: msg.code ?? null,
      });
      return;
    }

    if (
      this.snapshot.status === "joining" ||
      this.snapshot.status === "reconnecting"
    ) {
      this.teardownSession({
        nextStatus: "idle",
        sendLeave: false,
        keepError: true,
      });
    }

    this.updateSnapshot({
      error: msg.message,
      errorCode: msg.code ?? null,
    });
  }

  private handleIceStateChange(state: RTCIceConnectionState): void {
    if (state === "connected" || state === "completed") {
      if (this.iceDisconnectedTimer !== null) {
        clearTimeout(this.iceDisconnectedTimer);
        this.iceDisconnectedTimer = null;
      }
      if (this.publishRetryTimer !== null) {
        clearTimeout(this.publishRetryTimer);
        this.publishRetryTimer = null;
        if (
          !this.destroyed &&
          this.pc &&
          this.localTrack &&
          (!this.snapshot.muted || this.snapshot.pttActive)
        ) {
          this.enqueueLocalPublishOffer();
        }
      }
      if (this.pullRetryTimer !== null) {
        clearTimeout(this.pullRetryTimer);
        this.pullRetryTimer = null;
        if (
          !this.destroyed &&
          this.pc &&
          this.snapshot.status === "connected"
        ) {
          this.clearPendingUnattachedPulls();
          this.reconcileRemoteParticipants(this.snapshot.participants);
        }
      }
      if (this.snapshot.reconnectAttempt > 0) {
        this.syncMediaSession(true);
        this.updateSnapshot({ reconnectAttempt: 0, status: "connected" });
      }
      return;
    }

    if (state === "disconnected") {
      if (this.iceDisconnectedTimer === null) {
        this.iceDisconnectedTimer = setTimeout(() => {
          this.iceDisconnectedTimer = null;
          if (this.pc?.iceConnectionState === "disconnected") {
            this.scheduleIsolatedReconnect();
          }
        }, this.iceDisconnectedGraceMs);
      }
      return;
    }

    if (state === "failed") {
      this.scheduleIsolatedReconnect();
    }
  }

  private scheduleIsolatedReconnect(): void {
    if (this.destroyed || !this.snapshot.voiceEnabled) return;
    if (this.reconnectTimer !== null) return;

    const nextAttempt = this.snapshot.reconnectAttempt + 1;
    if (nextAttempt > MAX_VOICE_RECONNECT_ATTEMPTS) {
      this.teardownSession({
        nextStatus: "error",
        sendLeave: false,
        keepError: true,
      });
      this.updateSnapshot({
        error:
          "Koneksi Live Voice terputus. Tekan Gabung Voice untuk mencoba lagi.",
        errorCode: "reconnect_exhausted",
        reconnectAttempt: MAX_VOICE_RECONNECT_ATTEMPTS,
      });
      return;
    }

    this.teardownPeerResourcesOnly();
    const delayMs = computeReconnectDelayMs(nextAttempt);
    this.updateSnapshot({
      status: "reconnecting",
      reconnectAttempt: nextAttempt,
      publishing: false,
      muted: true,
      pttActive: false,
      notice: `Menyambung ulang voice (${nextAttempt}/${MAX_VOICE_RECONNECT_ATTEMPTS})...`,
    });

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.destroyed || this.snapshot.status !== "reconnecting") return;
      this.send({ type: "VOICE_JOIN" });
    }, delayMs);
  }

  private startPollingLoops(): void {
    if (this.speakingTimer === null) {
      this.speakingTimer = setInterval(
        () => this.pollSpeakingIndicators(),
        this.speakingPollIntervalMs,
      );
    }
    if (this.statsTimer === null) {
      this.statsTimer = setInterval(
        () => void this.pollConnectionStats(),
        this.statsPollIntervalMs,
      );
    }
  }

  private pollSpeakingIndicators(): void {
    const nowMs = this.now();
    const activeSet = new Set<string>();

    const checkAnalyser = (charId: string, analyser: AnalyserNode) => {
      if (typeof analyser.getByteTimeDomainData !== "function") return;
      analyser.getByteTimeDomainData(this.analyserBuffer);
      const rms = computeTimeDomainRms(this.analyserBuffer);
      if (rms >= SPEAKING_RMS_THRESHOLD) {
        this.speakingHoldUntil.set(charId, nowMs + SPEAKING_HOLD_MS);
        activeSet.add(charId);
      } else if ((this.speakingHoldUntil.get(charId) ?? 0) > nowMs) {
        activeSet.add(charId);
      }
    };

    if (
      this.localAnalyser &&
      this.snapshot.publishing &&
      this.localTrack?.enabled &&
      (!this.snapshot.muted || this.snapshot.pttActive)
    ) {
      checkAnalyser(this.localCharacterId, this.localAnalyser.analyser);
    }

    if (!this.snapshot.deafened) {
      for (const peer of this.remotePeers.values()) {
        if (!peer.analyser) continue;
        if (this.snapshot.peerLocalMutes[peer.characterId]) continue;
        checkAnalyser(peer.characterId, peer.analyser);
      }
    }

    const nextIds = Array.from(activeSet).sort();
    if (!stringArraysEqual(this.snapshot.speakingCharacterIds, nextIds)) {
      this.updateSnapshot({ speakingCharacterIds: nextIds });
    }
  }

  private async pollConnectionStats(): Promise<void> {
    const pc = this.pc;
    if (!pc) return;

    if (
      this.audioCtx?.state === "suspended" &&
      typeof this.audioCtx.resume === "function"
    ) {
      void this.audioCtx.resume().catch(() => {
        // AudioContext resume akan dicoba ulang pada gestur pengguna berikutnya
      });
    }

    if (this.snapshot.status === "connected" && this.pullRetryTimer === null) {
      let hasMissingRemote = false;
      for (const p of this.snapshot.participants) {
        if (p.characterId === this.localCharacterId) continue;
        if (!p.joined || !p.publishing || !p.trackId) continue;
        const attached = this.remotePeers.get(p.characterId);
        if (
          !attached ||
          attached.trackId !== p.trackId ||
          attached.track.readyState === "ended"
        ) {
          const key = `${p.characterId}:${p.trackId}`;
          if ((this.pullRetryCounts.get(key) ?? 0) < 5) {
            hasMissingRemote = true;
            break;
          }
        }
      }
      if (hasMissingRemote) {
        this.schedulePullRetry();
      }
    }

    if (typeof pc.getStats !== "function") return;
    try {
      const report = await pc.getStats();
      if (this.pc !== pc) return;

      let rttMs: number | null = null;
      let jitterMs: number | null = null;
      let totalLost = 0;
      let totalReceived = 0;
      let sawInbound = false;

      report.forEach((stat) => {
        const s = stat as unknown as Record<string, unknown>;
        if (
          s.type === "candidate-pair" &&
          (s.state === "succeeded" || s.nominated === true) &&
          typeof s.currentRoundTripTime === "number"
        ) {
          rttMs = s.currentRoundTripTime * 1000;
        }
        if (
          s.type === "inbound-rtp" &&
          (s.kind === "audio" || s.mediaType === "audio")
        ) {
          sawInbound = true;
          if (typeof s.packetsLost === "number") totalLost += s.packetsLost;
          if (typeof s.packetsReceived === "number") {
            totalReceived += s.packetsReceived;
          }
          if (typeof s.jitter === "number") {
            jitterMs = Math.max(jitterMs ?? 0, s.jitter * 1000);
          }
        }
      });

      let packetLossRatio: number | null = null;
      if (sawInbound) {
        const deltaLost = Math.max(0, totalLost - this.prevPacketsLost);
        const deltaRecv = Math.max(0, totalReceived - this.prevPacketsReceived);
        const deltaTotal = deltaLost + deltaRecv;
        if (deltaTotal > 0) {
          packetLossRatio = deltaLost / deltaTotal;
        }
        this.prevPacketsLost = totalLost;
        this.prevPacketsReceived = totalReceived;
      }

      const nextQuality = classifySignalQuality({
        rttMs,
        packetLossRatio,
        jitterMs,
      });
      if (nextQuality !== this.snapshot.signalQuality) {
        this.updateSnapshot({ signalQuality: nextQuality });
      }
    } catch {
      // Kegagalan pembacaan getStats sementara tidak memengaruhi sesi voice aktif
    }
  }

  private teardownPeerResourcesOnly(): void {
    this.sessionEpoch += 1;
    this.stopLocalPublishing(false);
    for (const charId of Array.from(this.remotePeers.keys())) {
      this.disposeRemotePeer(charId);
    }
    this.midToRemote.clear();
    this.pullRequestedTrackIds.clear();
    this.pullRetryCounts.clear();
    this.speakingHoldUntil.clear();
    this.prevPacketsLost = 0;
    this.prevPacketsReceived = 0;

    if (this.pullRetryTimer !== null) {
      clearTimeout(this.pullRetryTimer);
      this.pullRetryTimer = null;
    }

    if (this.iceDisconnectedTimer !== null) {
      clearTimeout(this.iceDisconnectedTimer);
      this.iceDisconnectedTimer = null;
    }

    if (this.pc) {
      const oldPc = this.pc;
      this.pc = null;
      oldPc.ontrack = null;
      oldPc.oniceconnectionstatechange = null;
      oldPc.onconnectionstatechange = null;
      try {
        oldPc.close();
      } catch {
        // RTCPeerConnection mungkin sudah ditutup sebelum cleanup dipanggil
      }
    }
  }

  private teardownSession(opts: {
    nextStatus: VoiceConnectionStatus;
    sendLeave: boolean;
    keepError: boolean;
  }): void {
    this.clearTimerHandles();
    this.teardownPeerResourcesOnly();
    this.unbindPageUnload();
    this.syncMediaSession(false);

    if (this.unsubscribeSpeechFeedback) {
      this.unsubscribeSpeechFeedback();
      this.unsubscribeSpeechFeedback = null;
    }
    this.listeningDuckActive = false;
    this.applyMasterVoiceGain(true);
    this.audioDucking.setVoiceDucking(false);

    if (opts.sendLeave) {
      this.send({ type: "VOICE_LEAVE" });
    }

    this.updateSnapshot({
      status: opts.nextStatus,
      muted: true,
      pttActive: false,
      publishing: false,
      signalQuality: "unknown",
      speakingCharacterIds: [],
      notice: null,
      ...(opts.keepError ? {} : { error: null, errorCode: null }),
    });
  }
}

export const CHAT_BLOCKS_CHANGED_EVENT = "aruji:chat-blocks-changed";

export function dispatchChatBlocksChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CHAT_BLOCKS_CHANGED_EVENT));
}
