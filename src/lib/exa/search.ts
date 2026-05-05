import "server-only";
import { getExaClient } from "./client";
import type {
  CompanyInput,
  ExaResultItem,
  ExaSearchInput,
  ExaSearchResult,
  GeneralInput,
  PeopleInput,
  QualificationsInput,
} from "./types";

const DEFAULT_NUM_RESULTS = 8;

/**
 * Build the natural-language Exa query for a given structured input. Exa is a
 * neural search engine — it rewards descriptive prose ("a job posting for…")
 * over keyword-style queries.
 */
function buildQuery(input: ExaSearchInput): string {
  switch (input.mode) {
    case "qualifications": {
      const parts = [
        `Up-to-date qualifications, requirements, and skill expectations for a ${input.seniority ?? ""} ${input.role} role`.trim(),
      ];
      if (input.industry) parts.push(`in the ${input.industry} industry`);
      if (input.skills?.length)
        parts.push(`with emphasis on ${input.skills.join(", ")}`);
      return parts.join(" ");
    }
    case "people": {
      const parts = [`Top-tier ${input.role}s`];
      if (input.company) parts.push(`at ${input.company}`);
      if (input.location) parts.push(`based in ${input.location}`);
      parts.push("with public profiles, talks, or writing");
      return parts.join(" ");
    }
    case "company": {
      const focus = input.focus ?? "overview";
      const verb = {
        overview: "Overview, mission, and recent traction for",
        hiring: "Open roles, hiring signals, and team growth at",
        news: "Recent news, funding, and announcements about",
        competitors: "Direct competitors and peers of",
      }[focus];
      return `${verb} ${input.name}`;
    }
    case "general":
      return input.query;
  }
}

function defaultsForMode(input: ExaSearchInput): {
  category?:
    | "company"
    | "research paper"
    | "news"
    | "pdf"
    | "personal site"
    | "financial report"
    | "people";
  includeDomains?: string[];
} {
  switch (input.mode) {
    case "qualifications":
      return { category: "company" };
    case "people":
      return { category: "people" };
    case "company":
      return input.focus === "news"
        ? { category: "news" }
        : { category: "company" };
    case "general":
      return {};
  }
}

function normalizeResult(r: {
  id: string;
  url: string;
  title: string | null;
  author?: string;
  publishedDate?: string;
  score?: number;
  text?: string;
  highlights?: string[];
  summary?: string;
}): ExaResultItem {
  return {
    id: r.id,
    url: r.url,
    title: r.title,
    author: r.author,
    publishedDate: r.publishedDate,
    score: r.score,
    text: r.text,
    highlights: r.highlights,
    summary: r.summary,
  };
}

export async function exaSearch(
  input: ExaSearchInput,
): Promise<ExaSearchResult> {
  const exa = getExaClient();
  const query = buildQuery(input);
  const defaults = defaultsForMode(input);

  const response = await exa.searchAndContents(query, {
    type: "auto",
    numResults: input.numResults ?? DEFAULT_NUM_RESULTS,
    category: defaults.category,
    includeDomains: input.includeDomains ?? defaults.includeDomains,
    excludeDomains: input.excludeDomains,
    startPublishedDate: input.startPublishedDate,
    endPublishedDate: input.endPublishedDate,
    livecrawl: input.livecrawl ? "always" : "fallback",
    text: { maxCharacters: 2000 },
    highlights: { numSentences: 2, highlightsPerUrl: 3, query },
    summary: true,
  });

  return {
    mode: input.mode,
    query,
    results: response.results.map(normalizeResult),
    requestId: response.requestId,
    costDollars: response.costDollars,
    resolvedSearchType: response.resolvedSearchType,
  };
}

export const findQualifications = (input: Omit<QualificationsInput, "mode">) =>
  exaSearch({ mode: "qualifications", ...input });

export const findTopProfiles = (input: Omit<PeopleInput, "mode">) =>
  exaSearch({ mode: "people", ...input });

export const researchCompany = (input: Omit<CompanyInput, "mode">) =>
  exaSearch({ mode: "company", ...input });

export const generalSearch = (input: Omit<GeneralInput, "mode">) =>
  exaSearch({ mode: "general", ...input });
