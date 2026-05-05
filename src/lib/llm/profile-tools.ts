import "server-only";
import type {
  Education,
  Experience,
  Profile,
} from "@/lib/profile-types";
import type { ProfilePatchOp } from "@/lib/profile-patch";
import type { ToolDefinition } from "./types";

/**
 * Tools the LLM can call to read and edit the user's LinkedIn profile.
 *
 * Architecture: server proposes, client applies. The profile lives in client
 * React state (see profile-context.tsx) — there is no server-side store. Each
 * mutating tool's `execute()` only validates and normalizes a patch, then
 * echoes it back as JSON. The Chat component reads tool_call events off the
 * SSE stream and dispatches them via `applyToolPatch` on the profile context.
 *
 * For that round-trip to be lossless, every patch we return is a value of
 * `ProfilePatchOp` — a discriminated union the client switches on.
 */

export type ProfileToolContext = {
  profile: Profile;
};

const DATE_RE = /^\d{4}(-\d{2})?$/;

function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

type ToolOk = { ok: true } & ProfilePatchOp;
type ToolErr = { ok: false; error: string };
type ToolResult = ToolOk | ToolErr;

const err = (error: string): ToolErr => ({ ok: false, error });

/**
 * `ToolDefinition.execute` is typed `(args: unknown) => unknown`, so each
 * tool's executor signature must accept `unknown`. This helper narrows
 * `args` to a Record before the tool reads named fields, returning a
 * structured error if the model sent something un-shaped.
 */
function asObj(args: unknown): Record<string, unknown> | ToolErr {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    return err("arguments must be a JSON object");
  }
  return args as Record<string, unknown>;
}
function isErr(x: unknown): x is ToolErr {
  return (
    typeof x === "object" && x !== null && (x as ToolErr).ok === false
  );
}

export function createProfileTools(
  ctx: ProfileToolContext,
): ToolDefinition[] {
  const { profile } = ctx;

  const tools: ToolDefinition[] = [
    // ---------------------------------------------------------------- read

    {
      name: "get_profile",
      description:
        "Return the user's full current LinkedIn profile (basic info, experiences, education, skills) as JSON. Call this first whenever you need ids of items to edit, or to inspect current values before suggesting changes.",
      parameters: {
        type: "object",
        properties: {},
      },
      execute: () => profile,
    },

    // -------------------------------------------------------- scalar fields

    {
      name: "update_headline",
      description:
        "Replace the profile headline (the one-line tagline under the user's name). Use for any rewrite of the headline.",
      parameters: {
        type: "object",
        properties: {
          headline: {
            type: "string",
            description: "The new headline. Aim for under 220 characters.",
          },
        },
        required: ["headline"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.headline !== "string" || !a.headline.trim()) {
          return err("headline must be a non-empty string");
        }
        return {
          ok: true,
          op: "update_profile",
          patch: { headline: a.headline },
        };
      },
    },

    {
      name: "update_about",
      description:
        "Replace the profile's About / Summary section. Use for any rewrite of the About paragraph.",
      parameters: {
        type: "object",
        properties: {
          about: {
            type: "string",
            description:
              "The new About text. LinkedIn allows up to 2,600 characters; aim for 1,200–2,000 with concrete metrics.",
          },
        },
        required: ["about"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.about !== "string") {
          return err("about must be a string");
        }
        return {
          ok: true,
          op: "update_profile",
          patch: { about: a.about },
        };
      },
    },

    {
      name: "update_basic_info",
      description:
        "Update the user's name and/or location. Pass only the fields you want to change; at least one is required.",
      parameters: {
        type: "object",
        properties: {
          fullName: { type: "string", description: "Full display name." },
          location: {
            type: "string",
            description: "Free-text location, e.g. 'San Francisco Bay Area'.",
          },
        },
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        const patch: Partial<Profile> = {};
        if (a.fullName !== undefined) {
          if (typeof a.fullName !== "string" || !a.fullName.trim()) {
            return err("fullName must be a non-empty string");
          }
          patch.fullName = a.fullName;
        }
        if (a.location !== undefined) {
          if (typeof a.location !== "string") {
            return err("location must be a string");
          }
          patch.location = a.location;
        }
        if (Object.keys(patch).length === 0) {
          return err("pass at least one of fullName or location");
        }
        return { ok: true, op: "update_profile", patch };
      },
    },

    // -------------------------------------------------------- experiences

    {
      name: "add_experience",
      description:
        "Add a new work experience entry to the top of the experiences list. Dates are 'YYYY-MM' (e.g. '2022-03') or 'YYYY'.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Job title." },
          company: { type: "string", description: "Company name." },
          startDate: {
            type: "string",
            description: "Start date as YYYY-MM or YYYY.",
          },
          employmentType: {
            type: "string",
            description:
              "e.g. 'Full-time', 'Part-time', 'Internship', 'Contract'.",
          },
          location: { type: "string" },
          endDate: {
            type: "string",
            description:
              "End date as YYYY-MM or YYYY. Omit (and set current=true) for the present role.",
          },
          current: {
            type: "boolean",
            description: "True if this is the user's current role.",
          },
          description: {
            type: "string",
            description:
              "Bullet-style achievements. Prefer concrete outcomes with metrics.",
          },
        },
        required: ["title", "company", "startDate"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.title !== "string" || !a.title.trim()) {
          return err("title is required");
        }
        if (typeof a.company !== "string" || !a.company.trim()) {
          return err("company is required");
        }
        if (typeof a.startDate !== "string" || !DATE_RE.test(a.startDate)) {
          return err("startDate must match YYYY or YYYY-MM");
        }
        if (
          a.endDate !== undefined &&
          (typeof a.endDate !== "string" || !DATE_RE.test(a.endDate))
        ) {
          return err("endDate must match YYYY or YYYY-MM");
        }
        const isCurrent = a.current === true;
        const exp: Experience = {
          id: makeId("exp"),
          title: a.title,
          company: a.company,
          startDate: a.startDate,
          ...(typeof a.employmentType === "string" && {
            employmentType: a.employmentType,
          }),
          ...(typeof a.location === "string" && { location: a.location }),
          ...(!isCurrent &&
            typeof a.endDate === "string" && { endDate: a.endDate }),
          ...(isCurrent && { current: true }),
          ...(typeof a.description === "string" && {
            description: a.description,
          }),
        };
        return { ok: true, op: "add_experience", experience: exp };
      },
    },

    {
      name: "update_experience",
      description:
        "Update one experience entry by id. Call get_profile first to find the right id. Pass only the fields you want to change in `patch`.",
      parameters: {
        type: "object",
        properties: {
          id: {
            type: "string",
            description: "The experience's id, e.g. 'exp-1'.",
          },
          patch: {
            type: "object",
            description:
              "Fields to change. Setting current=true clears endDate automatically.",
            properties: {
              title: { type: "string" },
              company: { type: "string" },
              employmentType: { type: "string" },
              location: { type: "string" },
              startDate: { type: "string", description: "YYYY or YYYY-MM" },
              endDate: { type: "string", description: "YYYY or YYYY-MM" },
              current: { type: "boolean" },
              description: { type: "string" },
            },
          },
        },
        required: ["id", "patch"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.id !== "string") return err("id must be a string");
        if (!profile.experiences.some((e) => e.id === a.id)) {
          return err(`no experience with id '${a.id}'`);
        }
        if (
          !a.patch ||
          typeof a.patch !== "object" ||
          Array.isArray(a.patch)
        ) {
          return err("patch must be an object");
        }
        const p = a.patch as Record<string, unknown>;
        const out: Partial<Experience> = {};
        const stringFields: (keyof Experience)[] = [
          "title",
          "company",
          "employmentType",
          "location",
          "description",
        ];
        for (const f of stringFields) {
          if (p[f] !== undefined) {
            if (typeof p[f] !== "string") return err(`${f} must be a string`);
            (out as Record<string, unknown>)[f] = p[f];
          }
        }
        if (p.startDate !== undefined) {
          if (typeof p.startDate !== "string" || !DATE_RE.test(p.startDate)) {
            return err("startDate must match YYYY or YYYY-MM");
          }
          out.startDate = p.startDate;
        }
        if (p.endDate !== undefined) {
          if (typeof p.endDate !== "string" || !DATE_RE.test(p.endDate)) {
            return err("endDate must match YYYY or YYYY-MM");
          }
          out.endDate = p.endDate;
        }
        if (p.current !== undefined) {
          if (typeof p.current !== "boolean") {
            return err("current must be a boolean");
          }
          out.current = p.current;
          // Marking a role current implicitly clears its end date.
          if (p.current === true) out.endDate = undefined;
        }
        if (Object.keys(out).length === 0) {
          return err("patch must include at least one field");
        }
        return { ok: true, op: "update_experience", id: a.id, patch: out };
      },
    },

    {
      name: "remove_experience",
      description: "Delete one experience entry by id.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "The experience's id." },
        },
        required: ["id"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.id !== "string") return err("id must be a string");
        if (!profile.experiences.some((e) => e.id === a.id)) {
          return err(`no experience with id '${a.id}'`);
        }
        return { ok: true, op: "remove_experience", id: a.id };
      },
    },

    // ----------------------------------------------------------- education

    {
      name: "add_education",
      description: "Add a new education entry to the top of the education list.",
      parameters: {
        type: "object",
        properties: {
          school: { type: "string" },
          degree: { type: "string", description: "e.g. 'B.S.', 'M.S.', 'Ph.D.'." },
          fieldOfStudy: { type: "string" },
          startDate: { type: "string", description: "YYYY or YYYY-MM" },
          endDate: { type: "string", description: "YYYY or YYYY-MM" },
          description: { type: "string" },
        },
        required: ["school"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.school !== "string" || !a.school.trim()) {
          return err("school is required");
        }
        for (const f of ["startDate", "endDate"] as const) {
          if (
            a[f] !== undefined &&
            (typeof a[f] !== "string" || !DATE_RE.test(a[f] as string))
          ) {
            return err(`${f} must match YYYY or YYYY-MM`);
          }
        }
        const edu: Education = {
          id: makeId("edu"),
          school: a.school,
          ...(typeof a.degree === "string" && { degree: a.degree }),
          ...(typeof a.fieldOfStudy === "string" && {
            fieldOfStudy: a.fieldOfStudy,
          }),
          ...(typeof a.startDate === "string" && {
            startDate: a.startDate,
          }),
          ...(typeof a.endDate === "string" && { endDate: a.endDate }),
          ...(typeof a.description === "string" && {
            description: a.description,
          }),
        };
        return { ok: true, op: "add_education", education: edu };
      },
    },

    {
      name: "update_education",
      description:
        "Update one education entry by id. Call get_profile first to find the right id.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          patch: {
            type: "object",
            properties: {
              school: { type: "string" },
              degree: { type: "string" },
              fieldOfStudy: { type: "string" },
              startDate: { type: "string", description: "YYYY or YYYY-MM" },
              endDate: { type: "string", description: "YYYY or YYYY-MM" },
              description: { type: "string" },
            },
          },
        },
        required: ["id", "patch"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.id !== "string") return err("id must be a string");
        if (!profile.education.some((e) => e.id === a.id)) {
          return err(`no education with id '${a.id}'`);
        }
        if (
          !a.patch ||
          typeof a.patch !== "object" ||
          Array.isArray(a.patch)
        ) {
          return err("patch must be an object");
        }
        const p = a.patch as Record<string, unknown>;
        const out: Partial<Education> = {};
        const stringFields: (keyof Education)[] = [
          "school",
          "degree",
          "fieldOfStudy",
          "description",
        ];
        for (const f of stringFields) {
          if (p[f] !== undefined) {
            if (typeof p[f] !== "string") return err(`${f} must be a string`);
            (out as Record<string, unknown>)[f] = p[f];
          }
        }
        for (const f of ["startDate", "endDate"] as const) {
          if (p[f] !== undefined) {
            if (typeof p[f] !== "string" || !DATE_RE.test(p[f] as string)) {
              return err(`${f} must match YYYY or YYYY-MM`);
            }
            out[f] = p[f] as string;
          }
        }
        if (Object.keys(out).length === 0) {
          return err("patch must include at least one field");
        }
        return { ok: true, op: "update_education", id: a.id, patch: out };
      },
    },

    {
      name: "remove_education",
      description: "Delete one education entry by id.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
        },
        required: ["id"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.id !== "string") return err("id must be a string");
        if (!profile.education.some((e) => e.id === a.id)) {
          return err(`no education with id '${a.id}'`);
        }
        return { ok: true, op: "remove_education", id: a.id };
      },
    },

    // ---------------------------------------------------------------- skills

    {
      name: "add_skill",
      description:
        "Add a new skill to the user's skills list. Use the canonical skill name (e.g. 'Rust', 'Distributed Systems', not 'rust programming').",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "The skill name." },
        },
        required: ["name"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.name !== "string" || !a.name.trim()) {
          return err("name must be a non-empty string");
        }
        const trimmed = a.name.trim();
        if (
          profile.skills.some(
            (s) => s.name.toLowerCase() === trimmed.toLowerCase(),
          )
        ) {
          return err(`'${trimmed}' is already in the skills list`);
        }
        return {
          ok: true,
          op: "add_skill",
          skill: { id: makeId("sk"), name: trimmed },
        };
      },
    },

    {
      name: "update_skill",
      description: "Rename one skill by id.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string", description: "The new skill name." },
        },
        required: ["id", "name"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.id !== "string") return err("id must be a string");
        if (!profile.skills.some((s) => s.id === a.id)) {
          return err(`no skill with id '${a.id}'`);
        }
        if (typeof a.name !== "string" || !a.name.trim()) {
          return err("name must be a non-empty string");
        }
        return {
          ok: true,
          op: "update_skill",
          id: a.id,
          patch: { name: a.name.trim() },
        };
      },
    },

    {
      name: "remove_skill",
      description: "Delete one skill by id.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
        },
        required: ["id"],
      },
      execute: (raw: unknown): ToolResult => {
        const a = asObj(raw);
        if (isErr(a)) return a;
        if (typeof a.id !== "string") return err("id must be a string");
        if (!profile.skills.some((s) => s.id === a.id)) {
          return err(`no skill with id '${a.id}'`);
        }
        return { ok: true, op: "remove_skill", id: a.id };
      },
    },
  ];

  return tools;
}
