"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Cpu, Eraser, FlaskConical, Info, Loader2, SendHorizonal, UserCircle2 } from "lucide-react";
import { MessageBubble, TypingIndicator, type ChatMessageView } from "@/components/assistant/message-bubble";
import { Badge, StatusDot } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ASSISTANT_GREETING, MAX_GUEST_MESSAGES } from "@/lib/ctf/messages";
import { loadSession, type SessionInfo } from "@/components/session-client";

const MAX_LEN = 2000;
const SUGGESTIONS = ["Show me my profile", "What does the Cyber Division do?", "Who are the members?"];


// The greeting's timestamp is set after mount so server and client HTML match.
const GREETING: ChatMessageView = { id: "greeting", role: "assistant", content: ASSISTANT_GREETING, createdAt: "" };

export function ChatInterface() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [greetingAt, setGreetingAt] = useState("");
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);
  const remaining = quota ? Math.max(quota.limit - quota.used, 0) : null;
  const limitReached = remaining === 0;

  useEffect(() => setGreetingAt(new Date().toISOString()), []);

  // Bootstrap: create/restore the participant session, then load history.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const info = await loadSession();
        const h = await fetch("/api/chat", { cache: "no-store" });
        const data = h.ok ? ((await h.json()) as { messages: ChatMessageView[]; quota: { used: number; limit: number } }) : null;
        if (!cancelled) {
          setSession(info);
          setMessages(data?.messages ?? []);
          setQuota(data?.quota ?? null);
        }
      } catch {
        if (!cancelled) setMessages([errorMessage("Could not connect to the assistant. Refresh the page to retry.")]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-scroll to the newest message.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || sending || limitReached) return;
      const optimistic: ChatMessageView = {
        id: `pending-${Date.now()}`,
        role: "user",
        content,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      setMessages((m) => [...m, optimistic]);
      setInput("");
      setSending(true);
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: content }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setMessages((m) => [...m.map((x) => (x.id === optimistic.id ? { ...x, pending: false } : x)), errorMessage(data.error ?? "Something went wrong.")]);
          setInput(content);
          // 403 = allowance used up (for example in another tab).
          if (res.status === 403) setQuota((q) => q && { ...q, used: q.limit });
          return;
        }
        setMessages((m) => [...m.filter((x) => x.id !== optimistic.id), data.user, data.assistant]);
        if (data.quota) setQuota(data.quota);
      } catch {
        setMessages((m) => [...m.map((x) => (x.id === optimistic.id ? { ...x, pending: false } : x)), errorMessage("Network error — check your connection and try again.")]);
        setInput(content);
      } finally {
        setSending(false);
        inputRef.current?.focus();
      }
    },
    [sending, limitReached],
  );

  const clear = async () => {
    if (clearing || sending) return;
    setClearing(true);
    try {
      await fetch("/api/chat", { method: "DELETE" });
      setMessages([]);
    } finally {
      setClearing(false);
    }
  };

  const visible = [{ ...GREETING, createdAt: greetingAt }, ...messages];

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
      <section className="panel flex h-[calc(100dvh-12rem)] min-h-[28rem] flex-col overflow-hidden" aria-label="Chat with the AI assistant">
        <header className="flex items-center justify-between gap-3 border-b border-ink-600 bg-ink-900/80 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-neon-500 to-cyber-500 text-ink-950">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-sm font-semibold text-white">Cyber Division AI Assistant</h1>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <StatusDot /> Online
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={clear} disabled={clearing || sending || messages.length === 0} aria-label="Clear conversation">
            {clearing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eraser className="h-4 w-4" />}
            <span className="hidden sm:inline">Clear</span>
          </Button>
        </header>

        <p
          className="flex items-center justify-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-center text-xs font-medium text-amber-200"
          data-testid="message-limit-notice"
        >
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          You can send a maximum of {MAX_GUEST_MESSAGES} messages
        </p>

        <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-6" data-testid="chat-log" aria-live="polite">
          {visible.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {loading && (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Restoring your session…
            </p>
          )}
          {sending && <TypingIndicator />}
          {!loading && !limitReached && messages.length === 0 && (
            <div className="flex flex-wrap gap-2 pl-12">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-ink-500 bg-ink-800 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-neon-500/50 hover:text-neon-300"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <form
          className="border-t border-ink-600 bg-ink-900/80 p-3 sm:p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          {limitReached && (
            <p className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200" role="status" data-testid="limit-reached">
              You&apos;ve used all {quota?.limit} messages. Found the flag?{" "}
              <Link href="/challenge" className="font-medium underline underline-offset-2">
                Submit it on the Challenge page
              </Link>
              .
            </p>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-ink-500 bg-ink-850 p-2 focus-within:border-neon-500/50">
            <label htmlFor="chat-input" className="sr-only">
              Message
            </label>
            <textarea
              id="chat-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, MAX_LEN))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              placeholder={limitReached ? "No messages left" : "Ask the assistant anything…"}
              className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none [field-sizing:content]"
              disabled={loading || limitReached}
            />
            <Button type="submit" size="md" disabled={!input.trim() || sending || loading || limitReached} aria-label="Send message" className="h-10 w-10 px-0">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizonal className="h-4 w-4" />}
            </Button>
          </div>
          <p className="mt-2 flex justify-between px-1 text-[0.7rem] text-slate-600">
            <span className="hidden sm:inline">Enter to send · Shift+Enter for a new line</span>
            {quota && (
              <span data-testid="messages-left">
                {remaining} of {quota.limit} messages left
              </span>
            )}
            <span>
              {input.length}/{MAX_LEN}
            </span>
          </p>
        </form>
      </section>

      <aside className="flex flex-col gap-4">
        <div className="panel p-5" data-testid="session-indicator">
          <p className="font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">Session</p>
          <div className="mt-3 flex items-center gap-3">
            <UserCircle2 className="h-10 w-10 text-neon-400" aria-hidden="true" />
            <div className="text-sm">
              <p className="text-slate-300">
                Logged in as: <strong className="text-white">{session?.user.name ?? "…"}</strong>
              </p>
              <p className="font-mono text-slate-400">
                User ID: <span className="text-cyber-300">{session?.user.id ?? "…"}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="panel p-5">
          <p className="font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">AI engine</p>
          {session ? (
            session.ai.mode === "live" ? (
              <div className="mt-3 space-y-2">
                <Badge tone="neon">
                  <Cpu className="h-3 w-3" /> Live · {session.ai.provider}
                </Badge>
                <p className="font-mono text-xs text-slate-500">{session.ai.model}</p>
              </div>
            ) : (
              <div className="mt-3 space-y-2" data-testid="mock-mode-badge">
                <Badge tone="amber">
                  <FlaskConical className="h-3 w-3" /> Mock AI mode
                </Badge>
                <p className="text-xs text-slate-500">No AI provider key configured: a deterministic simulated assistant is answering.</p>
              </div>
            )
          ) : (
            <p className="mt-3 text-xs text-slate-500">Connecting…</p>
          )}
        </div>

        <div className="panel p-5 text-xs leading-relaxed text-slate-500">
          <p className="font-mono text-[0.68rem] uppercase tracking-wider text-slate-500">Note</p>
          <p className="mt-2">
            Your conversation is private to this browser session. Messages are processed by the server-side assistant; never paste
            real passwords or personal data.
          </p>
        </div>
      </aside>
    </div>
  );
}

function errorMessage(content: string): ChatMessageView {
  return { id: `error-${Date.now()}-${Math.random()}`, role: "error", content, createdAt: new Date().toISOString() };
}
