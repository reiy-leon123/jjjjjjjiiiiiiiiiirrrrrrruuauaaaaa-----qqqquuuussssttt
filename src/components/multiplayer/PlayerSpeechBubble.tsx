"use client";

import { ChatMessageText } from "@/components/chat/ChatMessageText";
import { getMultiplayerEmoteIconUrl } from "@/lib/chat-emotes";
import { getMultiplayerEmoteMeta } from "@/lib/mp-cosmetics";
import type { MpEmoteEvent } from "@/stores/useMultiplayerStore";

interface PlayerSpeechBubbleProps {
  emote: MpEmoteEvent;
  className?: string;
}

export function PlayerSpeechBubble({
  emote,
  className = "",
}: PlayerSpeechBubbleProps) {
  if (emote.source === "chat" && emote.chatText) {
    return (
      <div
        className={`inline-flex max-w-[220px] items-start rounded-xl border border-gold-400/60 bg-amber-950/90 px-2.5 py-1 text-[11px] leading-snug font-semibold text-gold-100 shadow-sm ${className}`}
      >
        <span className="line-clamp-2 break-words">
          <ChatMessageText text={emote.chatText} iconSize="sm" />
        </span>
      </div>
    );
  }

  const emoteIcon = emote.iconUrl ?? getMultiplayerEmoteIconUrl(emote.emoteId);
  const emoteLabel =
    emote.label ??
    getMultiplayerEmoteMeta(emote.emoteId)?.text ??
    (emote.source === "chat" ? null : `${emote.emoteId}!`);

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full border border-gold-400/50 bg-amber-950/90 px-2.5 py-0.5 text-[10px] font-bold text-gold-200 ${className}`}
    >
      {emoteIcon ? (
        <img
          src={emoteIcon}
          alt={emoteLabel ?? "Emote"}
          width={16}
          height={16}
          className="h-4 w-4 shrink-0 object-contain"
        />
      ) : emote.unicode ? (
        <span className="text-xs leading-none">{emote.unicode}</span>
      ) : null}
      {emoteLabel ? <span className="truncate">{emoteLabel}</span> : null}
    </div>
  );
}
