"use client";

import { RotateCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getTurnstileScriptRetryDelayMs,
  TURNSTILE_SCRIPT_URL,
  type TurnstileAction,
} from "@/lib/turnstile";

type TurnstileWidgetId = string;
type ScriptStatus = "loading" | "ready" | "error";

const TURNSTILE_SCRIPT_ID = "cf-turnstile-api";
const SCRIPT_LOAD_ERROR_MESSAGE =
  "Skrip verifikasi Cloudflare gagal dimuat. Jika memakai data seluler, ketuk Muat Ulang, ganti ke Wi-Fi, atau aktifkan DNS Pribadi (one.one.one.one / dns.google).";

interface TurnstileRenderOptions {
  sitekey: string;
  action: TurnstileAction;
  theme?: "dark" | "light" | "auto";
  size?: "normal" | "flexible" | "compact";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "timeout-callback"?: () => void;
  "error-callback"?: () => void;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: TurnstileRenderOptions,
  ) => TurnstileWidgetId;
  reset: (widgetId?: TurnstileWidgetId) => void;
  remove: (widgetId?: TurnstileWidgetId) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

interface TurnstileWidgetProps {
  siteKey: string;
  action: TurnstileAction;
  resetSignal: number;
  onTokenChange: (token: string) => void;
  onErrorChange?: (message: string | null) => void;
}

export function TurnstileWidget({
  siteKey,
  action,
  resetSignal,
  onTokenChange,
  onErrorChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const lastResetSignalRef = useRef(resetSignal);
  const onTokenChangeRef = useRef(onTokenChange);
  const onErrorChangeRef = useRef(onErrorChange);

  const [scriptStatus, setScriptStatus] = useState<ScriptStatus>("loading");
  const [loadAttempt, setLoadAttempt] = useState(1);
  const [loadCycle, setLoadCycle] = useState(0);
  const [widgetCanRetry, setWidgetCanRetry] = useState(false);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
    onErrorChangeRef.current = onErrorChange;
  }, [onTokenChange, onErrorChange]);

  const triggerScriptReload = useCallback(() => {
    onTokenChangeRef.current("");
    onErrorChangeRef.current?.(null);
    setWidgetCanRetry(false);
    setScriptStatus("loading");
    setLoadAttempt(1);
    setLoadCycle((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (window.turnstile?.render) {
      setScriptStatus("ready");
      onErrorChangeRef.current?.(null);
      return;
    }

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attachedScript: HTMLScriptElement | null = null;
    let currentAttempt = 1;

    const detachListeners = () => {
      if (!attachedScript) return;
      attachedScript.removeEventListener("load", handleLoad);
      attachedScript.removeEventListener("error", handleError);
      attachedScript = null;
    };

    const handleLoad = () => {
      if (attachedScript) {
        attachedScript.dataset.cfStatus = "loaded";
      }
      detachListeners();
      if (cancelled) return;
      if (window.turnstile?.render) {
        setScriptStatus("ready");
        onErrorChangeRef.current?.(null);
        return;
      }
      handleError();
    };

    const handleError = () => {
      const failedScript = attachedScript;
      detachListeners();
      if (failedScript) {
        failedScript.dataset.cfStatus = "error";
        failedScript.remove();
      }
      if (cancelled) return;

      onTokenChangeRef.current("");
      const nextDelayMs = getTurnstileScriptRetryDelayMs(currentAttempt);
      if (nextDelayMs !== null) {
        currentAttempt += 1;
        setLoadAttempt(currentAttempt);
        setScriptStatus("loading");
        retryTimer = setTimeout(() => {
          retryTimer = null;
          if (!cancelled) {
            loadScript();
          }
        }, nextDelayMs);
        return;
      }

      setScriptStatus("error");
      onErrorChangeRef.current?.(SCRIPT_LOAD_ERROR_MESSAGE);
    };

    const loadScript = () => {
      if (cancelled) return;
      if (window.turnstile?.render) {
        setScriptStatus("ready");
        onErrorChangeRef.current?.(null);
        return;
      }

      const existing = document.getElementById(
        TURNSTILE_SCRIPT_ID,
      ) as HTMLScriptElement | null;
      if (existing) {
        if (existing.dataset.cfStatus === "loading") {
          attachedScript = existing;
          existing.addEventListener("load", handleLoad, { once: true });
          existing.addEventListener("error", handleError, { once: true });
          return;
        }
        existing.remove();
      }

      const script = document.createElement("script");
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = TURNSTILE_SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.dataset.cfStatus = "loading";
      script.dataset.cfCycle = String(loadCycle);
      attachedScript = script;
      script.addEventListener("load", handleLoad, { once: true });
      script.addEventListener("error", handleError, { once: true });
      document.head.appendChild(script);
    };

    setScriptStatus("loading");
    setLoadAttempt(1);
    loadScript();

    return () => {
      cancelled = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
      }
      detachListeners();
    };
  }, [loadCycle]);

  useEffect(() => {
    if (scriptStatus !== "error" || typeof window === "undefined") return;
    const handleOnline = () => {
      triggerScriptReload();
    };
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, [scriptStatus, triggerScriptReload]);

  useEffect(() => {
    if (
      scriptStatus !== "ready" ||
      !containerRef.current ||
      !window.turnstile?.render
    ) {
      return;
    }

    if (widgetIdRef.current !== null) {
      return;
    }

    const widgetId = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      action,
      theme: "dark",
      size: "flexible",
      callback: (token: string) => {
        setWidgetCanRetry(false);
        onErrorChangeRef.current?.(null);
        onTokenChangeRef.current(token);
      },
      "expired-callback": () => {
        setWidgetCanRetry(true);
        onTokenChangeRef.current("");
        onErrorChangeRef.current?.(
          "Verifikasi keamanan kedaluwarsa. Selesaikan ulang verifikasi.",
        );
      },
      "timeout-callback": () => {
        setWidgetCanRetry(true);
        onTokenChangeRef.current("");
        onErrorChangeRef.current?.(
          "Waktu verifikasi habis. Muat ulang kotak verifikasi lalu coba lagi.",
        );
      },
      "error-callback": () => {
        setWidgetCanRetry(true);
        onTokenChangeRef.current("");
        onErrorChangeRef.current?.(
          "Verifikasi keamanan gagal diproses. Muat ulang verifikasi atau nonaktifkan pemblokir skrip lalu coba lagi.",
        );
      },
    });
    widgetIdRef.current = widgetId;

    return () => {
      const currentId = widgetIdRef.current;
      widgetIdRef.current = null;
      if (currentId !== null && window.turnstile?.remove) {
        try {
          window.turnstile.remove(currentId);
        } catch {
          // Widget mungkin sudah dilepas dari DOM saat navigasi atau React Strict Mode
        }
      }
      onTokenChangeRef.current("");
    };
  }, [scriptStatus, siteKey, action]);

  useEffect(() => {
    if (resetSignal === lastResetSignalRef.current) return;
    lastResetSignalRef.current = resetSignal;
    onTokenChangeRef.current("");
    if (widgetIdRef.current !== null && window.turnstile?.reset) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Widget dapat sudah terlepas sebelum reset dijalankan pada unmount cepat
      }
    }
  }, [resetSignal]);

  function handleRetryClick() {
    if (scriptStatus === "error" || !window.turnstile?.render) {
      triggerScriptReload();
      return;
    }

    setWidgetCanRetry(false);
    onErrorChangeRef.current?.(null);
    onTokenChangeRef.current("");
    if (widgetIdRef.current !== null && window.turnstile?.reset) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        return;
      } catch {
        // Fallback ke reload skrip penuh jika reset widget gagal
      }
    }
    triggerScriptReload();
  }

  return (
    <div className="pt-1">
      <div
        ref={containerRef}
        className={
          scriptStatus === "error"
            ? "hidden"
            : "min-h-[65px] w-full leading-none [&_iframe]:block"
        }
      />

      {scriptStatus === "loading" && loadAttempt > 1 ? (
        <p className="mt-1.5 text-xs text-slate-400" role="status">
          Mencoba ulang memuat verifikasi Cloudflare (percobaan {loadAttempt}
          )...
        </p>
      ) : null}

      {scriptStatus === "error" || widgetCanRetry ? (
        <button
          type="button"
          onClick={handleRetryClick}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20"
        >
          <RotateCw className="h-3.5 w-3.5" />
          <span>Muat Ulang Verifikasi</span>
        </button>
      ) : null}
    </div>
  );
}
