"use client";

import { useLayoutEffect, useRef } from "react";
import { WsPayload } from "../lib/types";
import { ChatMessage } from "./ChatMessage";

type MessageListProps = {
  messages: WsPayload[];
  className?: string;
};

export function MessageList({ messages, className = "h-[60vh]" }: MessageListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const isAnchoredRef = useRef(true);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const sentinel = sentinelRef.current;
    if (!container || !sentinel) {
      return;
    }

    const shouldStick =
      isAnchoredRef.current || messages[messages.length - 1]?.type === "user";
    if (!shouldStick) {
      return;
    }

    requestAnimationFrame(() => {
      sentinel.scrollIntoView({
        behavior: messages.length > 1 ? "smooth" : "auto",
        block: "end",
      });
    });
  }, [messages]);

  return (
    <div
      ref={containerRef}
      className={`flex flex-col gap-6 overflow-y-auto bg-transparent px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden scroll-smooth ${className}`}
      onScroll={() => {
        const container = containerRef.current;
        if (!container) return;
        const distanceFromBottom =
          container.scrollHeight - container.scrollTop - container.clientHeight;
        isAnchoredRef.current = distanceFromBottom < 120;
      }}
      aria-live="polite"
    >
      {messages.map((m, idx) => (
        <ChatMessage key={idx} message={m} />
      ))}
      <div ref={sentinelRef} aria-hidden />
    </div>
  );
}
