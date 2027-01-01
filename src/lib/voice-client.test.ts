import { describe, expect, test } from "bun:test";
import type { SpeechFeedback } from "./audio";
import {
  clampPeerVolume,
  classifySignalQuality,
  computeReconnectDelayMs,
  isVoiceServerMessage,
  LISTENING_VOICE_DUCK_GAIN,
  MAX_VOICE_BITRATE_BPS,
  mungeOpusSdp,
  peerVolumePercentToGain,
  type VoiceAudioDuckingBridge,
  VoiceClient,
  type VoiceClientMessage,
  type VoiceParticipantView,
} from "./voice-client";

async function flushMicrotasks(ticks = 6): Promise<void> {
  for (let i = 0; i < ticks; i += 1) {
    await Promise.resolve();
  }
}

class FakeTrack {
  public kind = "audio";
  public enabled = true;
  public readyState: "live" | "ended" = "live";
  public stoppedCount = 0;
  public readonly id: string;
  public onended: (() => void) | null = null;
  public onmute: (() => void) | null = null;
  public onunmute: (() => void) | null = null;

  constructor(id = "track-1") {
    this.id = id;
  }

  stop(): void {
    this.readyState = "ended";
    this.stoppedCount += 1;
    this.onended?.();
  }
}

class FakeStream {
  private readonly tracks: FakeTrack[];

  constructor(tracks: FakeTrack[]) {
    this.tracks = tracks;
  }

  getTracks(): FakeTrack[] {
    return this.tracks;
  }

  getAudioTracks(): FakeTrack[] {
    return this.tracks.filter((t) => t.kind === "audio");
  }
}

class FakeAudioParam {
  public value = 1;
  public lastRampTarget: number | null = null;

  setValueAtTime(val: number): void {
    this.value = val;
  }

  cancelScheduledValues(): void {
    // No-op untuk mock parameter Web Audio
  }

  linearRampToValueAtTime(target: number): void {
    this.value = target;
    this.lastRampTarget = target;
  }
}

class FakeGainNode {
  public readonly gain = new FakeAudioParam();
  public connectedTo: unknown = null;
  public disconnected = false;

  connect(target: unknown): void {
    this.connectedTo = target;
  }

  disconnect(): void {
    this.disconnected = true;
  }
}

class FakeCompressorNode {
  public threshold = new FakeAudioParam();
  public knee = new FakeAudioParam();
  public ratio = new FakeAudioParam();
  public attack = new FakeAudioParam();
  public release = new FakeAudioParam();
  public connectedTo: unknown = null;

  connect(target: unknown): void {
    this.connectedTo = target;
  }

  disconnect(): void {
    // No-op untuk mock compressor node
  }
}

class FakeAnalyserNode {
  public fftSize = 256;
  public smoothingTimeConstant = 0.5;
  public nextRmsLevel = 128;

  getByteTimeDomainData(buf: Uint8Array): void {
    buf.fill(this.nextRmsLevel);
  }

  disconnect(): void {
    // No-op untuk mock analyser node
  }
}

class FakeAudioContext {
  public state: AudioContextState = "running";
  public currentTime = 0;
  public readonly destination = { kind: "destination" };
  public readonly gains: FakeGainNode[] = [];
  public readonly compressors: FakeCompressorNode[] = [];
  public readonly analysers: FakeAnalyserNode[] = [];
  public closed = false;

  resume(): Promise<void> {
    this.state = "running";
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.closed = true;
    this.state = "closed";
    return Promise.resolve();
  }

  createGain(): FakeGainNode {
    const g = new FakeGainNode();
    this.gains.push(g);
    return g;
  }

  createDynamicsCompressor(): FakeCompressorNode {
    const c = new FakeCompressorNode();
    this.compressors.push(c);
    return c;
  }

  createAnalyser(): FakeAnalyserNode {
    const a = new FakeAnalyserNode();
    this.analysers.push(a);
    return a;
  }

  createMediaStreamSource(): { connect: () => void; disconnect: () => void } {
    return {
      connect() {
        // No-op untuk mock source node
      },
      disconnect() {
        // No-op untuk mock source node
      },
    };
  }
}

class FakeRTCPeerConnection {
  public signalingState: RTCSignalingState = "stable";
  public iceConnectionState: RTCIceConnectionState = "connected";
  public connectionState: RTCPeerConnectionState = "connected";
  public ontrack: ((event: RTCTrackEvent) => void) | null = null;
  public oniceconnectionstatechange: (() => void) | null = null;
  public onconnectionstatechange: (() => void) | null = null;
  public closed = false;
  public rollbacks = 0;
  public readonly transceivers: Array<{
    mid: string | null;
    direction?: RTCRtpTransceiverDirection;
    sender: {
      track: MediaStreamTrack | null;
      getParameters: () => RTCRtpSendParameters;
      setParameters: (params: RTCRtpSendParameters) => Promise<void>;
      replaceTrack?: (track: MediaStreamTrack | null) => Promise<void>;
    };
    receiver: { track: MediaStreamTrack | null };
  }> = [];
  public lastLocalDescription: RTCLocalSessionDescriptionInit | null = null;
  public lastRemoteDescription: RTCSessionDescriptionInit | null = null;
  public lastSenderMaxBitrate: number | null = null;

  constructor(public readonly config: RTCConfiguration) {}

  addTransceiver(track: MediaStreamTrack) {
    const sender: {
      track: MediaStreamTrack | null;
      getParameters: () => RTCRtpSendParameters;
      setParameters: (params: RTCRtpSendParameters) => Promise<void>;
      replaceTrack: (next: MediaStreamTrack | null) => Promise<void>;
    } = {
      track,
      getParameters: () =>
        ({ encodings: [{}] }) as unknown as RTCRtpSendParameters,
      setParameters: async (params: RTCRtpSendParameters) => {
        this.lastSenderMaxBitrate = params.encodings?.[0]?.maxBitrate ?? null;
      },
      replaceTrack: async (next: MediaStreamTrack | null) => {
        sender.track = next;
      },
    };
    const transceiver = {
      mid: "0",
      direction: "sendonly" as RTCRtpTransceiverDirection,
      sender,
      receiver: { track: null },
    };
    this.transceivers.push(transceiver);
    return transceiver as unknown as RTCRtpTransceiver;
  }

  getTransceivers(): RTCRtpTransceiver[] {
    return this.transceivers as unknown as RTCRtpTransceiver[];
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    return {
      type: "offer",
      sdp: [
        "v=0",
        "m=audio 9 UDP/TLS/RTP/SAVPF 111",
        "a=rtpmap:111 opus/48000/2",
        "a=fmtp:111 minptime=10;useinbandfec=1",
        "",
      ].join("\r\n"),
    };
  }

  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    return {
      type: "answer",
      sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n",
    };
  }

  async setLocalDescription(
    desc: RTCLocalSessionDescriptionInit,
  ): Promise<void> {
    this.lastLocalDescription = desc;
    if (desc.type === "rollback") {
      this.rollbacks += 1;
      this.signalingState = "stable";
      return;
    }
    if (desc.type === "offer") {
      this.signalingState = "have-local-offer";
      return;
    }
    if (desc.type === "answer") {
      this.signalingState = "stable";
    }
  }

  async setRemoteDescription(desc: RTCSessionDescriptionInit): Promise<void> {
    this.lastRemoteDescription = desc;
    if (desc.type === "offer") {
      this.signalingState = "have-remote-offer";
      return;
    }
    if (desc.type === "answer") {
      this.signalingState = "stable";
    }
  }

  async getStats(): Promise<RTCStatsReport> {
    return new Map() as unknown as RTCStatsReport;
  }

  close(): void {
    this.closed = true;
    this.iceConnectionState = "closed";
    this.connectionState = "closed";
  }

  emitIceState(state: RTCIceConnectionState): void {
    this.iceConnectionState = state;
    this.oniceconnectionstatechange?.();
  }

  emitRemoteTrack(mid: string, track: FakeTrack): void {
    const transceiver = {
      mid,
      sender: {
        track: null,
        getParameters: () =>
          ({ encodings: [] }) as unknown as RTCRtpSendParameters,
        setParameters: async () => {},
      },
      receiver: { track: track as unknown as MediaStreamTrack },
    };
    this.transceivers.push(transceiver);
    this.ontrack?.({
      transceiver: transceiver as unknown as RTCRtpTransceiver,
      track: track as unknown as MediaStreamTrack,
    } as unknown as RTCTrackEvent);
  }
}

function createHarness(opts?: {
  pttReleaseGraceMs?: number;
  micMuteInterruptGraceMs?: number;
  listeningDuckFailsafeMs?: number;
  iceDisconnectedGraceMs?: number;
  createAudioContext?: () => AudioContext | null;
  attachHiddenAudioElement?: (
    stream: MediaStream,
    muted?: boolean,
  ) => () => void;
}) {
  const sent: VoiceClientMessage[] = [];
  const duckCalls: boolean[] = [];
  let speechListener: ((feedback: SpeechFeedback) => void) | null = null;
  const createdPcs: FakeRTCPeerConnection[] = [];
  const createdTracks: FakeTrack[] = [];
  const audioCtx = new FakeAudioContext();

  const audioDucking: VoiceAudioDuckingBridge = {
    setVoiceDucking: (active) => {
      duckCalls.push(active);
    },
    subscribeSpeechFeedback: (listener) => {
      speechListener = listener;
      listener({ state: "idle" });
      return () => {
        speechListener = null;
      };
    },
  };

  const client = new VoiceClient({
    localCharacterId: "char-me",
    send: (msg) => sent.push(msg),
    audioDucking,
    createPeerConnection: (config) => {
      const pc = new FakeRTCPeerConnection(config);
      createdPcs.push(pc);
      return pc as unknown as RTCPeerConnection;
    },
    getUserMedia: async () => {
      const t = new FakeTrack(`mic-${createdTracks.length + 1}`);
      createdTracks.push(t);
      return new FakeStream([t]) as unknown as MediaStream;
    },
    createAudioContext:
      opts?.createAudioContext ?? (() => audioCtx as unknown as AudioContext),
    attachHiddenAudioElement:
      opts?.attachHiddenAudioElement ?? (() => () => {}),
    pttReleaseGraceMs: opts?.pttReleaseGraceMs ?? 40,
    micMuteInterruptGraceMs: opts?.micMuteInterruptGraceMs ?? 40,
    listeningDuckFailsafeMs: opts?.listeningDuckFailsafeMs ?? 50,
    iceDisconnectedGraceMs: opts?.iceDisconnectedGraceMs ?? 30,
    speakingPollIntervalMs: 60_000,
    statsPollIntervalMs: 60_000,
  });

  return {
    client,
    sent,
    duckCalls,
    createdPcs,
    createdTracks,
    audioCtx,
    emitSpeech: (feedback: SpeechFeedback) => speechListener?.(feedback),
  };
}

describe("voice-client pure helpers", () => {
  test("mungeOpusSdp memperbarui dan menyisipkan parameter Opus mono 24kbps dengan DTX dan FEC", () => {
    const withFmtp = [
      "v=0",
      "m=audio 9 UDP/TLS/RTP/SAVPF 111",
      "a=rtpmap:111 opus/48000/2",
      "a=fmtp:111 minptime=10;useinbandfec=0",
      "",
    ].join("\r\n");

    const updated = mungeOpusSdp(withFmtp, {
      maxBitrateBps: 24_000,
      useDtx: true,
      useInbandFec: true,
    });
    expect(updated).toContain("\r\n");
    expect(updated).toContain("minptime=10");
    expect(updated).toContain("maxaveragebitrate=24000");
    expect(updated).toContain("usedtx=1");
    expect(updated).toContain("useinbandfec=1");
    expect(updated).toContain("stereo=0");
    expect(updated).toContain("sprop-stereo=0");

    const withoutFmtp = [
      "v=0",
      "m=audio 9 UDP/TLS/RTP/SAVPF 96",
      "a=rtpmap:96 opus/48000/2",
    ].join("\n");
    const inserted = mungeOpusSdp(withoutFmtp);
    expect(inserted).toContain("a=fmtp:96 maxaveragebitrate=24000;");

    const noOpus = "v=0\nm=audio 9 RTP/AVP 0\na=rtpmap:0 PCMU/8000\n";
    expect(mungeOpusSdp(noOpus)).toBe(noOpus);
  });

  test("classifySignalQuality, computeReconnectDelayMs, clampPeerVolume, dan isVoiceServerMessage", () => {
    expect(classifySignalQuality({})).toBe("unknown");
    expect(
      classifySignalQuality({ rttMs: 45, packetLossRatio: 0.005, jitterMs: 8 }),
    ).toBe("good");
    expect(
      classifySignalQuality({
        rttMs: 180,
        packetLossRatio: 0.01,
        jitterMs: 10,
      }),
    ).toBe("fair");
    expect(
      classifySignalQuality({ rttMs: 80, packetLossRatio: 0.1, jitterMs: 10 }),
    ).toBe("poor");

    expect(computeReconnectDelayMs(1)).toBe(2_000);
    expect(computeReconnectDelayMs(2)).toBe(5_000);
    expect(computeReconnectDelayMs(3)).toBe(10_000);

    expect(clampPeerVolume(-20)).toBe(0);
    expect(clampPeerVolume(84.6)).toBe(85);
    expect(clampPeerVolume(250)).toBe(150);
    expect(clampPeerVolume(Number.NaN)).toBe(100);
    expect(peerVolumePercentToGain(150)).toBe(1.5);

    expect(isVoiceServerMessage({ type: "VOICE_JOINED" })).toBe(true);
    expect(isVoiceServerMessage({ type: "ROOM_STATE" })).toBe(false);
  });
});

describe("VoiceClient controller", () => {
  test("join opt-in menjaga mic mati default dan mengaktifkan Layer-1 BGM ducking", () => {
    const h = createHarness();
    h.client.join();
    expect(h.sent).toEqual([{ type: "VOICE_JOIN" }]);
    expect(h.client.getSnapshot().status).toBe("joining");

    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    const snap = h.client.getSnapshot();
    expect(snap.status).toBe("connected");
    expect(snap.muted).toBe(true);
    expect(snap.publishing).toBe(false);
    expect(h.createdPcs[0]?.config.bundlePolicy).toBe("max-bundle");
    expect(h.duckCalls).toEqual([true]);

    h.client.setDeafened(true);
    expect(h.duckCalls).toEqual([true, false]);
    expect(h.audioCtx.gains[0]?.gain.value).toBe(0);

    h.client.setDeafened(false);
    expect(h.duckCalls).toEqual([true, false, true]);

    h.client.leave();
    expect(h.duckCalls).toEqual([true, false, true, false]);
    expect(h.sent.at(-1)).toEqual({ type: "VOICE_LEAVE" });
    h.client.destroy();
  });

  test("gate izin bicara menolak unmute bila canSpeak=false", () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: false,
      speakBlockedReason: "public_coop_gate",
      speakBlockedMessage:
        "Selesaikan 1 kuis dulu untuk bicara di Co-op Publik.",
      participants: [],
    });

    h.client.setMuted(false);
    expect(h.client.getSnapshot().muted).toBe(true);
    expect(h.client.getSnapshot().errorCode).toBe("public_coop_gate");
    expect(h.createdTracks.length).toBe(0);
    h.client.destroy();
  });

  test("publish dan unpublish mengelola bitrate Opus 24kbps serta track.stop() penuh", async () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    h.client.setMuted(false);
    await flushMicrotasks(10);

    const publishMsg = h.sent.find((m) => m.type === "VOICE_PUBLISH_OFFER");
    expect(publishMsg).toBeDefined();
    if (publishMsg?.type === "VOICE_PUBLISH_OFFER") {
      expect(publishMsg.sdp).toContain(
        `maxaveragebitrate=${MAX_VOICE_BITRATE_BPS}`,
      );
      expect(publishMsg.sdp).toContain("usedtx=1");
      expect(publishMsg.mid).toBe("0");
    }
    expect(h.createdPcs[0]?.lastSenderMaxBitrate).toBe(MAX_VOICE_BITRATE_BPS);

    h.client.handleServerMessage({
      type: "VOICE_SDP_ANSWER",
      sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n",
      requiresImmediateRenegotiation: false,
    });
    await flushMicrotasks(6);
    expect(h.client.getSnapshot().publishing).toBe(true);

    h.client.setMuted(true);
    expect(h.createdTracks[0]?.stoppedCount).toBe(1);
    expect(h.client.getSnapshot().publishing).toBe(false);
    expect(h.sent.at(-1)).toEqual({ type: "VOICE_UNPUBLISH" });
    h.client.destroy();
  });

  test("pull remote track memasang limiter anti-earrape, slider volume 0-150%, dan mute lokal", async () => {
    const h = createHarness();
    const peer: VoiceParticipantView = {
      characterId: "char-peer",
      joined: true,
      publishing: true,
      mutedByHost: false,
      canSpeak: true,
      trackId: "voice-ROOM-char-peer",
    };

    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [peer],
    });

    expect(h.sent).toContainEqual({
      type: "VOICE_PULL_TRACKS",
      targetCharacterIds: ["char-peer"],
    });

    h.client.handleServerMessage({
      type: "VOICE_SDP_OFFER",
      sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n",
      requiresImmediateRenegotiation: false,
      pulledTracks: [
        {
          characterId: "char-peer",
          mid: "1",
          trackId: "voice-ROOM-char-peer",
        },
      ],
    });
    await flushMicrotasks(8);

    expect(h.sent).toContainEqual({
      type: "VOICE_RENEGOTIATE_ANSWER",
      sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n",
    });

    h.createdPcs[0]?.emitRemoteTrack("1", new FakeTrack("remote-1"));

    const compressor = h.audioCtx.compressors[0];
    expect(compressor?.threshold.value).toBe(-12);
    expect(compressor?.knee.value).toBe(6);
    expect(compressor?.ratio.value).toBe(12);
    expect(compressor?.attack.value).toBe(0.002);
    expect(compressor?.release.value).toBe(0.15);

    const peerGain = h.audioCtx.gains[1];
    expect(peerGain?.gain.value).toBe(1);

    h.client.setPeerVolume("char-peer", 140);
    expect(peerGain?.gain.value).toBe(1.4);

    h.client.setPeerLocalMute("char-peer", true);
    expect(peerGain?.gain.value).toBe(0);

    h.client.setPeerLocalMute("char-peer", false);
    expect(peerGain?.gain.value).toBe(1.4);
    h.client.destroy();
  });

  test("Layer-2 ducking mengecilkan master voice ke 0.2 saat audio Listening berbunyi dan punya failsafe", async () => {
    const h = createHarness({ listeningDuckFailsafeMs: 30 });
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    const masterGain = h.audioCtx.gains[0];
    expect(masterGain?.gain.value).toBe(1);

    h.emitSpeech({ state: "playing" });
    expect(masterGain?.gain.value).toBe(LISTENING_VOICE_DUCK_GAIN);

    h.emitSpeech({ state: "idle" });
    expect(masterGain?.gain.value).toBe(1);

    h.emitSpeech({ state: "playing" });
    expect(masterGain?.gain.value).toBe(LISTENING_VOICE_DUCK_GAIN);
    await new Promise((r) => setTimeout(r, 55));
    expect(masterGain?.gain.value).toBe(1);
    h.client.destroy();
  });

  test("Push-to-Talk segera menonaktifkan track saat dilepas dan memutus penuh setelah masa tenggang", async () => {
    const h = createHarness({ pttReleaseGraceMs: 25 });
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    h.client.startPushToTalk();
    await flushMicrotasks(10);
    expect(h.client.getSnapshot().pttActive).toBe(true);
    expect(h.createdTracks[0]?.enabled).toBe(true);

    h.client.stopPushToTalk();
    expect(h.client.getSnapshot().pttActive).toBe(false);
    expect(h.createdTracks[0]?.enabled).toBe(false);

    await new Promise((r) => setTimeout(r, 45));
    expect(h.createdTracks[0]?.stoppedCount).toBe(1);
    expect(h.sent.at(-1)).toEqual({ type: "VOICE_UNPUBLISH" });
    h.client.destroy();
  });

  test("VOICE_FORCED_MUTE mematikan mic seketika dan alasan terminasi melepas sesi tanpa VOICE_LEAVE", async () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    h.client.setMuted(false);
    await flushMicrotasks(10);
    expect(h.createdTracks[0]?.stoppedCount).toBe(0);

    h.client.handleServerMessage({
      type: "VOICE_FORCED_MUTE",
      reason: "host_muted",
      message: "Host membisukan mikrofonmu.",
    });
    expect(h.createdTracks[0]?.stoppedCount).toBe(1);
    expect(h.client.getSnapshot().canSpeak).toBe(false);
    expect(h.client.getSnapshot().status).toBe("connected");

    h.client.handleServerMessage({
      type: "VOICE_FORCED_MUTE",
      reason: "monthly_cap_reached",
      message: "Kuota bulanan penuh.",
    });
    expect(h.client.getSnapshot().status).toBe("idle");
    expect(h.client.getSnapshot().forcedMuteReason).toBe("monthly_cap_reached");
    expect(h.sent.some((m) => m.type === "VOICE_LEAVE")).toBe(false);
    h.client.destroy();
  });

  test("polite glare rollback saat VOICE_SDP_OFFER tiba ketika have-local-offer", async () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    h.client.setMuted(false);
    await flushMicrotasks(10);
    const pc = h.createdPcs[0];
    expect(pc?.signalingState).toBe("have-local-offer");

    h.client.handleServerMessage({
      type: "VOICE_SDP_OFFER",
      sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n",
      requiresImmediateRenegotiation: false,
      pulledTracks: [
        { characterId: "char-peer", mid: "1", trackId: "voice-R-char-peer" },
      ],
    });
    await flushMicrotasks(10);

    expect(pc?.rollbacks).toBe(1);
    expect(h.sent).toContainEqual({
      type: "VOICE_RENEGOTIATE_ANSWER",
      sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n",
    });
    h.client.destroy();
  });

  test("ICE failed memicu auto-reconnect terisolasi dan berhenti bersih saat leave", () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    const firstPc = h.createdPcs.at(-1);
    firstPc?.emitIceState("failed");
    expect(h.client.getSnapshot().status).toBe("reconnecting");
    expect(h.client.getSnapshot().reconnectAttempt).toBe(1);
    expect(firstPc?.closed).toBe(true);

    h.client.leave();
    expect(h.client.getSnapshot().status).toBe("idle");
    expect(h.sent.at(-1)).toEqual({ type: "VOICE_LEAVE" });
    h.client.destroy();
  });

  test("publish_failed melakukan rollback have-local-offer dan menonaktifkan transceiver saat mute", async () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    h.client.setMuted(false);
    await flushMicrotasks(10);
    const pc = h.createdPcs[0];
    expect(pc?.signalingState).toBe("have-local-offer");

    h.client.handleServerMessage({
      type: "VOICE_ERROR",
      code: "publish_failed",
      message: "Gagal mengaktifkan aliran mikrofon di server voice.",
    });
    await flushMicrotasks(10);

    expect(pc?.rollbacks).toBe(1);
    expect(pc?.transceivers[0]?.direction).toBe("inactive");
    expect(h.client.getSnapshot().muted).toBe(true);
    h.client.destroy();
  });

  test("session_not_ready melakukan rollback lalu auto-retry VOICE_PUBLISH_OFFER saat ICE connected", async () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    h.client.setMuted(false);
    await flushMicrotasks(10);
    const pc = h.createdPcs[0];
    expect(h.sent.filter((m) => m.type === "VOICE_PUBLISH_OFFER")).toHaveLength(
      1,
    );

    h.client.handleServerMessage({
      type: "VOICE_ERROR",
      code: "session_not_ready",
      message: "Koneksi voice masih menyambung.",
    });
    await flushMicrotasks(6);
    expect(pc?.rollbacks).toBe(1);

    pc?.emitIceState("connected");
    await flushMicrotasks(10);
    expect(h.sent.filter((m) => m.type === "VOICE_PUBLISH_OFFER")).toHaveLength(
      2,
    );
    h.client.destroy();
  });

  test("session_expired memicu reconnect terisolasi", () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });

    h.client.handleServerMessage({
      type: "VOICE_ERROR",
      code: "session_expired",
      message: "Sesi voice kedaluwarsa.",
    });

    expect(h.client.getSnapshot().status).toBe("reconnecting");
    expect(h.client.getSnapshot().reconnectAttempt).toBe(1);
    h.client.destroy();
  });

  test("pull_not_ready membersihkan cache pull tanpa error merah dan otomatis retry VOICE_PULL_TRACKS", async () => {
    const h = createHarness();
    const peer: VoiceParticipantView = {
      characterId: "char-peer",
      joined: true,
      publishing: true,
      mutedByHost: false,
      canSpeak: true,
      trackId: "voice-ROOM-char-peer",
    };

    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [peer],
    });

    expect(h.sent.filter((m) => m.type === "VOICE_PULL_TRACKS")).toHaveLength(
      1,
    );

    h.client.handleServerMessage({
      type: "VOICE_ERROR",
      code: "pull_not_ready",
      message: "Menunggu aliran suara peserta siap...",
    });
    expect(h.client.getSnapshot().error).toBeNull();

    h.createdPcs[0]?.emitIceState("connected");
    expect(h.sent.filter((m) => m.type === "VOICE_PULL_TRACKS")).toHaveLength(
      2,
    );
    h.client.destroy();
  });

  test("elemen audio fallback diputar unmuted bila AudioContext tidak tersedia", async () => {
    const hiddenCalls: Array<{ muted: boolean | undefined }> = [];
    const h = createHarness({
      createAudioContext: () => null,
      attachHiddenAudioElement: (_stream, muted) => {
        hiddenCalls.push({ muted });
        return () => {
          // Cleanup dummy untuk unit test elemen audio fallback
        };
      },
    });
    const peer: VoiceParticipantView = {
      characterId: "char-peer",
      joined: true,
      publishing: true,
      mutedByHost: false,
      canSpeak: true,
      trackId: "voice-ROOM-char-peer",
    };

    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [peer],
    });
    h.client.handleServerMessage({
      type: "VOICE_SDP_OFFER",
      sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n",
      requiresImmediateRenegotiation: false,
      pulledTracks: [
        {
          characterId: "char-peer",
          mid: "1",
          trackId: "voice-ROOM-char-peer",
        },
      ],
    });
    await flushMicrotasks(8);
    h.createdPcs[0]?.emitRemoteTrack("1", new FakeTrack("remote-fallback"));

    expect(hiddenCalls).toEqual([{ muted: false }]);
    h.client.destroy();
  });

  test("handleVisibilityState(true) menjaga Open Mic tetap aktif dan melepas Push-to-Talk", async () => {
    const h = createHarness();
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });
    await flushMicrotasks(6);

    // Open Mic tetap aktif di latar belakang agar bisa mendengar dan menjawab
    h.client.setMuted(false);
    await flushMicrotasks(6);
    expect(h.client.getSnapshot().muted).toBe(false);

    h.client.handleVisibilityState(true);
    expect(h.client.getSnapshot().status).toBe("connected");
    expect(h.client.getSnapshot().muted).toBe(false);
    expect(h.client.getSnapshot().notice).toBeNull();

    h.client.handleVisibilityState(false);
    expect(h.client.getSnapshot().status).toBe("connected");
    expect(h.client.getSnapshot().muted).toBe(false);

    // PTT dilepas saat keluar tab agar tombol tahan tidak nyangkut
    h.client.setMuted(true);
    await flushMicrotasks(4);
    h.client.startPushToTalk();
    await flushMicrotasks(6);
    expect(h.client.getSnapshot().pttActive).toBe(true);
    h.client.handleVisibilityState(true);
    expect(h.client.getSnapshot().pttActive).toBe(false);
    expect(h.client.getSnapshot().status).toBe("connected");
    h.client.destroy();
  });

  test("interupsi OS membedakan onmute singkat (pulih otomatis), onmute lama (auto-mute), dan onended", async () => {
    const h = createHarness({ micMuteInterruptGraceMs: 40 });
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });
    await flushMicrotasks(6);

    h.client.setMuted(false);
    await flushMicrotasks(6);
    expect(h.client.getSnapshot().muted).toBe(false);

    // 1. onmute singkat diikuti onunmute (rekam layar / ganti headset) -> pulih otomatis
    const activeTrack = h.createdTracks[0];
    expect(activeTrack).toBeDefined();
    activeTrack?.onmute?.();
    expect(h.client.getSnapshot().muted).toBe(false);
    expect(h.client.getSnapshot().notice).toContain("dijeda sementara");
    activeTrack?.onunmute?.();
    expect(h.client.getSnapshot().muted).toBe(false);
    expect(h.client.getSnapshot().notice).toBeNull();

    // 2. onmute bertahan >= grace ms (telepon/WA/Discord) -> auto-mute rapi tanpa putus room
    activeTrack?.onmute?.();
    await new Promise((r) => setTimeout(r, 65));
    expect(h.client.getSnapshot().status).toBe("connected");
    expect(h.client.getSnapshot().muted).toBe(true);
    expect(h.client.getSnapshot().publishing).toBe(false);
    expect(h.client.getSnapshot().notice).toContain("aplikasi lain");

    // 3. setMuted(false) menghapus notice lama; mute manual tidak memicu notice aplikasi lain
    h.client.setMuted(false);
    await flushMicrotasks(6);
    expect(h.client.getSnapshot().muted).toBe(false);
    expect(h.client.getSnapshot().notice).toBeNull();
    h.client.setMuted(true);
    await flushMicrotasks(4);
    expect(h.client.getSnapshot().muted).toBe(true);
    expect(h.client.getSnapshot().notice ?? "").not.toContain("aplikasi lain");

    // 4. Interupsi onended langsung auto-mute dengan rapi
    h.client.setMuted(false);
    await flushMicrotasks(6);
    const secondTrack = h.createdTracks[h.createdTracks.length - 1];
    secondTrack?.onended?.();
    expect(h.client.getSnapshot().status).toBe("connected");
    expect(h.client.getSnapshot().muted).toBe(true);
    expect(h.client.getSnapshot().notice).toContain("aplikasi lain");
    h.client.destroy();
  });

  test("pagehide persisted=true mempertahankan sesi voice sedangkan persisted=false memutus penuh", async () => {
    const h = createHarness();
    const internal = h.client as unknown as {
      handlePageHide: (event?: { persisted?: boolean }) => void;
    };
    h.client.join();
    h.client.handleServerMessage({
      type: "VOICE_JOINED",
      iceServers: [],
      canSpeak: true,
      speakBlockedReason: null,
      speakBlockedMessage: null,
      participants: [],
    });
    await flushMicrotasks(6);

    internal.handlePageHide({ persisted: true });
    expect(h.client.getSnapshot().status).toBe("connected");

    internal.handlePageHide({ persisted: false });
    expect(h.client.getSnapshot().status).toBe("idle");
    h.client.destroy();
  });
});
