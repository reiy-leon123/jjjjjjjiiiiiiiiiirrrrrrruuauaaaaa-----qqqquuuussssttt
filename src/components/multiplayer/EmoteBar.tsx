"use client";

import { useEffect, useState } from "react";
import { getMultiplayerEmoteIconUrl } from "@/lib/chat-emotes";
import { resolveUnlockedEmotes } from "@/lib/mp-cosmetics";

interface EmoteBarProps {
  unlockedEmotePacks: readonly string[];
  onSendEmote: (emoteId: string) => void;
  disabled?: boolean;
}

const COOLDOWN_MS = 2000;

export function EmoteBar({
  unlockedEmotePacks,
  onSendEmote,
  disabled = false,
}: EmoteBarProps) {
  const emotes = resolveUnlockedEmotes(unlockedEmotePacks);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (t >= cooldownUntil) {
        window.clearInterval(id);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  const onCooldown = cooldownUntil > nowMs;

  const trigger = (emoteId: string) => {
    if (disabled || cooldownUntil > Date.now()) return;
    const t = Date.now();
    setNowMs(t);
    setCooldownUntil(t + COOLDOWN_MS);
    onSendEmote(emoteId);
  };

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (disabled) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      const idx = key === "q" ? 0 : key === "w" ? 1 : key === "e" ? 2 : -1;
      const targetEmote = idx >= 0 ? emotes[idx] : undefined;
      if (targetEmote) {
        event.preventDefault();
        if (cooldownUntil <= Date.now()) {
          const t = Date.now();
          setNowMs(t);
          setCooldownUntil(t + COOLDOWN_MS);
          onSendEmote(targetEmote.id);
        }
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [disabled, emotes, cooldownUntil, onSendEmote]);

  const remainingSec = onCooldown
    ? ((cooldownUntil - nowMs) / 1000).toFixed(1)
    : null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800 bg-night-900/90 px-3 py-2">
      <span className="mr-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
        Emote {remainingSec ? `(${remainingSec}d)` : "(Q/W/E)"}
      </span>
      {emotes.map((emote, idx) => {
        const iconUrl = getMultiplayerEmoteIconUrl(emote.id);
        return (
          <button
            key={emote.id}
            type="button"
            disabled={disabled || onCooldown}
            onClick={() => trigger(emote.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-night-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400 disabled:opacity-45"
          >
            {idx < 3 ? (
              <kbd className="rounded bg-slate-800 px-1 text-[9px] text-slate-400">
                {["Q", "W", "E"][idx]}
              </kbd>
            ) : null}
            {iconUrl ? (
              <img
                src={iconUrl}
                alt={emote.text}
                width={20}
                height={20}
                loading="lazy"
                decoding="async"
                className="h-5 w-5 object-contain"
              />
            ) : null}
            <span>{emote.text}</span>
          </button>
        );
      })}
    </div>
  );
}
