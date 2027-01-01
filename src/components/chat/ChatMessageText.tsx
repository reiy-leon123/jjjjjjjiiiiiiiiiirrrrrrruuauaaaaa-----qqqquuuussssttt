"use client";

import { getChatEmoteUrl, parseChatMessageTokens } from "@/lib/chat-emotes";

interface ChatMessageTextProps {
  text: string;
  className?: string;
  iconSize?: "sm" | "md";
}

export function ChatMessageText({
  text,
  className = "",
  iconSize = "md",
}: ChatMessageTextProps) {
  const tokens = parseChatMessageTokens(text);
  const imgPx = iconSize === "sm" ? 16 : 22;
  const imgClass =
    iconSize === "sm"
      ? "mx-0.5 inline-block h-4 w-4 align-text-bottom object-contain"
      : "mx-0.5 inline-block h-[22px] w-[22px] align-text-bottom object-contain";
  let cursor = 0;

  return (
    <span className={`whitespace-pre-wrap break-words ${className}`}>
      {tokens.map((token) => {
        const offset = cursor;
        if (token.type === "text") {
          cursor += token.value.length;
          return <span key={`t-${offset}`}>{token.value}</span>;
        }
        cursor += token.emote.shortcode.length;
        const url = getChatEmoteUrl(token.emote.id);
        if (!url) {
          return <span key={`e-${offset}`}>{token.emote.shortcode}</span>;
        }
        return (
          <img
            key={`e-${offset}-${token.emote.id}`}
            src={url}
            alt={token.emote.label}
            title={`${token.emote.label} (${token.emote.shortcode})`}
            width={imgPx}
            height={imgPx}
            loading="lazy"
            decoding="async"
            className={imgClass}
          />
        );
      })}
    </span>
  );
}
