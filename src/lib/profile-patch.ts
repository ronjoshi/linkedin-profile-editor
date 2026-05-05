import type { Education, Experience, Profile, Skill } from "./profile-types";

/**
 * The shape of every profile edit emitted by the LLM's tool calls.
 *
 * The server-side tool definitions in `src/lib/llm/profile-tools.ts` produce
 * values of this union; the client (Chat component / profile context) consumes
 * them via `applyToolPatch`. Keeping the type here — outside the `llm/` folder
 * which is `server-only` — lets both sides share it without dragging server
 * imports into the client bundle.
 */
export type ProfilePatchOp =
  | { op: "update_profile"; patch: Partial<Profile> }
  | { op: "add_experience"; experience: Experience }
  | { op: "update_experience"; id: string; patch: Partial<Experience> }
  | { op: "remove_experience"; id: string }
  | { op: "add_education"; education: Education }
  | { op: "update_education"; id: string; patch: Partial<Education> }
  | { op: "remove_education"; id: string }
  | { op: "add_skill"; skill: Skill }
  | { op: "update_skill"; id: string; patch: Partial<Skill> }
  | { op: "remove_skill"; id: string };
