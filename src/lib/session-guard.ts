export const SESSION_GUARD_CHANNEL = "aruji-quest:session-guard";
export const SESSION_GUARD_STORAGE_KEY = "aruji-quest:session-guard-event";
export const SESSION_REPLACED_REASON = "session_replaced";
export const PASSWORD_RESET_SUCCESS_REASON = "password_reset_success";
export const SESSION_POLL_INTERVAL_MS = 60_000;

export const PROTECTED_ROUTE_PREFIXES = [
  "/hub",
  "/create-character",
  "/adventure",
  "/dojo",
  "/practice",
  "/shop",
  "/history",
  "/multiplayer",
] as const;

export type SessionGuardEventType = "TAB_CLAIM" | "MANUAL_LOGOUT";

export interface SessionGuardBroadcastEvent {
  type: SessionGuardEventType;
  tabId: string;
  seq: number;
}

export type CrossTabAction = "lock" | "logout" | "ignore";
export type SessionCheckStatus = "active" | "revoked" | "unknown";

let localManualLogout = false;

export function markLocalManualLogout(): void {
  localManualLogout = true;
}

export function clearLocalManualLogout(): void {
  localManualLogout = false;
}

export function isLocalManualLogout(): boolean {
  return localManualLogout;
}

export function isProtectedRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const trimmed = pathname.trim();
  if (!trimmed.startsWith("/")) return false;
  const clean =
    trimmed.length > 1 && trimmed.endsWith("/")
      ? trimmed.slice(0, -1)
      : trimmed;

  return PROTECTED_ROUTE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

export function parseSessionGuardEvent(
  raw: unknown,
): SessionGuardBroadcastEvent | null {
  let candidate: unknown = raw;
  if (typeof raw === "string") {
    try {
      candidate = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!candidate || typeof candidate !== "object") return null;
  const record = candidate as Record<string, unknown>;
  if (record.type !== "TAB_CLAIM" && record.type !== "MANUAL_LOGOUT") {
    return null;
  }
  if (typeof record.tabId !== "string" || record.tabId.trim().length === 0) {
    return null;
  }
  if (typeof record.seq !== "number" || !Number.isFinite(record.seq)) {
    return null;
  }

  return {
    type: record.type,
    tabId: record.tabId,
    seq: record.seq,
  };
}

export function resolveCrossTabAction(
  currentTabId: string,
  event: SessionGuardBroadcastEvent,
): CrossTabAction {
  if (event.tabId === currentTabId) return "ignore";
  if (event.type === "TAB_CLAIM") return "lock";
  return "logout";
}

export function isBetterAuthSessionActive(
  status: number,
  payload: unknown,
): SessionCheckStatus {
  if (status === 401) return "revoked";
  if (status >= 200 && status < 300) {
    if (!payload || typeof payload !== "object") return "revoked";
    const sessionObj = (payload as Record<string, unknown>).session;
    if (!sessionObj || typeof sessionObj !== "object") return "revoked";
    const sessionId = (sessionObj as Record<string, unknown>).id;
    return typeof sessionId === "string" && sessionId.trim().length > 0
      ? "active"
      : "revoked";
  }
  return "unknown";
}

export interface HubAccountBanner {
  tone: "success" | "error";
  message: string;
}

export function getLoginNoticeMessage(
  reason: string | string[] | null | undefined,
  error?: string | string[] | null | undefined,
): string | null {
  const normalizedError = (Array.isArray(error) ? error[0] : error)
    ?.trim()
    .toLowerCase();
  if (normalizedError) {
    if (normalizedError === "account_not_linked") {
      return "Email ini sudah terdaftar dengan kata sandi. Masuk dengan kata sandi lalu tautkan Google di menu Akun pada Base Camp, atau gunakan Lupa Kata Sandi.";
    }
    if (
      normalizedError === "access_denied" ||
      normalizedError === "oauth_cancelled"
    ) {
      return "Proses masuk dengan Google dibatalkan.";
    }
    if (normalizedError === "email_doesn't_match") {
      return "Email akun Google tidak cocok dengan akun Aruji Quest Anda.";
    }
    if (
      normalizedError === "unable_to_link_account" ||
      normalizedError === "state_mismatch" ||
      normalizedError === "invalid_code"
    ) {
      return "Autentikasi Google gagal diproses. Silakan coba masuk kembali.";
    }
  }

  const normalized = Array.isArray(reason) ? reason[0] : reason;
  if (normalized === SESSION_REPLACED_REASON) {
    return "Sesi Anda telah berakhir karena akun ini baru saja masuk di perangkat lain atau masa sesi telah habis. Silakan masuk kembali.";
  }
  if (normalized === PASSWORD_RESET_SUCCESS_REASON) {
    return "Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.";
  }
  return null;
}

export function getHubAccountBanner(
  notice: string | string[] | null | undefined,
  error: string | string[] | null | undefined,
): HubAccountBanner | null {
  const normalizedNotice = (Array.isArray(notice) ? notice[0] : notice)
    ?.trim()
    .toLowerCase();
  if (normalizedNotice === "google_linked") {
    return {
      tone: "success",
      message: "Akun Google berhasil ditautkan ke akun Aruji Quest Anda.",
    };
  }

  const normalizedError = (Array.isArray(error) ? error[0] : error)
    ?.trim()
    .toLowerCase();
  if (normalizedError) {
    if (normalizedError === "email_doesn't_match") {
      return {
        tone: "error",
        message:
          "Email akun Google yang dipilih harus sama dengan email akun Aruji Quest Anda.",
      };
    }
    if (normalizedError === "account_already_linked_to_different_user") {
      return {
        tone: "error",
        message: "Akun Google tersebut sudah tertaut ke akun Aruji Quest lain.",
      };
    }
    if (
      normalizedError === "access_denied" ||
      normalizedError === "oauth_cancelled"
    ) {
      return {
        tone: "error",
        message: "Penautan akun Google dibatalkan.",
      };
    }
    return {
      tone: "error",
      message: "Gagal menautkan akun Google. Silakan coba lagi.",
    };
  }

  return null;
}

export function broadcastSessionGuardEvent(
  event: SessionGuardBroadcastEvent,
): void {
  if (typeof window === "undefined") return;

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(SESSION_GUARD_CHANNEL);
      channel.postMessage(event);
      channel.close();
    } catch {
      // Abaikan bila BroadcastChannel tidak tersedia di konteks ini
    }
  }

  try {
    window.localStorage.setItem(
      SESSION_GUARD_STORAGE_KEY,
      JSON.stringify(event),
    );
  } catch {
    // Abaikan bila storage diblokir oleh mode privat
  }
}

export function notifyManualLogout(tabId?: string): void {
  markLocalManualLogout();
  broadcastSessionGuardEvent({
    type: "MANUAL_LOGOUT",
    tabId: tabId ?? "logout",
    seq: Date.now(),
  });
}
