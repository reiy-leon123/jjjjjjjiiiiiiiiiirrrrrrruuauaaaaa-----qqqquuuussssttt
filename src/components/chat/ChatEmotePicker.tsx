"use client";

import { Smile } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CHAT_EMOTE_CATEGORIES,
  CHAT_EMOTES,
  type ChatEmoteCategory,
  getChatEmoteUrl,
} from "@/lib/chat-emotes";

interface ChatEmotePickerProps {
  onSelect: (shortcode: string) => void;
  onAfterSelect?: () => void;
  disabled?: boolean;
  align?: "left" | "right";
}

export function ChatEmotePicker({
  onSelect,
  onAfterSelect,
  disabled = false,
  align = "left",
}: ChatEmotePickerProps) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ChatEmoteCategory>("expression");
  const containerRef = useRef<HTMLDivElement>(null);

  const visibleEmotes = useMemo(
    () => CHAT_EMOTES.filter((item) => item.category === category),
    [category],
  );

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        disabled={disabled}
        aria-label="Pilih emote"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-night-950 text-slate-300 transition hover:border-gold-400/60 hover:text-gold-400 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <Smile className="h-4 w-4" />
      </button>

      {open ? (
        <div
          className={`absolute bottom-full z-50 mb-2 w-72 rounded-2xl border border-slate-700/90 bg-night-900 p-2.5 shadow-2xl shadow-black/70 ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="mb-2 flex flex-wrap gap-1 border-b border-slate-800 pb-2">
            {CHAT_EMOTE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                  category === cat.id
                    ? "bg-crimson-600/90 text-white"
                    : "bg-night-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid max-h-44 grid-cols-6 gap-1 overflow-y-auto pr-0.5">
            {visibleEmotes.map((item) => {
              const url = getChatEmoteUrl(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  title={`${item.label} (${item.shortcode})`}
                  aria-label={`Sisipkan emote ${item.label}`}
                  onClick={() => {
                    onSelect(item.shortcode);
                    setOpen(false);
                    onAfterSelect?.();
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-transparent bg-night-950/70 transition hover:border-gold-400/60 hover:bg-night-850"
                >
                  {url ? (
                    <img
                      src={url}
                      alt={item.label}
                      width={28}
                      height={28}
                      loading="lazy"
                      decoding="async"
                      className="h-7 w-7 object-contain"
                    />
                  ) : (
                    <span className="text-base">{item.unicode}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
