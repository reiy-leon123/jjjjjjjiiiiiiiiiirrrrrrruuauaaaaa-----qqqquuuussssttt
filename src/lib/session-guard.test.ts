import { describe, expect, it } from "bun:test";
import {
  getHubAccountBanner,
  getLoginNoticeMessage,
  isBetterAuthSessionActive,
  isProtectedRoute,
  PASSWORD_RESET_SUCCESS_REASON,
  parseSessionGuardEvent,
  resolveCrossTabAction,
  SESSION_REPLACED_REASON,
} from "./session-guard";

describe("isProtectedRoute", () => {
  it("menganggap seluruh rute privat dan turunannya sebagai terlindungi", () => {
    expect(isProtectedRoute("/hub")).toBe(true);
    expect(isProtectedRoute("/hub/")).toBe(true);
    expect(isProtectedRoute("/create-character")).toBe(true);
    expect(isProtectedRoute("/adventure/N5")).toBe(true);
    expect(isProtectedRoute("/dojo")).toBe(true);
    expect(isProtectedRoute("/practice")).toBe(true);
    expect(isProtectedRoute("/shop")).toBe(true);
    expect(isProtectedRoute("/history")).toBe(true);
    expect(isProtectedRoute("/multiplayer")).toBe(true);
    expect(isProtectedRoute("/multiplayer/coop/ABC123")).toBe(true);
  });

  it("mengizinkan rute publik dan rute tak dikenal tanpa mengunci tab", () => {
    expect(isProtectedRoute("/")).toBe(false);
    expect(isProtectedRoute("/login")).toBe(false);
    expect(isProtectedRoute("/register")).toBe(false);
    expect(isProtectedRoute("/forgot-password")).toBe(false);
    expect(isProtectedRoute("/reset-password")).toBe(false);
    expect(isProtectedRoute("/credits")).toBe(false);
    expect(isProtectedRoute("/privacy")).toBe(false);
    expect(isProtectedRoute("/terms")).toBe(false);
    expect(isProtectedRoute("/api/auth/get-session")).toBe(false);
    expect(isProtectedRoute("/random")).toBe(false);
    expect(isProtectedRoute(null)).toBe(false);
    expect(isProtectedRoute(undefined)).toBe(false);
    expect(isProtectedRoute("")).toBe(false);
  });
});

describe("parseSessionGuardEvent & resolveCrossTabAction", () => {
  it("memvalidasi event object maupun JSON string dan menolak payload cacat", () => {
    const valid = parseSessionGuardEvent(
      JSON.stringify({ type: "TAB_CLAIM", tabId: "tab-2", seq: 123 }),
    );
    expect(valid).toEqual({ type: "TAB_CLAIM", tabId: "tab-2", seq: 123 });

    expect(parseSessionGuardEvent("{not-json")).toBeNull();
    expect(
      parseSessionGuardEvent({ type: "UNKNOWN", tabId: "tab-2", seq: 123 }),
    ).toBeNull();
    expect(
      parseSessionGuardEvent({ type: "TAB_CLAIM", tabId: "", seq: 123 }),
    ).toBeNull();
    expect(
      parseSessionGuardEvent({
        type: "MANUAL_LOGOUT",
        tabId: "tab-2",
        seq: NaN,
      }),
    ).toBeNull();
  });

  it("mengabaikan event dari tab sendiri dan bertindak tepat pada tab lain", () => {
    expect(
      resolveCrossTabAction("tab-1", {
        type: "TAB_CLAIM",
        tabId: "tab-1",
        seq: 1,
      }),
    ).toBe("ignore");

    expect(
      resolveCrossTabAction("tab-1", {
        type: "TAB_CLAIM",
        tabId: "tab-2",
        seq: 2,
      }),
    ).toBe("lock");

    expect(
      resolveCrossTabAction("tab-1", {
        type: "MANUAL_LOGOUT",
        tabId: "tab-2",
        seq: 3,
      }),
    ).toBe("logout");
  });
});

describe("isBetterAuthSessionActive", () => {
  it("mengenali sesi aktif, tercabut (200 null / 401), dan error server", () => {
    expect(isBetterAuthSessionActive(200, { session: { id: "sess-1" } })).toBe(
      "active",
    );
    expect(isBetterAuthSessionActive(200, null)).toBe("revoked");
    expect(isBetterAuthSessionActive(200, {})).toBe("revoked");
    expect(isBetterAuthSessionActive(200, { session: { id: "" } })).toBe(
      "revoked",
    );
    expect(isBetterAuthSessionActive(401, null)).toBe("revoked");
    expect(isBetterAuthSessionActive(500, null)).toBe("unknown");
    expect(isBetterAuthSessionActive(503, { error: "temp" })).toBe("unknown");
  });
});

describe("getLoginNoticeMessage", () => {
  it("mengembalikan pesan peringatan untuk session_replaced, password_reset_success, dan error OAuth", () => {
    const msg = getLoginNoticeMessage(SESSION_REPLACED_REASON);
    expect(msg).toContain("perangkat lain");
    expect(getLoginNoticeMessage([SESSION_REPLACED_REASON])).toBe(msg);
    expect(getLoginNoticeMessage(PASSWORD_RESET_SUCCESS_REASON)).toContain(
      "berhasil diperbarui",
    );
    expect(getLoginNoticeMessage(null, "account_not_linked")).toContain(
      "terdaftar dengan kata sandi",
    );
    expect(getLoginNoticeMessage(null, "access_denied")).toContain(
      "dibatalkan",
    );
    expect(getLoginNoticeMessage(null, "email_doesn't_match")).toContain(
      "tidak cocok",
    );
    expect(getLoginNoticeMessage("other")).toBeNull();
    expect(getLoginNoticeMessage(null)).toBeNull();
    expect(getLoginNoticeMessage(undefined)).toBeNull();
  });
});

describe("getHubAccountBanner", () => {
  it("memetakan notice dan error callback penautan Google di Hub", () => {
    expect(getHubAccountBanner("google_linked", null)).toEqual({
      tone: "success",
      message: "Akun Google berhasil ditautkan ke akun Aruji Quest Anda.",
    });
    expect(getHubAccountBanner(null, "email_doesn't_match")?.tone).toBe(
      "error",
    );
    expect(
      getHubAccountBanner(null, "account_already_linked_to_different_user")
        ?.message,
    ).toContain("akun Aruji Quest lain");
    expect(getHubAccountBanner(null, "access_denied")?.message).toContain(
      "dibatalkan",
    );
    expect(getHubAccountBanner(null, "1")?.tone).toBe("error");
    expect(getHubAccountBanner(null, null)).toBeNull();
  });
});
