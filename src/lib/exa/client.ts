import "server-only";
import Exa from "exa-js";

let client: Exa | null = null;

export function getExaClient(): Exa {
  if (client) return client;

  const apiKey = process.env.EXA_API_KEY;
  if (!apiKey) {
    throw new Error(
      "EXA_API_KEY is not set. Add it to .env.local at the project root.",
    );
  }

  client = new Exa(apiKey, process.env.EXA_BASE_URL);
  return client;
}
