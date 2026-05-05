import "server-only";
import { z } from "zod";
import { getExaClient } from "./exa";
import { FAKE_PROFILE } from "./fake-profile";
import { DEFAULT_MODEL, getLLMClient } from "./llm/client";
import type { Profile } from "./profile-types";

export type ScrapeResult = {
  profile: Profile;
  source: "exa" | "fallback";
  warning?: string;
  rawTextPreview?: string;
};

export function isLinkedInUrl(url: string): boolean {
  return /^https?:\/\/([\w.]+\.)?linkedin\.com\/in\/[^/?#\s]+/i.test(url);
}

/**
 * Scrape a LinkedIn profile via Exa.
 *
 *   1. Fetch the page contents (text + summary) using Exa's getContents.
 *      Exa actually crawls the page server-side so we get readable text even
 *      though LinkedIn auth-walls direct fetches.
 *   2. Hand the text to the LLM with a strict JSON schema and have it extract
 *      Profile fields. We can't naive-regex this because the layout varies.
 *   3. If anything goes wrong (no key, empty page, model failure), fall back
 *      to a slug-derived sample profile and surface a warning.
 */
export async function scrapeLinkedIn(url: string): Promise<ScrapeResult> {
  console.log("[scrape] scrapeLinkedIn start", { url });
  if (!isLinkedInUrl(url)) {
    throw new Error("Not a valid LinkedIn profile URL.");
  }

  if (!process.env.EXA_API_KEY) {
    console.warn("[scrape] EXA_API_KEY missing — using fallback");
    return {
      profile: deriveFallbackProfile(url),
      source: "fallback",
      warning:
        "EXA_API_KEY not set — returning a sample profile shaped from the URL slug.",
    };
  }

  let pageText = "";
  let summary = "";
  try {
    console.log("[scrape] calling Exa getContents (web scrape)", { url });
    const exa = getExaClient();
    const res = await exa.getContents([url], {
      text: { maxCharacters: 12_000 },
      summary: { query: "professional background, experience, skills" },
      livecrawl: "fallback",
    });
    const first = res.results?.[0];
    pageText = first?.text ?? "";
    summary = first?.summary ?? "";
    console.log("[scrape] Exa getContents complete", {
      pageTextLength: pageText.length,
      summaryLength: summary.length,
    });
  } catch (err) {
    console.error("[scrape] Exa getContents failed", err);
    return {
      profile: deriveFallbackProfile(url),
      source: "fallback",
      warning: `Exa fetch failed (${err instanceof Error ? err.message : "unknown error"}). Showing a sample profile instead.`,
    };
  }

  if (!pageText && !summary) {
    console.warn("[scrape] Exa returned no content");
    return {
      profile: deriveFallbackProfile(url),
      source: "fallback",
      warning:
        "Exa returned no page content for that URL. Showing a sample profile instead.",
    };
  }

  try {
    console.log("[scrape] extracting profile via LLM");
    const profile = await extractProfileFromText({
      url,
      pageText,
      summary,
    });
    console.log("[scrape] LLM extraction complete", {
      fullName: profile.fullName,
      experiences: profile.experiences.length,
      education: profile.education.length,
      skills: profile.skills.length,
    });
    return {
      profile,
      source: "exa",
      rawTextPreview: pageText.slice(0, 400),
    };
  } catch (err) {
    console.error("[scrape] LLM extraction failed", err);
    return {
      profile: deriveFallbackProfile(url),
      source: "fallback",
      warning: `Profile extraction failed (${err instanceof Error ? err.message : "unknown error"}). Showing a sample profile instead.`,
    };
  }
}

function deriveFallbackProfile(url: string): Profile {
  const slug = url.split("/in/")[1]?.split(/[/?#]/)[0] ?? "user";
  const fullName = slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
  return {
    ...FAKE_PROFILE,
    fullName: fullName || FAKE_PROFILE.fullName,
    linkedinUrl: url,
  };
}

// ---- LLM extraction --------------------------------------------------------

const ExtractedProfileSchema = z.object({
  fullName: z.string(),
  headline: z.string(),
  location: z.string(),
  about: z.string(),
  connections: z.number().optional(),
  experiences: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      employmentType: z.string().optional(),
      location: z.string().optional(),
      startDate: z.string(),
      endDate: z.string().optional(),
      current: z.boolean().optional(),
      description: z.string().optional(),
    }),
  ),
  education: z.array(
    z.object({
      school: z.string(),
      degree: z.string().optional(),
      fieldOfStudy: z.string().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      description: z.string().optional(),
    }),
  ),
  skills: z.array(z.string()),
});

async function extractProfileFromText(args: {
  url: string;
  pageText: string;
  summary: string;
}): Promise<Profile> {
  const client = getLLMClient();

  // Note: we don't pass `response_format: { type: "json_object" }`. The Vercel
  // AI Gateway rejects that parameter for Anthropic models with a 400. Claude
  // reliably returns clean JSON when the system prompt asks for it directly,
  // and we strip ```json fences below as a belt-and-suspenders.
  const system = `You extract structured data from raw LinkedIn profile text. Return ONLY a JSON object — no prose, no markdown fences. Use empty strings or empty arrays for missing fields. Dates should be "YYYY-MM" when known, "YYYY" if only year is known, or empty string. Do NOT invent information that isn't in the source.`;

  const user = `URL: ${args.url}

EXA SUMMARY:
${args.summary || "(none)"}

PAGE TEXT:
${args.pageText || "(empty)"}

Return JSON with this exact shape:
{
  "fullName": string,
  "headline": string,
  "location": string,
  "about": string,
  "connections": number (optional),
  "experiences": [{ "title", "company", "employmentType"?, "location"?, "startDate", "endDate"?, "current"?, "description"? }],
  "education": [{ "school", "degree"?, "fieldOfStudy"?, "startDate"?, "endDate"?, "description"? }],
  "skills": [string]
}`;

  console.log("[scrape] LLM extraction request", {
    model: DEFAULT_MODEL,
    userPromptLength: user.length,
  });
  const response = await client.chat.completions.create({
    model: DEFAULT_MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0,
  });
  console.log("[scrape] LLM extraction response", {
    finishReason: response.choices[0]?.finish_reason,
    usage: response.usage,
  });

  const raw = response.choices[0]?.message?.content ?? "";
  const content = stripJsonFences(raw);
  const parsed = ExtractedProfileSchema.safeParse(JSON.parse(content));
  if (!parsed.success) {
    throw new Error(
      `Model returned invalid profile JSON: ${parsed.error.message.slice(0, 200)}`,
    );
  }
  const data = parsed.data;

  return {
    fullName: data.fullName,
    headline: data.headline,
    location: data.location,
    about: data.about,
    connections: data.connections,
    linkedinUrl: args.url,
    experiences: data.experiences.map((e, i) => ({
      id: `exp-${i}`,
      title: e.title,
      company: e.company,
      employmentType: e.employmentType,
      location: e.location,
      startDate: e.startDate,
      endDate: e.endDate,
      current: e.current ?? !e.endDate,
      description: e.description,
    })),
    education: data.education.map((e, i) => ({
      id: `edu-${i}`,
      school: e.school,
      degree: e.degree,
      fieldOfStudy: e.fieldOfStudy,
      startDate: e.startDate ?? "",
      endDate: e.endDate ?? "",
      description: e.description,
    })),
    skills: data.skills.map((name, i) => ({ id: `sk-${i}`, name })),
  };
}

function stripJsonFences(s: string): string {
  const trimmed = s.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}
