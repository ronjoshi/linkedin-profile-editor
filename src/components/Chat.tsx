"use client";

import { useEffect, useRef, useState } from "react";
import { useProfile } from "@/lib/profile-context";
import type { ProfilePatchOp } from "@/lib/profile-patch";

type Message = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "Improve my headline",
  "Rewrite my About section",
  "What skills should I pin?",
  "Strengthen my latest experience bullets",
];

// Mirrors the union in src/lib/llm/chat-stream.ts. Inlined here to avoid
// pulling a `server-only` module into the client bundle.
type ChatStreamEvent =
  | { type: "assistant_message"; content: string; hasToolCalls: boolean }
  | { type: "tool_call"; id: string; name: string; arguments: string }
  | { type: "tool_result"; id: string; name: string; content: string }
  | { type: "done"; reply: string }
  | { type: "error"; message: string };

export function Chat() {
  const { profile, applyToolPatch } = useProfile();
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: `Hi ${profile.fullName.split(" ")[0]} — I've loaded your profile. Ask me to edit anything (headline, About, experiences, skills) or pick a suggestion below.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  // The applyToolPatch reference can change across renders; capture latest
  // in a ref so the SSE reader always sees the current dispatcher.
  const applyRef = useRef(applyToolPatch);
  useEffect(() => {
    applyRef.current = applyToolPatch;
  }, [applyToolPatch]);

  useEffect(() => {
    console.log("[Chat] mounted");
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, sending]);

  async function send(content: string) {
    const trimmed = content.trim();
    if (!trimmed || sending) {
      console.log("[Chat] send skipped", { empty: !trimmed, sending });
      return;
    }

    console.log("[Chat] user message send", { content: trimmed });
    const next: Message[] = [...messages, { role: "user", content: trimmed }];
    setMessages(next);
    setInput("");
    setSending(true);

    try {
      console.log("[Chat] POST /api/chat", { messageCount: next.length });
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, profile }),
      });
      console.log("[Chat] /api/chat response opened", { status: res.status, ok: res.ok });

      if (!res.ok || !res.body) {
        const text = await res.text().catch(() => "");
        console.warn("[Chat] /api/chat failed", { status: res.status, text });
        setMessages([
          ...next,
          {
            role: "assistant",
            content:
              text ||
              "Sorry, something went wrong talking to the model. Try again.",
          },
        ]);
        return;
      }

      let assistantText = "";
      let assistantPushed = false;

      for await (const event of readSSE(res.body)) {
        console.log("[Chat] SSE event", event);
        switch (event.type) {
          case "assistant_message": {
            console.log("[Chat] LLM assistant_message", {
              hasToolCalls: event.hasToolCalls,
              contentLength: event.content?.length ?? 0,
              preview: event.content?.slice(0, 120),
            });
            // Models running tool turns may emit empty content alongside
            // tool_calls; only render text we actually got.
            if (event.content) {
              assistantText = event.content;
              setMessages((prev) => {
                if (assistantPushed) {
                  // Replace the last assistant bubble we created.
                  return [
                    ...prev.slice(0, -1),
                    { role: "assistant", content: assistantText },
                  ];
                }
                assistantPushed = true;
                return [
                  ...prev,
                  { role: "assistant", content: assistantText },
                ];
              });
            }
            break;
          }
          case "tool_call":
            console.log("[Chat] LLM tool_call", {
              name: event.name,
              id: event.id,
              arguments: event.arguments,
            });
            // We dispatch on `tool_result` (which carries the server's
            // validated, id-stamped patch), not on `tool_call`. Skip here.
            break;
          case "tool_result": {
            console.log("[Chat] LLM tool_result", {
              name: event.name,
              id: event.id,
              contentPreview: event.content?.slice(0, 200),
            });
            // Server-side execute() returns either { ok: true, ...op } or
            // { ok: false, error }. Apply the patch only on ok=true.
            try {
              const parsed: unknown = JSON.parse(event.content);
              if (
                parsed &&
                typeof parsed === "object" &&
                "ok" in parsed &&
                (parsed as { ok: unknown }).ok === true &&
                "op" in parsed
              ) {
                console.log("[Chat] applying tool patch", parsed);
                applyRef.current(parsed as unknown as ProfilePatchOp);
              } else {
                console.log("[Chat] tool_result not a patch (skipping apply)");
              }
            } catch (err) {
              console.log("[Chat] tool_result not JSON-parseable (skipping)", err);
              // get_profile returns the bare profile JSON, not a patch op —
              // nothing to apply. Other parse failures are silent.
            }
            break;
          }
          case "done":
            console.log("[Chat] LLM stream done", { reply: event.reply?.slice(0, 120) });
            break;
          case "error":
            console.error("[Chat] LLM stream error", event.message);
            setMessages((prev) => [
              ...prev,
              {
                role: "assistant",
                content: `Error: ${event.message}`,
              },
            ]);
            break;
        }
      }

      // If the model only made tool calls and never produced text, surface
      // a minimal confirmation so the user isn't left hanging.
      if (!assistantPushed) {
        console.log("[Chat] no assistant text produced, showing 'Done.'");
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Done." },
        ]);
      }
    } catch (err) {
      console.error("[Chat] network error", err);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Network error. Try again." },
      ]);
    } finally {
      setSending(false);
      console.log("[Chat] send complete");
    }
  }

  return (
    <div className="flex flex-col h-full bg-white">
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 whitespace-pre-wrap text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#0a66c2] text-white rounded-br-sm"
                    : "bg-zinc-100 text-zinc-900 rounded-bl-sm"
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="max-w-[80%] rounded-2xl rounded-bl-sm px-4 py-3 bg-zinc-100 text-zinc-500 text-sm">
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-pulse" />
                  <span
                    className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-pulse"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="w-1.5 h-1.5 bg-zinc-400 rounded-full animate-pulse"
                    style={{ animationDelay: "300ms" }}
                  />
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-zinc-200 bg-white">
        <div className="max-w-3xl mx-auto px-4 pt-3">
          <div className="flex flex-wrap gap-2 mb-3">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => {
                  console.log("[Chat] suggestion clicked", { suggestion: s });
                  send(s);
                }}
                disabled={sending}
                className="text-xs rounded-full border border-zinc-300 hover:border-[#0a66c2] hover:text-[#0a66c2] px-3 py-1.5 text-zinc-700 disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="max-w-3xl mx-auto px-4 pb-4 flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your headline, About, experience, or skills…"
            className="flex-1 rounded-full border border-zinc-300 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0a66c2] focus:border-[#0a66c2]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="rounded-full bg-[#0a66c2] hover:bg-[#004182] disabled:opacity-50 text-white font-semibold px-5 text-sm"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}

/**
 * Parse a Server-Sent-Events stream into a sequence of `data:` payloads.
 * Implements just enough of the SSE spec for our single-event-per-message
 * format (`data: <json>\n\n`).
 */
async function* readSSE(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ChatStreamEvent, void, void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // SSE events are separated by a blank line (\n\n). Process every
      // complete event currently in the buffer; keep the trailing partial.
      let sep: number;
      while ((sep = buffer.indexOf("\n\n")) !== -1) {
        const raw = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        const dataLines = raw
          .split("\n")
          .filter((l) => l.startsWith("data:"))
          .map((l) => l.slice(5).trimStart());
        if (dataLines.length === 0) continue;
        const payload = dataLines.join("\n");
        try {
          yield JSON.parse(payload) as ChatStreamEvent;
        } catch {
          // Skip malformed events rather than killing the whole stream.
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
