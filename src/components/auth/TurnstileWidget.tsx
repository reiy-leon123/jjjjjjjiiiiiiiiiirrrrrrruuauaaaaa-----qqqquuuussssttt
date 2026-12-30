"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import type { TurnstileAction } from "@/lib/turnstile";

type TurnstileWidgetId = string;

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

  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
    onErrorChangeRef.current = onErrorChange;
  }, [onTokenChange, onErrorChange]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.turnstile?.render) {
      setScriptReady(true);
    }
  }, []);

  useEffect(() => {
    if (!scriptReady || !containerRef.current || !window.turnstile?.render) {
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
        onErrorChangeRef.current?.(null);
        onTokenChangeRef.current(token);
      },
      "expired-callback": () => {
        onTokenChangeRef.current("");
        onErrorChangeRef.current?.(
          "Verifikasi keamanan kedaluwarsa. Selesaikan ulang verifikasi.",
        );
      },
      "timeout-callback": () => {
        onTokenChangeRef.current("");
        onErrorChangeRef.current?.(
          "Waktu verifikasi habis. Muat ulang kotak verifikasi lalu coba lagi.",
        );
      },
      "error-callback": () => {
        onTokenChangeRef.current("");
        onErrorChangeRef.current?.(
          "Verifikasi keamanan tidak dapat dimuat. Nonaktifkan pemblokir skrip lalu coba lagi.",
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
  }, [scriptReady, siteKey, action]);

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

  return (
    <div className="pt-1">
      <Script
        id="cf-turnstile-api"
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() => {
          onTokenChangeRef.current("");
          onErrorChangeRef.current?.(
            "Skrip verifikasi keamanan gagal dimuat. Periksa koneksi jaringan lalu muat ulang halaman.",
          );
        }}
      />
      <div
        ref={containerRef}
        className="min-h-[65px] w-full overflow-hidden rounded-xl"
      />
    </div>
  );
}
