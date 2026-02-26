"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageList } from "../components/MessageList";
import { BackgroundBeamsWithCollision } from "../components/ui/background-beams-with-collision";
import { useWebSocket } from "../hooks/useWebSocket";
import { PdfUploader } from "../components/PdfUploader";
import { WsPayload } from "../lib/types";

export default function Page() {
  const [chatOpened, setChatOpened] = useState(false);
  const [dockText, setDockText] = useState("");
  const [conversation, setConversation] = useState<WsPayload[]>([]);
  const [remoteCount, setRemoteCount] = useState(0);
  const smoothEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

  const wsUrl = useMemo(() => {
    const envUrl = process.env.NEXT_PUBLIC_WS_URL;
    if (envUrl) {
      return envUrl;
    }

    if (typeof window === "undefined") {
      return "ws://localhost:8000/ws";
    }

    const { protocol, hostname } = window.location;
    const isLocal = hostname === "localhost" || hostname === "127.0.0.1";

    if (isLocal) {
      return `ws://${hostname}:8000/ws`;
    }

    const wsProtocol = protocol === "https:" ? "wss" : "ws";
    return `${wsProtocol}://${window.location.host}/ws`;
  }, []);

  const wsDisplay = wsUrl.replace(/^wss?:\/\//, "");
  const { messages, status, send, sessionId } = useWebSocket({ url: wsUrl });

  // Tek bir geçici düşünme mesajı - sürekli güncellenir, cevap gelince temizlenir
  const [thinkingMessage, setThinkingMessage] = useState<WsPayload | null>(
    null
  );

  useEffect(() => {
    if (messages.length > remoteCount) {
      const newOnes = messages.slice(remoteCount);

      newOnes.forEach((msg) => {
        if (msg.type === "answer" || msg.type === "error") {
          // Cevap veya hata geldi - düşünme mesajını temizle, cevabı ekle
          setThinkingMessage(null);
          setConversation((prev) => [...prev, msg]);
        } else if (msg.type === "log" || msg.type === "tool") {
          // Düşünme mesajı - tek mesaj olarak güncelle (replace)
          setThinkingMessage(msg);
        }
      });

      setRemoteCount(messages.length);
    }
  }, [messages, remoteCount]);

  const statusLabel =
    status === "open"
      ? "Bağlı"
      : status === "connecting"
      ? "Bağlanıyor..."
      : status === "error"
      ? "Hata"
      : "Kapalı";

  const statusTone =
    status === "open"
      ? "bg-emerald-500/15 text-emerald-200 border border-emerald-400/40"
      : status === "connecting"
      ? "bg-amber-500/15 text-amber-200 border border-amber-400/30"
      : status === "error"
      ? "bg-rose-500/10 text-rose-200 border border-rose-400/30"
      : "bg-slate-700/40 text-slate-300 border border-slate-600/60";

  const handleSend = (text: string) => {
    const sanitized = text.trim();
    if (!sanitized) {
      return;
    }
    setConversation((prev) => [...prev, { type: "user", content: sanitized }]);
    send(sanitized);
    setChatOpened(true);
  };

  const submitDock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = dockText.trim();
    if (!trimmed) return;
    handleSend(trimmed);
    setDockText("");
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#fdfdfd] text-slate-900">
      {/* Sağ üst köşede bağlantı durumu */}
      <div className="fixed right-4 top-4 z-50 flex items-center gap-2">
        <span
          className={`rounded-full px-3 py-1.5 text-[11px] font-medium shadow-sm ${statusTone}`}
        >
          {statusLabel}
        </span>
      </div>

      <BackgroundBeamsWithCollision className="min-h-screen px-4">
        <div className="relative mx-auto flex min-h-screen w-full max-w-4xl flex-col px-2 py-10 sm:px-4">
          <div className="relative flex flex-1 flex-col">
            <AnimatePresence>
              {!chatOpened && (
                <motion.div
                  key="hero"
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -24 }}
                  transition={{ duration: 0.65, ease: smoothEase }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 rounded-[48px] bg-white/0 p-6 text-center backdrop-blur-md"
                >
                  <h1 className="text-4xl font-semibold leading-tight text-slate-900 sm:text-5xl">
                    <span className="bg-gradient-to-r from-fuchsia-600 via-purple-500 to-sky-500 bg-clip-text text-transparent drop-shadow-sm">
                      Multi-Tool AI Agent
                    </span>
                  </h1>
                  <p className="max-w-md text-slate-500">
                    Arama, hesaplama, görsel oluşturma ve PDF analizi yapabilen
                    akıllı asistan
                  </p>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              key="chat-surface"
              layout
              initial={false}
              animate={{ opacity: chatOpened ? 1 : 0, y: chatOpened ? 0 : 28 }}
              transition={{ duration: 0.7, ease: smoothEase }}
              className={`flex flex-1 flex-col ${
                chatOpened ? "" : "pointer-events-none select-none"
              }`}
            >
              <div className="flex flex-1 flex-col overflow-hidden mt-4">
                <MessageList
                  messages={[
                    ...conversation,
                    ...(thinkingMessage ? [thinkingMessage] : []),
                  ]}
                  className="h-[75vh] pb-6"
                />
              </div>
              {status !== "open" && (
                <p className="text-xs text-slate-400">
                  WebSocket bağlandığında mesaj gönderebilirsiniz.
                </p>
              )}
            </motion.div>
          </div>

          <motion.form
            layout
            onSubmit={submitDock}
            transition={{ layout: { duration: 0.6, ease: smoothEase } }}
            className={`flex w-full items-center gap-2 rounded-[56px] border border-slate-200/70 bg-white/95 p-2 text-left shadow-[0_35px_110px_rgba(15,23,42,0.18)] backdrop-blur-md ${
              chatOpened ? "mt-auto" : "mt-10 self-center"
            }`}
          >
            {/* Ataç / PDF butonu */}
            <div className="pl-2">
              <PdfUploader
                disabled={status !== "open"}
                compact
                sessionId={sessionId}
              />
            </div>

            <div className="flex flex-1 items-center rounded-[40px] border border-slate-100 bg-white/95 px-5 py-3">
              <input
                className="flex-1 bg-transparent text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                placeholder="Mesajını yaz..."
                value={dockText}
                onChange={(e) => setDockText(e.target.value)}
                disabled={status !== "open"}
              />
            </div>
            <button
              type="submit"
              disabled={status !== "open"}
              className="rounded-[32px] bg-gradient-to-r from-fuchsia-500 via-purple-500 to-sky-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_15px_35px_rgba(99,102,241,0.35)] transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {chatOpened ? "Gönder" : "Başlat"}
            </button>
          </motion.form>
        </div>
      </BackgroundBeamsWithCollision>
    </main>
  );
}
