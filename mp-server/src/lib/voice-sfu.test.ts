import { describe, expect, test } from "bun:test";
import {
  addSfuTracks,
  buildVoiceTrackName,
  closeSfuTracks,
  createKeyedSerialQueue,
  createSfuSession,
  generateIceServers,
  isVoiceConfigured,
  renegotiateSfuSession,
  resolveVoiceSfuConfig,
  type VoiceSfuConfig,
} from "./voice-sfu";

const TEST_CONFIG: VoiceSfuConfig = {
  appId: "sfu-app-123",
  apiToken: "super-secret-sfu-token",
  turnKeyId: "turn-key-456",
  turnApiToken: "super-secret-turn-token",
};

describe("voice-sfu", () => {
  test("resolveVoiceSfuConfig fail-closed jika ada secret kosong", () => {
    expect(resolveVoiceSfuConfig({})).toBeNull();
    expect(
      resolveVoiceSfuConfig({
        CF_REALTIME_APP_ID: "app",
        CF_REALTIME_API_TOKEN: "tok",
        CF_TURN_KEY_ID: "key",
        CF_TURN_API_TOKEN: "   ",
      }),
    ).toBeNull();
    expect(
      isVoiceConfigured({
        CF_REALTIME_APP_ID: "app",
        CF_REALTIME_API_TOKEN: "tok",
        CF_TURN_KEY_ID: "key",
      }),
    ).toBe(false);
    expect(
      isVoiceConfigured({
        CF_REALTIME_APP_ID: "app",
        CF_REALTIME_API_TOKEN: "tok",
        CF_TURN_KEY_ID: "key",
        CF_TURN_API_TOKEN: "turn-tok",
      }),
    ).toBe(true);
    expect(buildVoiceTrackName("ABC123", "char-9")).toBe("voice-ABC123-char-9");
    expect(buildVoiceTrackName("ABC123", "char-9", 1)).toBe(
      "voice-ABC123-char-9",
    );
    expect(buildVoiceTrackName("ABC123", "char-9", 2)).toBe(
      "voice-ABC123-char-9-2",
    );
  });

  test("generateIceServers menormalisasi objek tunggal maupun array", async () => {
    const singleFetch: typeof fetch = async (input, init) => {
      expect(String(input)).toContain(
        "/turn/keys/turn-key-456/credentials/generate-ice-servers",
      );
      expect(new Headers(init?.headers).get("Authorization")).toBe(
        `Bearer ${TEST_CONFIG.turnApiToken}`,
      );
      return Response.json({
        iceServers: {
          urls: ["stun:stun.cloudflare.com:3478"],
          username: "u1",
          credential: "c1",
        },
      });
    };

    const single = await generateIceServers(
      TEST_CONFIG,
      { ttl: 3600, customIdentifier: "char-1" },
      { fetchImpl: singleFetch },
    );
    expect(single.ok).toBe(true);
    if (single.ok) {
      expect(single.data.iceServers).toHaveLength(1);
      expect(single.data.iceServers[0]?.username).toBe("u1");
    }

    const arrayFetch: typeof fetch = async () =>
      Response.json({
        iceServers: [
          { urls: "stun:stun.cloudflare.com:3478" },
          { urls: ["turn:turn.cloudflare.com:3478"], username: "u2" },
        ],
      });

    const arr = await generateIceServers(TEST_CONFIG, undefined, {
      fetchImpl: arrayFetch,
    });
    expect(arr.ok).toBe(true);
    if (arr.ok) {
      expect(arr.data.iceServers).toHaveLength(2);
    }
  });

  test("operasi sesi SFU: create, addTracks, renegotiate, dan closeTracks force=true", async () => {
    const calls: Array<{ url: string; method: string; body?: unknown }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method, body });

      if (url.endsWith("/sessions/new")) {
        return Response.json({ sessionId: "sess-1" });
      }
      if (url.endsWith("/tracks/new")) {
        return Response.json({
          requiresImmediateRenegotiation: true,
          sessionDescription: { type: "offer", sdp: "v=0" },
          tracks: [{ location: "remote", mid: "0", trackName: "t1" }],
        });
      }
      if (url.endsWith("/renegotiate")) {
        return Response.json({});
      }
      if (url.endsWith("/tracks/close")) {
        return Response.json({
          requiresImmediateRenegotiation: false,
          tracks: [{ mid: "0" }],
        });
      }
      return new Response("Not Found", { status: 404 });
    };

    const sess = await createSfuSession(TEST_CONFIG, { fetchImpl: mockFetch });
    expect(sess).toEqual({ ok: true, data: { sessionId: "sess-1" } });

    const added = await addSfuTracks(
      TEST_CONFIG,
      "sess-1",
      {
        tracks: [
          {
            location: "remote",
            sessionId: "sess-other",
            trackName: "voice-ABC123-c2",
          },
        ],
      },
      { fetchImpl: mockFetch },
    );
    expect(added.ok).toBe(true);
    if (added.ok) {
      expect(added.data.requiresImmediateRenegotiation).toBe(true);
      expect(added.data.tracks[0]?.mid).toBe("0");
    }

    const reneg = await renegotiateSfuSession(
      TEST_CONFIG,
      "sess-1",
      { type: "answer", sdp: "v=0" },
      { fetchImpl: mockFetch },
    );
    expect(reneg).toEqual({ ok: true, data: { ok: true } });

    const closed = await closeSfuTracks(
      TEST_CONFIG,
      "sess-1",
      { tracks: [{ mid: "0" }], force: true },
      { fetchImpl: mockFetch },
    );
    expect(closed.ok).toBe(true);

    expect(calls[3]?.method).toBe("PUT");
    expect(calls[3]?.body).toEqual({ tracks: [{ mid: "0" }], force: true });
  });

  test("error upstream dan timeout tidak membocorkan secret token", async () => {
    const errFetch: typeof fetch = async () =>
      new Response(`Unauthorized ${TEST_CONFIG.apiToken}`, { status: 401 });
    const errRes = await createSfuSession(TEST_CONFIG, { fetchImpl: errFetch });
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) {
      expect(errRes.code).toBe("UPSTREAM_ERROR");
      expect(errRes.message).not.toContain(TEST_CONFIG.apiToken);
    }

    const abortFetch: typeof fetch = async () => {
      const e = new Error("The operation was aborted");
      e.name = "AbortError";
      throw e;
    };
    const timeoutRes = await createSfuSession(TEST_CONFIG, {
      fetchImpl: abortFetch,
    });
    expect(timeoutRes.ok).toBe(false);
    if (!timeoutRes.ok) {
      expect(timeoutRes.code).toBe("TIMEOUT");
      expect(timeoutRes.message).not.toContain(TEST_CONFIG.apiToken);
    }

    const notReadyFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          errorCode: "session_error",
          errorDescription: `Session is not ready yet (${TEST_CONFIG.apiToken})`,
        }),
        { status: 425, headers: { "Content-Type": "application/json" } },
      );
    const notReadyRes = await addSfuTracks(
      TEST_CONFIG,
      "sess-1",
      { tracks: [{ location: "local", mid: "0", trackName: "t1" }] },
      { fetchImpl: notReadyFetch },
    );
    expect(notReadyRes.ok).toBe(false);
    if (!notReadyRes.ok) {
      expect(notReadyRes.status).toBe(425);
      expect(notReadyRes.upstreamErrorCode).toBe("session_error");
      expect(notReadyRes.upstreamErrorDescription).toBeUndefined();
    }
  });

  test("createKeyedSerialQueue menserialisasi per kunci dan tahan error", async () => {
    const queue = createKeyedSerialQueue();
    const events: string[] = [];

    const first = queue.enqueue("sess-a", async () => {
      events.push("a1-start");
      await new Promise((resolve) => setTimeout(resolve, 25));
      events.push("a1-end");
      throw new Error("boom");
    });

    const second = queue.enqueue("sess-a", async () => {
      events.push("a2-start");
      return "ok";
    });

    const otherSession = queue.enqueue("sess-b", async () => {
      events.push("b1-start");
      return "parallel";
    });

    await expect(first).rejects.toThrow("boom");
    expect(await second).toBe("ok");
    expect(await otherSession).toBe("parallel");
    expect(events.indexOf("a1-end")).toBeLessThan(events.indexOf("a2-start"));
    expect(events.indexOf("b1-start")).toBeLessThan(events.indexOf("a1-end"));
  });
});
