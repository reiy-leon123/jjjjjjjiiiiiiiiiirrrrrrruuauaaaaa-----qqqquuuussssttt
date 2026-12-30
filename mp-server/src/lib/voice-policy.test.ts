import { describe, expect, test } from "bun:test";
import {
  areCharactersMutuallyBlocked,
  claimVoiceSession,
  estimateVoiceEgressBytes,
  evaluateVoiceSpeakPermission,
  filterSubscribableVoiceTargets,
  getVoiceMonthKey,
  isMonthlyVoiceCapReached,
  isVoiceAllowedInRoom,
  parseActiveVoiceSessions,
  recordVoiceUsage,
  releaseVoiceSession,
  resolveMonthlyCapBytes,
  VOICE_BYTES_PER_GB,
  VOICE_DEFAULT_MONTHLY_CAP_GB,
  VOICE_SESSION_STALE_MS,
  type VoiceQuotaState,
} from "./voice-policy";

describe("voice-policy", () => {
  test("isVoiceAllowedInRoom menolak ranked dan saat belum terkonfigurasi", () => {
    expect(isVoiceAllowedInRoom("coop", true)).toBe(true);
    expect(isVoiceAllowedInRoom("versus_friendly", true)).toBe(true);
    expect(isVoiceAllowedInRoom("versus_ranked", true)).toBe(false);
    expect(isVoiceAllowedInRoom("coop", false)).toBe(false);
    expect(isVoiceAllowedInRoom("versus_friendly", false)).toBe(false);
  });

  test("evaluateVoiceSpeakPermission menegakkan Co-op publik vs privat vs friendly vs ranked", () => {
    const newAccountClaims = {
      canGlobalChat: false,
      isModerator: false,
      mutedUntil: null,
      isChatBanned: false,
    };
    const veteranClaims = {
      ...newAccountClaims,
      canGlobalChat: true,
    };

    const pubBlocked = evaluateVoiceSpeakPermission({
      roomType: "coop",
      isPublicCoop: true,
      mutedByHost: false,
      chatClaims: newAccountClaims,
    });
    expect(pubBlocked.canSpeak).toBe(false);
    if (!pubBlocked.canSpeak) {
      expect(pubBlocked.reason).toBe("public_coop_gate");
    }

    expect(
      evaluateVoiceSpeakPermission({
        roomType: "coop",
        isPublicCoop: true,
        mutedByHost: false,
        chatClaims: veteranClaims,
      }).canSpeak,
    ).toBe(true);

    expect(
      evaluateVoiceSpeakPermission({
        roomType: "coop",
        isPublicCoop: false,
        mutedByHost: false,
        chatClaims: newAccountClaims,
      }).canSpeak,
    ).toBe(true);

    expect(
      evaluateVoiceSpeakPermission({
        roomType: "versus_friendly",
        isPublicCoop: false,
        mutedByHost: false,
        chatClaims: newAccountClaims,
      }).canSpeak,
    ).toBe(true);

    const ranked = evaluateVoiceSpeakPermission({
      roomType: "versus_ranked",
      isPublicCoop: false,
      mutedByHost: false,
      chatClaims: veteranClaims,
    });
    expect(ranked.canSpeak).toBe(false);
    if (!ranked.canSpeak) {
      expect(ranked.reason).toBe("ranked_disabled");
    }
  });

  test("evaluateVoiceSpeakPermission menegakkan sanksi global, freshSanction, dan host mute", () => {
    const nowMs = 1_700_000_000_000;
    const baseClaims = {
      canGlobalChat: true,
      isModerator: false,
      mutedUntil: null,
      isChatBanned: false,
    };

    const banned = evaluateVoiceSpeakPermission({
      roomType: "coop",
      isPublicCoop: false,
      mutedByHost: false,
      chatClaims: { ...baseClaims, isChatBanned: true },
      nowMs,
    });
    expect(banned.canSpeak).toBe(false);
    if (!banned.canSpeak) expect(banned.reason).toBe("chat_banned");

    const muted = evaluateVoiceSpeakPermission({
      roomType: "coop",
      isPublicCoop: false,
      mutedByHost: false,
      chatClaims: { ...baseClaims, mutedUntil: nowMs + 60_000 },
      nowMs,
    });
    expect(muted.canSpeak).toBe(false);
    if (!muted.canSpeak) expect(muted.reason).toBe("chat_muted");

    expect(
      evaluateVoiceSpeakPermission({
        roomType: "coop",
        isPublicCoop: false,
        mutedByHost: false,
        chatClaims: { ...baseClaims, mutedUntil: nowMs - 1_000 },
        nowMs,
      }).canSpeak,
    ).toBe(true);

    // freshSanction menimpa JWT lama saat mute baru diterapkan
    const freshMuted = evaluateVoiceSpeakPermission({
      roomType: "coop",
      isPublicCoop: false,
      mutedByHost: false,
      chatClaims: baseClaims,
      freshSanction: { isPermanentBan: false, mutedUntil: nowMs + 120_000 },
      nowMs,
    });
    expect(freshMuted.canSpeak).toBe(false);
    if (!freshMuted.canSpeak) expect(freshMuted.reason).toBe("chat_muted");

    // freshSanction menimpa JWT lama saat unmute sudah dilakukan
    expect(
      evaluateVoiceSpeakPermission({
        roomType: "coop",
        isPublicCoop: false,
        mutedByHost: false,
        chatClaims: { ...baseClaims, isChatBanned: true },
        freshSanction: { isPermanentBan: false, mutedUntil: null },
        nowMs,
      }).canSpeak,
    ).toBe(true);

    const hostMuted = evaluateVoiceSpeakPermission({
      roomType: "coop",
      isPublicCoop: false,
      mutedByHost: true,
      chatClaims: baseClaims,
      nowMs,
    });
    expect(hostMuted.canSpeak).toBe(false);
    if (!hostMuted.canSpeak) expect(hostMuted.reason).toBe("host_muted");
  });

  test("blokir 2 arah menyaring target subscribe secara simetris", () => {
    const blocks = new Map<string, ReadonlySet<string>>([
      ["char-a", new Set(["char-b"])],
    ]);

    expect(areCharactersMutuallyBlocked("char-a", "char-b", blocks)).toBe(true);
    expect(areCharactersMutuallyBlocked("char-b", "char-a", blocks)).toBe(true);
    expect(areCharactersMutuallyBlocked("char-a", "char-c", blocks)).toBe(
      false,
    );
    expect(areCharactersMutuallyBlocked("char-a", "char-a", blocks)).toBe(
      false,
    );

    expect(
      filterSubscribableVoiceTargets(
        "char-a",
        ["char-a", "char-b", "char-c", "char-c", "char-d"],
        blocks,
      ),
    ).toEqual(["char-c", "char-d"]);

    expect(
      filterSubscribableVoiceTargets(
        "char-b",
        ["char-a", "char-b", "char-c"],
        blocks,
      ),
    ).toEqual(["char-c"]);
  });

  test("estimasi egress dan Hard Cap bulanan 800 GB", () => {
    expect(resolveMonthlyCapBytes(undefined)).toBe(
      VOICE_DEFAULT_MONTHLY_CAP_GB * VOICE_BYTES_PER_GB,
    );
    expect(resolveMonthlyCapBytes("invalid")).toBe(
      VOICE_DEFAULT_MONTHLY_CAP_GB * VOICE_BYTES_PER_GB,
    );
    expect(resolveMonthlyCapBytes("-5")).toBe(
      VOICE_DEFAULT_MONTHLY_CAP_GB * VOICE_BYTES_PER_GB,
    );
    expect(resolveMonthlyCapBytes("0")).toBe(0);
    expect(resolveMonthlyCapBytes("500")).toBe(500 * VOICE_BYTES_PER_GB);

    expect(getVoiceMonthKey(Date.UTC(2026, 11, 30, 12, 0, 0))).toBe("2026-12");
    expect(getVoiceMonthKey(Date.UTC(2027, 0, 1, 0, 0, 0))).toBe("2027-01");

    expect(estimateVoiceEgressBytes(10, 3)).toBe(105_000);
    expect(estimateVoiceEgressBytes(-5, 3)).toBe(0);
    expect(estimateVoiceEgressBytes(10, 0)).toBe(0);

    const cap = 800 * VOICE_BYTES_PER_GB;
    expect(isMonthlyVoiceCapReached(cap - 1, cap)).toBe(false);
    expect(isMonthlyVoiceCapReached(cap, cap)).toBe(true);
    expect(isMonthlyVoiceCapReached(0, 0)).toBe(true);
  });

  test("batas 1 sesi aktif per characterId, ICE reconnect room sama, stale prune, dan cap check", () => {
    const nowMs = 1_700_000_000_000;
    const capBytes = 100_000;
    const initial: VoiceQuotaState = {
      monthKey: "2026-12",
      estimatedBytes: 0,
      activeSessions: {},
    };

    const claim1 = claimVoiceSession(initial, {
      characterId: "c-1",
      roomType: "coop",
      roomCode: "ABC123",
      sfuSessionId: "sfu-1",
      capBytes,
      nowMs,
    });
    expect(claim1.allowed).toBe(true);
    if (!claim1.allowed) return;
    expect(claim1.previousSfuSessionId).toBeNull();

    // Ditolak jika mencoba membuka sesi di room berbeda
    const claimOtherRoom = claimVoiceSession(claim1.nextState, {
      characterId: "c-1",
      roomType: "versus",
      roomCode: "XYZ789",
      sfuSessionId: "sfu-2",
      capBytes,
      nowMs: nowMs + 1_000,
    });
    expect(claimOtherRoom.allowed).toBe(false);
    if (!claimOtherRoom.allowed) {
      expect(claimOtherRoom.reason).toBe("session_already_active");
    }

    // Diizinkan saat reconnect di room yang sama
    const reconnect = claimVoiceSession(claim1.nextState, {
      characterId: "c-1",
      roomType: "coop",
      roomCode: "ABC123",
      sfuSessionId: "sfu-1b",
      capBytes,
      nowMs: nowMs + 2_000,
    });
    expect(reconnect.allowed).toBe(true);
    if (!reconnect.allowed) return;
    expect(reconnect.previousSfuSessionId).toBe("sfu-1");

    // Diizinkan setelah sesi lama stale (> 15 menit)
    const afterStale = claimVoiceSession(reconnect.nextState, {
      characterId: "c-1",
      roomType: "versus",
      roomCode: "XYZ789",
      sfuSessionId: "sfu-3",
      capBytes,
      nowMs: nowMs + 2_000 + VOICE_SESSION_STALE_MS + 1,
    });
    expect(afterStale.allowed).toBe(true);
    if (!afterStale.allowed) return;

    // Release membebaskan sesi untuk room lain & menambah estimasi egress
    const released = releaseVoiceSession(afterStale.nextState, {
      characterId: "c-1",
      roomType: "versus",
      roomCode: "XYZ789",
      durationSec: 10,
      activeListeners: 1,
      capBytes,
      nowMs: nowMs + 20_000,
    });
    expect(released.released).toBe(true);
    expect(released.addedBytes).toBe(35_000);
    expect(released.nextState.activeSessions["c-1"]).toBeUndefined();

    // Tambah penggunaan hingga melewati Hard Cap
    const usage = recordVoiceUsage(released.nextState, {
      durationSec: 20,
      activeListeners: 1,
      capBytes,
      nowMs: nowMs + 30_000,
    });
    expect(usage.addedBytes).toBe(70_000);
    expect(usage.capReached).toBe(true);

    const cappedClaim = claimVoiceSession(usage.nextState, {
      characterId: "c-2",
      roomType: "coop",
      roomCode: "DEF456",
      capBytes,
      nowMs: nowMs + 31_000,
    });
    expect(cappedClaim.allowed).toBe(false);
    if (!cappedClaim.allowed) {
      expect(cappedClaim.reason).toBe("monthly_cap_reached");
    }

    expect(parseActiveVoiceSessions("{broken-json")).toEqual({});
  });
});
