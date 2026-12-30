import { describe, expect, test } from "bun:test";
import {
  appendCappedHistory,
  canHostKickImmediately,
  checkRoomInviteCooldown,
  evaluateVoteKick,
  formatMultiplayerEmoteChatText,
  MP_EMOTE_CHAT_META,
  recordCommunityReport,
} from "./chat-room-logic";

describe("chat-room-logic", () => {
  test("appendCappedHistory mempertahankan pesan terbaru sesuai batas", () => {
    let list: number[] = [];
    for (let i = 1; i <= 5; i += 1) {
      list = appendCappedHistory(list, i, 3);
    }
    expect(list).toEqual([3, 4, 5]);
  });

  test("checkRoomInviteCooldown memblokir selama 30 detik", () => {
    const now = 1_700_000_000_000;
    expect(checkRoomInviteCooldown(null, now)).toEqual({ allowed: true });
    expect(checkRoomInviteCooldown(now - 30_000, now)).toEqual({
      allowed: true,
    });
    const blocked = checkRoomInviteCooldown(now - 10_000, now);
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.retryAfterMs).toBe(20_000);
    }
  });

  test("canHostKickImmediately mengizinkan kick bebas di lobby, dan hanya spam/AFK saat match", () => {
    expect(
      canHostKickImmediately({
        phase: "LOBBY",
        isHost: true,
        isTargetHost: false,
        targetSpamFlagged: false,
        targetConnected: true,
        targetMissedRounds: 0,
      }).allowed,
    ).toBe(true);

    expect(
      canHostKickImmediately({
        phase: "ROUND_ACTIVE",
        isHost: true,
        isTargetHost: false,
        targetSpamFlagged: false,
        targetConnected: true,
        targetMissedRounds: 1,
      }).allowed,
    ).toBe(false);

    expect(
      canHostKickImmediately({
        phase: "ROUND_ACTIVE",
        isHost: true,
        isTargetHost: false,
        targetSpamFlagged: true,
        targetConnected: true,
        targetMissedRounds: 0,
      }).allowed,
    ).toBe(true);

    expect(
      canHostKickImmediately({
        phase: "ROUND_ACTIVE",
        isHost: true,
        isTargetHost: false,
        targetSpamFlagged: false,
        targetConnected: true,
        targetMissedRounds: 2,
      }).allowed,
    ).toBe(true);
  });

  test("evaluateVoteKick menghitung kuorum mayoritas 4p/3p dan melindungi tim 2p normal", () => {
    const fourPlayers = [
      { characterId: "p1", dropped: false, connected: true },
      { characterId: "p2", dropped: false, connected: true },
      { characterId: "p3", dropped: false, connected: true },
      { characterId: "p4", dropped: false, connected: true },
    ];

    const first = evaluateVoteKick({
      phase: "ROUND_ACTIVE",
      voterId: "p1",
      targetId: "p4",
      targetSpamFlagged: false,
      targetConnected: true,
      targetMissedRounds: 0,
      activePlayers: fourPlayers,
      existingVoterIds: [],
    });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.requiredVotes).toBe(2);
      expect(first.passed).toBe(false);
    }

    const second = evaluateVoteKick({
      phase: "ROUND_ACTIVE",
      voterId: "p2",
      targetId: "p4",
      targetSpamFlagged: false,
      targetConnected: true,
      targetMissedRounds: 0,
      activePlayers: fourPlayers,
      existingVoterIds: ["p1"],
    });
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.passed).toBe(true);
    }

    const twoPlayers = fourPlayers.slice(0, 2);
    const blockedTwo = evaluateVoteKick({
      phase: "ROUND_ACTIVE",
      voterId: "p1",
      targetId: "p2",
      targetSpamFlagged: false,
      targetConnected: true,
      targetMissedRounds: 0,
      activePlayers: twoPlayers,
      existingVoterIds: [],
    });
    expect(blockedTwo.ok).toBe(false);

    const spamTwo = evaluateVoteKick({
      phase: "ROUND_ACTIVE",
      voterId: "p1",
      targetId: "p2",
      targetSpamFlagged: true,
      targetConnected: true,
      targetMissedRounds: 0,
      activePlayers: twoPlayers,
      existingVoterIds: [],
    });
    expect(spamTwo.ok).toBe(true);
    if (spamTwo.ok) {
      expect(spamTwo.requiredVotes).toBe(1);
      expect(spamTwo.passed).toBe(true);
    }
  });

  test("recordCommunityReport memicu sanksi pada 3 pelapor unik dalam 10 menit", () => {
    const now = 1_700_000_000_000;
    const windowMs = 600_000;

    const r1 = recordCommunityReport({
      existingReports: [
        { reporterId: "old", messageId: "m0", reportedAt: now - 700_000 },
      ],
      reporterId: "u1",
      messageId: "m1",
      nowMs: now,
      windowMs,
      threshold: 3,
    });
    expect(r1.count).toBe(1);
    expect(r1.thresholdReached).toBe(false);

    const dup = recordCommunityReport({
      existingReports: r1.reports,
      reporterId: "u1",
      messageId: "m2",
      nowMs: now + 1_000,
      windowMs,
      threshold: 3,
    });
    expect(dup.duplicate).toBe(true);
    expect(dup.count).toBe(1);

    const r2 = recordCommunityReport({
      existingReports: r1.reports,
      reporterId: "u2",
      messageId: "m1",
      nowMs: now + 2_000,
      windowMs,
      threshold: 3,
    });
    expect(r2.count).toBe(2);
    expect(r2.thresholdReached).toBe(false);

    const r3 = recordCommunityReport({
      existingReports: r2.reports,
      reporterId: "u3",
      messageId: "m1",
      nowMs: now + 3_000,
      windowMs,
      threshold: 3,
    });
    expect(r3.count).toBe(3);
    expect(r3.thresholdReached).toBe(true);
  });

  test("formatMultiplayerEmoteChatText memetakan seluruh 14 emote multiplayer ke shortcode WebP + label", () => {
    const ids = Object.keys(MP_EMOTE_CHAT_META);
    expect(ids.length).toBe(14);
    for (const id of ids) {
      const formatted = formatMultiplayerEmoteChatText(id);
      expect(formatted).not.toBeNull();
      expect(formatted).toMatch(/^:[a-z0-9-]+: .+ \(.+\)$/);
    }
    expect(formatMultiplayerEmoteChatText("tidak-ada")).toBeNull();
  });
});
