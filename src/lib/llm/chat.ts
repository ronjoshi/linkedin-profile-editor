import "server-only";
import { DEFAULT_MODEL, getLLMClient } from "./client";
import { runTool, toOpenAITools } from "./tools";
import type { ChatMessage, ChatRequest, ChatResult } from "./types";

const DEFAULT_MAX_ROUNDTRIPS = 5;

/**
 * Run a chat completion against the Vercel AI Gateway, transparently handling
 * the tool-call loop:
 *
 *   user → assistant(tool_calls) → tool(result) → assistant(tool_calls?) → ...
 *
 * The loop terminates when the model returns an assistant message with no
 * tool_calls, or when we hit `maxToolRoundtrips` (in which case we ask the
 * model for a final answer with tools disabled).
 *
 * The returned `messages` array is the full updated history — callers should
 * persist it as the new conversation state.
 */
export async function chat(req: ChatRequest): Promise<ChatResult> {
  const client = getLLMClient();
  const tools = req.tools ?? [];
  const maxRoundtrips = req.maxToolRoundtrips ?? DEFAULT_MAX_ROUNDTRIPS;
  const model = req.model ?? DEFAULT_MODEL;

  const history: ChatMessage[] = [...req.messages];

  for (let round = 0; round <= maxRoundtrips; round++) {
    const lastRound = round === maxRoundtrips;

    const response = await client.chat.completions.create({
      model,
      messages: history,
      temperature: req.temperature,
      // On the final allowed round, disable tools so the model is forced to
      // produce a natural-language answer rather than another tool call.
      tools: tools.length > 0 && !lastRound ? toOpenAITools(tools) : undefined,
    });

    const choice = response.choices[0];
    if (!choice?.message) {
      throw new Error("LLM returned no message");
    }

    // Push the assistant message verbatim — including any tool_calls — so the
    // history stays valid for the next turn.
    history.push(choice.message as ChatMessage);

    const toolCalls = choice.message.tool_calls ?? [];
    if (toolCalls.length === 0) {
      return {
        messages: history,
        reply: choice.message.content ?? "",
      };
    }

    // Execute every tool call from this assistant turn before looping. Order
    // doesn't matter for correctness (each result carries its tool_call_id),
    // so we run them in parallel.
    const results = await Promise.all(
      toolCalls.map(async (call) => {
        if (call.type !== "function") {
          return {
            tool_call_id: call.id,
            content: JSON.stringify({
              error: `Unsupported tool call type: ${call.type}`,
            }),
          };
        }
        const content = await runTool(
          tools,
          call.function.name,
          call.function.arguments,
        );
        return { tool_call_id: call.id, content };
      }),
    );

    for (const r of results) {
      history.push({
        role: "tool",
        tool_call_id: r.tool_call_id,
        content: r.content,
      });
    }
  }

  // Should be unreachable: the lastRound branch above always returns.
  throw new Error("Tool-call loop exited without a final assistant reply");
}
