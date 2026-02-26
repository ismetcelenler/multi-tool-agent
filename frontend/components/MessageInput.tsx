"use client";

import { FormEvent, useState } from "react";

export function MessageInput({ onSend, disabled }: { onSend: (text: string) => void; disabled: boolean }) {
  const [text, setText] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText("");
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
      <input
        className="flex-1 rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-fuchsia-300"
        placeholder="Sorunu yaz..."
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={disabled}
        className="rounded-xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-sky-400 px-5 py-3 text-sm font-semibold text-white transition hover:shadow-[0_15px_30px_rgba(168,85,247,0.35)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        Gönder
      </button>
    </form>
  );
}
