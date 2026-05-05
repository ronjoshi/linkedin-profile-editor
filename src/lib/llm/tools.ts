import "server-only";
import type OpenAI from "openai";
import type { ToolDefinition } from "./types";

/**
 * Convert our internal ToolDefinition[] into the array shape the OpenAI SDK
 * (and therefore the Vercel AI Gateway) expects on the `tools` field.
 */
export function toOpenAITools(
  tools: ToolDefinition[],
): OpenAI.Chat.Completions.ChatCompletionTool[] {
  return tools.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));
}

/**
 * Look up a tool by name and run it with the JSON-decoded args from the model.
 * Errors are caught and returned as a JSON payload so the model can recover
 * (rather than hard-failing the whole conversation).
 */
export async function runTool(
  tools: ToolDefinition[],
  name: string,
  rawArgs: string,
): Promise<string> {
  const tool = tools.find((t) => t.name === name);
  if (!tool) {
    return JSON.stringify({ error: `Unknown tool: ${name}` });
  }

  let args: unknown;
  try {
    args = rawArgs ? JSON.parse(rawArgs) : {};
  } catch (err) {
    return JSON.stringify({
      error: "Tool arguments were not valid JSON",
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  try {
    const result = await tool.execute(args);
    return typeof result === "string" ? result : JSON.stringify(result);
  } catch (err) {
    return JSON.stringify({
      error: "Tool execution failed",
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}
