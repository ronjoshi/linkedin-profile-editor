import type { Profile } from "@/lib/profile-types";
import { chatStream, type ChatMessage } from "@/lib/llm";
import { createProfileTools } from "@/lib/llm/profile-tools";
import { PROFILE_SYSTEM_PROMPT } from "@/lib/llm/system-prompt";

export const runtime = "nodejs";

type IncomingMessage = { role: "user" | "assistant"; content: string };

type IncomingBody = {
  messages?: IncomingMessage[];
  profile?: Profile;
};

export async function POST(req: Request) {
  let body: IncomingBody;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Invalid JSON body");
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  const profile = body.profile ?? null;

  if (!profile) {
    return jsonError(400, "Missing profile in request body");
  }

  const history: ChatMessage[] = [
    { role: "system", content: PROFILE_SYSTEM_PROMPT },
    ...messages.map((m) => ({ role: m.role, content: m.content }) as ChatMessage),
  ];

  const tools = createProfileTools({ profile });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (event: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      try {
        for await (const event of chatStream({ messages: history, tools })) {
          // Forward verbatim — the client knows the ChatStreamEvent shape.
          send(event);
          if (event.type === "done" || event.type === "error") break;
        }
      } catch (err) {
        send({
          type: "error",
          message: err instanceof Error ? err.message : "Unknown error",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

function jsonError(status: number, error: string) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
