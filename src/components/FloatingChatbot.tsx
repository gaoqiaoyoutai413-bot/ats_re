"use client";

import { FormEvent, useState } from "react";
import { usePathname } from "next/navigation";
import { Bot, MessageCircle, Send, User, X } from "lucide-react";

type ChatMessage = {
  role: "user" | "assistant";
  text: string;
};

export default function FloatingChatbot() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "採用フローや運用手順を質問してください。",
    },
  ]);

  // 専用ページでは重複表示しない
  if (pathname === "/chatbot") return null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/recruitment-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      const answer = data?.answer || data?.error || "回答の取得に失敗しました。";
      setMessages((prev) => [...prev, { role: "assistant", text: answer }]);
    } catch (e: any) {
      setMessages((prev) => [...prev, { role: "assistant", text: `エラー: ${String(e?.message || e)}` }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-4 sm:right-6 sm:bottom-6 z-[80]">
      {open && (
        <div className="mb-3 w-[calc(100vw-2rem)] max-w-[360px] h-[420px] bg-white rounded-2xl border border-gray-200 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-gray-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4" />
              <p className="text-sm font-semibold">採用フローBot</p>
            </div>
            <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-white/10">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 p-3 space-y-2 overflow-y-auto bg-gray-50">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${m.role === "user" ? "bg-blue-600 text-white" : "bg-white text-gray-800 border border-gray-200"}`}>
                  <div className="mb-1 opacity-70 flex items-center gap-1 text-[10px]">
                    {m.role === "user" ? <User className="w-3 h-3" /> : <Bot className="w-3 h-3" />}
                    {m.role === "user" ? "あなた" : "Bot"}
                  </div>
                  {m.text}
                </div>
              </div>
            ))}
            {loading && <p className="text-[11px] text-gray-500 px-1">回答生成中...</p>}
          </div>

          <form onSubmit={onSubmit} className="p-3 border-t border-gray-200 bg-white flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="質問を入力..."
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-blue-600 text-white rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50 flex items-center gap-1"
            >
              <Send className="w-3 h-3" />
              送信
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        className="h-14 w-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-2xl flex items-center justify-center"
        aria-label="採用フローチャットを開く"
      >
        <MessageCircle className="w-6 h-6" />
      </button>
    </div>
  );
}
