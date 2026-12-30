"use client";

import { RefreshCw, ShieldAlert } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { audioEngine } from "@/lib/audio";
import {
  broadcastSessionGuardEvent,
  isBetterAuthSessionActive,
  isLocalManualLogout,
  isProtectedRoute,
  parseSessionGuardEvent,
  resolveCrossTabAction,
  SESSION_GUARD_CHANNEL,
  SESSION_GUARD_STORAGE_KEY,
  SESSION_POLL_INTERVAL_MS,
  SESSION_REPLACED_REASON,
} from "@/lib/session-guard";

const MIN_CHECK_GAP_MS = 3_000;

function createTabId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function stopActiveAudio(): void {
  try {
    audioEngine.stopBgm();
    audioEngine.stopAmbience();
  } catch {
    // Abaikan error teardown audio saat berpindah state tab
  }
}

function isSameOriginProtectedApi(input: RequestInfo | URL): boolean {
  if (typeof window === "undefined") return false;
  const rawUrl =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.origin !== window.location.origin) return false;
    return (
      parsed.pathname.startsWith("/api/") &&
      !parsed.pathname.startsWith("/api/auth/")
    );
  } catch {
    return false;
  }
}

interface SessionGuardProps {
  children: ReactNode;
}

export function SessionGuard({ children }: SessionGuardProps) {
  const pathname = usePathname();
  const protectedRoute = isProtectedRoute(pathname);

  const tabIdRef = useRef<string | null>(null);
  if (tabIdRef.current === null) {
    tabIdRef.current = createTabId();
  }

  const [isTabLocked, setIsTabLocked] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const isTabLockedRef = useRef(false);
  const redirectingRef = useRef(false);
  const lastCheckAtRef = useRef(0);
  const inFlightCheckRef = useRef(false);
  const lastEventKeyRef = useRef<string | null>(null);
  const originalFetchRef = useRef<typeof window.fetch | null>(null);

  isTabLockedRef.current = isTabLocked;

  const redirectToLogin = useCallback((reason?: string) => {
    if (redirectingRef.current) return;
    redirectingRef.current = true;
    stopActiveAudio();
    setIsRedirecting(true);
    const target = reason
      ? `/login?reason=${encodeURIComponent(reason)}`
      : "/login";
    window.location.replace(target);
  }, []);

  const verifySession = useCallback(
    async (force = false) => {
      if (
        !protectedRoute ||
        isTabLockedRef.current ||
        redirectingRef.current ||
        isLocalManualLogout() ||
        inFlightCheckRef.current
      ) {
        return;
      }

      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < MIN_CHECK_GAP_MS) {
        return;
      }

      lastCheckAtRef.current = now;
      inFlightCheckRef.current = true;
      try {
        const fetcher = originalFetchRef.current ?? window.fetch.bind(window);
        const response = await fetcher("/api/auth/get-session", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        let payload: unknown = null;
        if (response.status >= 200 && response.status < 300) {
          payload = await response.json().catch(() => null);
        }

        const state = isBetterAuthSessionActive(response.status, payload);
        if (state === "revoked" && !isLocalManualLogout()) {
          redirectToLogin(SESSION_REPLACED_REASON);
        }
      } catch {
        // Kegagalan jaringan sesaat tidak boleh menendang pemain keluar
      } finally {
        inFlightCheckRef.current = false;
      }
    },
    [protectedRoute, redirectToLogin],
  );

  useEffect(() => {
    if (!protectedRoute) {
      redirectingRef.current = false;
      setIsTabLocked(false);
      setIsRedirecting(false);
      return;
    }

    const tabId = tabIdRef.current ?? createTabId();
    tabIdRef.current = tabId;

    const claimEvent = {
      type: "TAB_CLAIM" as const,
      tabId,
      seq: Date.now(),
    };
    broadcastSessionGuardEvent(claimEvent);

    const handleIncomingEvent = (raw: unknown) => {
      const event = parseSessionGuardEvent(raw);
      if (!event) return;
      const eventKey = `${event.type}:${event.tabId}:${event.seq}`;
      if (lastEventKeyRef.current === eventKey) return;
      lastEventKeyRef.current = eventKey;

      const action = resolveCrossTabAction(tabId, event);
      if (action === "lock") {
        stopActiveAudio();
        setIsTabLocked(true);
      } else if (action === "logout") {
        redirectToLogin();
      }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(SESSION_GUARD_CHANNEL);
        channel.onmessage = (msg) => handleIncomingEvent(msg.data);
      } catch {
        channel = null;
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== SESSION_GUARD_STORAGE_KEY || !event.newValue) return;
      handleIncomingEvent(event.newValue);
    };
    window.addEventListener("storage", handleStorage);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void verifySession(false);
      }
    };
    const handleFocus = () => {
      void verifySession(false);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void verifySession(false);
      }
    }, SESSION_POLL_INTERVAL_MS);

    const rawFetch = window.fetch;
    const baseFetch = rawFetch.bind(window);
    originalFetchRef.current = baseFetch;

    const observedFetch = Object.assign(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const response = await baseFetch(input, init);
        if (
          response.status === 401 &&
          isSameOriginProtectedApi(input) &&
          !isLocalManualLogout() &&
          !isTabLockedRef.current
        ) {
          redirectToLogin(SESSION_REPLACED_REASON);
        }
        return response;
      },
      rawFetch,
    ) as typeof window.fetch;
    window.fetch = observedFetch;

    return () => {
      channel?.close();
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(intervalId);
      if (window.fetch === observedFetch) {
        window.fetch = rawFetch;
      }
      originalFetchRef.current = null;
    };
  }, [protectedRoute, redirectToLogin, verifySession]);

  function handleTakeOver() {
    const tabId = tabIdRef.current ?? createTabId();
    tabIdRef.current = tabId;
    broadcastSessionGuardEvent({
      type: "TAB_CLAIM",
      tabId,
      seq: Date.now(),
    });
    setIsTabLocked(false);
    void verifySession(true);
  }

  if (protectedRoute && isRedirecting) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-night-900/95 p-6 text-center shadow-2xl shadow-black/60">
          <p className="text-sm font-medium text-slate-300">
            Mengarahkan ke halaman masuk...
          </p>
        </div>
      </main>
    );
  }

  if (protectedRoute && isTabLocked) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-amber-500/40 bg-night-900/95 p-7 text-center shadow-2xl shadow-black/60 backdrop-blur">
          <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/10 text-amber-300">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-50">
            Akun Aktif di Tab Lain
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Demi menjaga konsistensi progres dan mencegah konflik permainan,
            Aruji Quest hanya bisa aktif di satu tab dalam satu waktu. Audio dan
            sesi permainan di tab ini telah dihentikan.
          </p>
          <button
            type="button"
            onClick={handleTakeOver}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Gunakan di Tab Ini</span>
          </button>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
