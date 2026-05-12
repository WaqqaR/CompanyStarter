"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { ArrowUp, Bot, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SUGGESTED_PROMPTS } from "@/lib/assistant";
import { cn } from "@/lib/utils";

type Msg = { id: string; role: "user" | "assistant"; content: string };

export function ChatPanel({
  conversationId,
  initialMessages,
  autoAsk,
}: {
  conversationId: string;
  initialMessages: Msg[];
  autoAsk?: string;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sentAutoAsk = useRef(false);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    });
  }, []);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || busy) return;
      setBusy(true);
      setInput("");
      const userMsg: Msg = { id: `u-${Date.now()}`, role: "user", content: trimmed };
      const assistantId = `a-${Date.now()}`;
      setMessages((m) => [...m, userMsg, { id: assistantId, role: "assistant", content: "" }]);
      scrollToBottom();

      try {
        const res = await fetch("/api/assistant/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId, message: trimmed }),
        });
        if (!res.ok || !res.body) {
          throw new Error(`Request failed (${res.status})`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          setMessages((m) =>
            m.map((msg) => (msg.id === assistantId ? { ...msg, content: acc } : msg)),
          );
          scrollToBottom();
        }
        if (!acc.trim()) {
          setMessages((m) =>
            m.map((msg) =>
              msg.id === assistantId ? { ...msg, content: "_(no response)_" } : msg,
            ),
          );
        }
        // refresh server data (title in the sidebar, etc.)
        router.refresh();
      } catch (err) {
        console.error(err);
        setMessages((m) =>
          m.map((msg) =>
            msg.id === assistantId
              ? { ...msg, content: "⚠️ Something went wrong. Please try again." }
              : msg,
          ),
        );
      } finally {
        setBusy(false);
        scrollToBottom();
        textareaRef.current?.focus();
      }
    },
    [busy, conversationId, router, scrollToBottom],
  );

  // Auto-send the seed prompt once (used when starting a conversation from a suggestion).
  useEffect(() => {
    if (autoAsk && !sentAutoAsk.current && messages.length === 0) {
      sentAutoAsk.current = true;
      void send(autoAsk);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, scrollToBottom]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  };

  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col rounded-xl border border-slate-200 bg-white">
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 && (
          <div className="mx-auto max-w-xl py-8 text-center">
            <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-brand-600">
              <Bot className="h-6 w-6" />
            </span>
            <h2 className="text-lg font-semibold text-slate-900">Ask about Companies House &amp; HMRC</h2>
            <p className="mt-1 text-sm text-slate-500">
              Filings, Corporation Tax, VAT, PAYE, dividends, expenses — ask anything about running
              your UK limited company.
            </p>
            <div className="mt-5 grid gap-2 text-left sm:grid-cols-2">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void send(p)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:border-brand-300 hover:bg-brand-50"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}>
            <span
              className={cn(
                "grid h-8 w-8 shrink-0 place-items-center rounded-full",
                m.role === "user" ? "bg-slate-900 text-white" : "bg-brand-600 text-white",
              )}
            >
              {m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </span>
            <div
              className={cn(
                "max-w-[min(80%,42rem)] rounded-2xl px-4 py-2.5 text-sm",
                m.role === "user"
                  ? "bg-brand-600 text-white"
                  : "bg-slate-50 text-slate-900 ring-1 ring-slate-100",
              )}
            >
              {m.role === "assistant" ? (
                m.content ? (
                  <div className="prose-chat">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                ) : (
                  <span className="inline-flex gap-1 py-1 text-slate-400">
                    <Dot /> <Dot delay="150ms" /> <Dot delay="300ms" />
                  </span>
                )
              ) : (
                <span className="whitespace-pre-wrap">{m.content}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="border-t border-slate-100 p-3 sm:p-4"
      >
        <div className="flex items-end gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Ask about company filings, tax, VAT, payroll…"
            className="max-h-40 min-h-6 flex-1 resize-none bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            disabled={busy}
          />
          <Button type="submit" size="sm" className="h-8 w-8 shrink-0 rounded-lg p-0" disabled={busy || !input.trim()}>
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-2 px-1 text-[11px] text-slate-400">
          Informational only — not a substitute for advice from an accountant or solicitor.
        </p>
      </form>
    </div>
  );
}

function Dot({ delay }: { delay?: string }) {
  return (
    <span
      className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400"
      style={{ animationDelay: delay }}
    />
  );
}
