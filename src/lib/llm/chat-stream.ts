import "server-only";
import { DEFAULT_MODEL, getLLMClient } from "./client";
import { runTool, toOpenAITools } from "./tools";
import type { ChatMessage, ChatRequest } from "./types";

/**
 * Event stream variant of chat(). Same tool-call loop, but yields events as
 * the conversation progresses so the client can render tool calls and tool
 * results inline, before the final assistant reply arrives.
 *
 * Event kinds:
 *   - assistant_message: text reply from the model (may have empty content if
 *     the turn was purely tool calls)
 *   - tool_call:        the model decided to call a tool with these args
 *   - tool_result:      the result of running that tool
 *   - done:             terminal — full updated history + the final reply
 *   - error:            terminal — something went wrong
 */
export type ChatStreamEvent =
  | {
      type: "assistant_message";
      content: string;
      hasToolCalls: boolean;
    }
  | {
      type: "tool_call";
      id: string;
      name: string;
      arguments: string;
    }
  | {
      type: "tool_result";
      id: string;
      name: string;
      content: string;
    }
  | {
      type: "done";
      messages: ChatMessage[];
      reply: string;
    }
  | {
      type: "error";
      message: string;
    };

const DEFAULT_MAX_ROUNDTRIPS = 5;

export async function* chatStream(
  req: ChatRequest,
): AsyncGenerator<ChatStreamEvent, void, void> {
  const client = getLLMClient();
  const tools = req.tools ?? [];
  const maxRoundtrips = req.maxToolRoundtrips ?? DEFAULT_MAX_ROUNDTRIPS;
  const model = req.model ?? DEFAULT_MODEL;

  const history: ChatMessage[] = [...req.messages];

  try {
    for (let round = 0; round <= maxRoundtrips; round++) {
      const lastRound = round === maxRoundtrips;

      const response = await client.chat.completions.create({
        model,
        messages: history,
        temperature: req.temperature,
        tools:
          tools.length > 0 && !lastRound ? toOpenAITools(tools) : undefined,
      });

      const choice = response.choices[0];
      if (!choice?.message) {
        yield { type: "error", message: "LLM returned no message" };
        return;
      }

      history.push(choice.message as ChatMessage);

      const toolCalls = choice.message.tool_calls ?? [];
      const text = choice.message.content ?? "";

      yield {
        type: "assistant_message",
        content: text,
        hasToolCalls: toolCalls.length > 0,
      };

      if (toolCalls.length === 0) {
        yield { type: "done", messages: history, reply: text };
        return;
      }

      // Surface the tool intents before running them so the user sees what's
      // about to happen.
      for (const call of toolCalls) {
        if (call.type !== "function") continue;
        yield {
          type: "tool_call",
          id: call.id,
          name: call.function.name,
          arguments: call.function.arguments,
        };
      }

      // Run tools in parallel; emit each result as it lands.
      await Promise.all(
        toolCalls.map(async (call) => {
          if (call.type !== "function") return;
          const content = await runTool(
            tools,
            call.function.name,
            call.function.arguments,
          );
          history.push({
            role: "tool",
            tool_call_id: call.id,
            content,
          });
        }),
      );

      // Emit results in call order (after all have completed) so client UI
      // renders cleanly without holes.
      for (const call of toolCalls) {
        if (call.type !== "function") continue;
        const toolMsg = history.findLast(
          (m) => m.role === "tool" && m.tool_call_id === call.id,
        );
        yield {
          type: "tool_result",
          id: call.id,
          name: call.function.name,
          content: typeof toolMsg?.content === "string" ? toolMsg.content : "",
        };
      }
    }

    yield {
      type: "error",
      message: "Tool-call loop exited without a final assistant reply",
    };
  } catch (err) {
    yield {
      type: "error",
      message: err instanceof Error ? err.message : "Unknown error",
    };
  }
}
