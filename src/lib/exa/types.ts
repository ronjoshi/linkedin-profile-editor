import "server-only";
import { z } from "zod";

export const SearchModeSchema = z.enum([
  "qualifications",
  "people",
  "company",
  "general",
]);
export type SearchMode = z.infer<typeof SearchModeSchema>;

const BaseInput = z.object({
  numResults: z.number().int().min(1).max(25).optional(),
  includeDomains: z.array(z.string()).optional(),
  excludeDomains: z.array(z.string()).optional(),
  startPublishedDate: z.string().optional(),
  endPublishedDate: z.string().optional(),
  livecrawl: z.boolean().optional(),
});

export const QualificationsInputSchema = BaseInput.extend({
  mode: z.literal("qualifications"),
  role: z.string().min(1),
  seniority: z.string().optional(),
  industry: z.string().optional(),
  skills: z.array(z.string()).optional(),
});
export type QualificationsInput = z.infer<typeof QualificationsInputSchema>;

export const PeopleInputSchema = BaseInput.extend({
  mode: z.literal("people"),
  role: z.string().min(1),
  company: z.string().optional(),
  location: z.string().optional(),
});
export type PeopleInput = z.infer<typeof PeopleInputSchema>;

export const CompanyInputSchema = BaseInput.extend({
  mode: z.literal("company"),
  name: z.string().min(1),
  focus: z
    .enum(["overview", "hiring", "news", "competitors"])
    .optional(),
});
export type CompanyInput = z.infer<typeof CompanyInputSchema>;

export const GeneralInputSchema = BaseInput.extend({
  mode: z.literal("general"),
  query: z.string().min(1),
});
export type GeneralInput = z.infer<typeof GeneralInputSchema>;

export const ExaSearchInputSchema = z.discriminatedUnion("mode", [
  QualificationsInputSchema,
  PeopleInputSchema,
  CompanyInputSchema,
  GeneralInputSchema,
]);
export type ExaSearchInput = z.infer<typeof ExaSearchInputSchema>;

export type ExaResultItem = {
  id: string;
  url: string;
  title: string | null;
  author?: string;
  publishedDate?: string;
  score?: number;
  text?: string;
  highlights?: string[];
  summary?: string;
};

export type ExaSearchResult = {
  mode: SearchMode;
  query: string;
  results: ExaResultItem[];
  requestId: string;
  costDollars?: unknown;
  resolvedSearchType?: string;
};
