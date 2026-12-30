"use client";

import { getChatEmoteUrl, parseChatMessageTokens } from "@/lib/chat-emotes";

interface ChatMessageTextProps {
  text: string;
  className?: string;
}

export function ChatMessageText({
  text,
  className = "",
}: ChatMessageTextProps) {
  const tokens = parseChatMessageTokens(text);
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
            width={22}
            height={22}
            loading="lazy"
            decoding="async"
            className="mx-0.5 inline-block h-[22px] w-[22px] align-text-bottom object-contain"
          />
        );
      })}
    </span>
  );
}
