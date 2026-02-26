"use client";

import { useEffect, useRef, useState } from "react";
import { MessageKind, WsPayload } from "../lib/types";

type SocketStatus = "connecting" | "open" | "closed" | "error";

type UseWebSocketParams = {
  url: string;
};

export function useWebSocket({ url }: UseWebSocketParams) {
  const [messages, setMessages] = useState<WsPayload[]>([]);
  const [status, setStatus] = useState<SocketStatus>("connecting");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const allowedTypes: MessageKind[] = ["log", "tool", "answer", "error"];

  useEffect(() => {
    const ws = new WebSocket(url);
    socketRef.current = ws;

    ws.onopen = () => setStatus("open");
    ws.onclose = (event) => {
      setStatus("closed");
      setSessionId(null);
      if (!event.wasClean) {
        setMessages((prev) => [...prev, { type: "error", content: "Bağlantı koptu, tekrar deneyin." }]);
      }
    };
    ws.onerror = () => {
      setStatus("error");
      setMessages((prev) => [...prev, { type: "error", content: "Sunucuya bağlanırken bir hata oluştu." }]);
    };
    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as Partial<WsPayload>;
        
        // Session ID mesajını yakala
        if (parsed?.type === "session_id" && parsed?.content) {
          setSessionId(parsed.content);
          return;
        }
        
        if (
          !parsed?.type ||
          !parsed?.content ||
          !allowedTypes.includes(parsed.type as MessageKind)
        ) {
          setMessages((prev) => [...prev, { type: "error", content: "Beklenmeyen mesaj formatı alındı." }]);
          return;
        }
        setMessages((prev) => [...prev, parsed as WsPayload]);
      } catch (err) {
        setMessages((prev) => [...prev, { type: "error", content: "JSON parse hatası meydana geldi." }]);
      }
    };

    return () => {
      ws.close();
    };
  }, [url]);

  const send = (content: string) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        message: content,
      })
    );
  };

  return { messages, status, send, sessionId };
}

