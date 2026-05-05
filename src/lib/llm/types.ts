import "server-only";
import type OpenAI from "openai";

/**
 * The conversation history we persist & pass to the model.
 *
 * We mirror the OpenAI Chat Completions message shape so that tool calls and
 * tool results are first-class citizens of the history (not flattened to text).
 * That means a single "turn" can contain:
 *   - a system message
 *   - a user message
 *   - one or more assistant messages with `tool_calls`
 *   - one `tool` message per tool call (carrying the result)
 *   - a final assistant message with the natural-language reply
 *
 * Re-exporting the SDK type keeps us aligned with whatever the gateway accepts.
 */
export type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;

export type ToolCall = OpenAI.Chat.Completions.ChatCompletionMessageToolCall;

/**
 * A tool the model can call. `execute` runs server-side; its return value is
 * JSON-serialized and fed back to the model as a `tool` message.
 */
export type ToolDefinition<TArgs = unknown, TResult = unknown> = {
  name: string;
  description: string;
  /** JSON Schema describing the arguments. */
  parameters: Record<string, unknown>;
  execute: (args: TArgs) => Promise<TResult> | TResult;
};

export type ChatRequest = {
  messages: ChatMessage[];
  tools?: ToolDefinition[];
  /** Override the default model for this call. */
  model?: string;
  /** Hard cap on tool-call rounds before we force a final reply. */
  maxToolRoundtrips?: number;
  temperature?: number;
};

export type ChatResult = {
  /** The full updated history, including any tool_calls / tool messages. */
  messages: ChatMessage[];
  /** The final assistant text reply (convenience accessor). */
  reply: string;
};
