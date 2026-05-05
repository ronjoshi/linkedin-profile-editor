import "server-only";
import OpenAI from "openai";

const DEFAULT_BASE_URL = "https://ai-gateway.vercel.sh/v1";

/**
 * Vercel AI Gateway is OpenAI-wire-compatible: same SDK, different baseURL +
 * `<provider>/<model>` model strings. The key only ever lives on the server.
 */
let client: OpenAI | null = null;

export function getLLMClient(): OpenAI {
  if (client) return client;

  const apiKey = process.env.AI_GATEWAY_API_KEY;
  if (!apiKey) {
    throw new Error(
      "AI_GATEWAY_API_KEY is not set. Add it to .env.local at the project root.",
    );
  }

  client = new OpenAI({
    apiKey,
    baseURL: process.env.AI_GATEWAY_BASE_URL ?? DEFAULT_BASE_URL,
  });

  return client;
}

export const DEFAULT_MODEL =
  process.env.AI_GATEWAY_MODEL ?? "anthropic/claude-sonnet-4.6";
