"use client";

import { useState } from "react";
import { AlertTriangle, Bot, Check, Copy, User, Wrench } from "lucide-react";
import { Markdown } from "@/components/assistant/markdown";
import { cn } from "@/components/ui/cn";

export interface ChatToolCall {
  name: string;
  memberId: string | null;
  ok: boolean;
}

export interface ChatMessageView {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  createdAt: string;
  toolCalls?: ChatToolCall[];
  pending?: boolean;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function Avatar({ role }: { role: ChatMessageView["role"] }) {
  if (role === "user") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-ink-500 bg-ink-700 text-slate-300">
        <User className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  if (role === "error") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-500/40 bg-red-500/10 text-red-300">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-neon-500 to-cyber-500 text-ink-950 shadow-[0_0_18px_-4px] shadow-neon-500/60">
      <Bot className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}

export function MessageBubble({ message }: { message: ChatMessageView }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  return (
    <div
      data-testid={`message-${message.role}`}
      className={cn("group flex animate-fade-up gap-3", isUser && "flex-row-reverse")}
    >
      <Avatar role={message.role} />
      <div className={cn("flex min-w-0 max-w-[85%] flex-col gap-1.5 sm:max-w-[75%]", isUser && "items-end")}>
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {message.toolCalls.map((t, i) => (
              <span
                key={i}
                data-testid="tool-call"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[0.7rem]",
                  t.ok ? "border-cyber-400/30 bg-cyber-400/10 text-cyber-300" : "border-red-400/30 bg-red-400/10 text-red-300",
                )}
              >
                <Wrench className="h-3 w-3" aria-hidden="true" />
                {t.name}({t.memberId ? `"${t.memberId}"` : ""})
              </span>
            ))}
          </div>
        )}
        <div
          className={cn(
            "rounded-2xl px-4 py-3",
            isUser && "rounded-tr-sm bg-cyber-500/15 text-cyan-50 ring-1 ring-cyber-400/20",
            message.role === "assistant" && "rounded-tl-sm bg-ink-700/70 text-slate-200 ring-1 ring-ink-600",
            message.role === "error" && "rounded-tl-sm bg-red-500/10 text-red-200 ring-1 ring-red-500/30",
            message.pending && "opacity-70",
          )}
        >
          {isUser || message.role === "error" ? (
            <p className="whitespace-pre-wrap break-words text-[0.94rem] leading-relaxed">{message.content}</p>
          ) : (
            <Markdown content={message.content} />
          )}
        </div>
        <div className={cn("flex items-center gap-2 px-1 text-[0.7rem] text-slate-500", isUser && "flex-row-reverse")}>
          {message.createdAt && <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>}
          {message.role !== "error" && (
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(message.content);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="flex items-center gap-1 rounded px-1 py-0.5 opacity-100 transition-opacity hover:bg-ink-700 hover:text-slate-300 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
              aria-label="Copy message"
            >
              {copied ? <Check className="h-3 w-3 text-neon-400" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex animate-fade-up gap-3" data-testid="typing-indicator" aria-live="polite">
      <Avatar role="assistant" />
      <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm bg-ink-700/70 px-4 py-3.5 ring-1 ring-ink-600">
        <span className="sr-only">Assistant is typing</span>
        {[0, 150, 300].map((d) => (
          <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-neon-400/80" style={{ animationDelay: `${d}ms` }} />
        ))}
      </div>
    </div>
  );
}
