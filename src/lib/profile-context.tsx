"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  Education,
  Experience,
  Profile,
  Skill,
} from "./profile-types";
import type { ProfilePatchOp } from "./profile-patch";
import { FAKE_PROFILE } from "./fake-profile";

const STORAGE_KEY = "linkedin-strengthener:profile-v1";
const ONBOARDED_KEY = "linkedin-strengthener:onboarded-v1";

type ProfileContextValue = {
  profile: Profile;
  onboarded: boolean;
  hydrated: boolean;
  setProfile: (next: Profile) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  updateExperience: (id: string, patch: Partial<Experience>) => void;
  addExperience: () => void;
  removeExperience: (id: string) => void;
  updateEducation: (id: string, patch: Partial<Education>) => void;
  addEducation: () => void;
  removeEducation: (id: string) => void;
  updateSkill: (id: string, patch: Partial<Skill>) => void;
  addSkill: (name: string) => void;
  removeSkill: (id: string) => void;
  /** Apply an LLM tool-call patch to the profile. */
  applyToolPatch: (op: ProfilePatchOp) => void;
  markOnboarded: () => void;
  resetToFake: () => void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

function makeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfileState] = useState<Profile>(FAKE_PROFILE);
  const [onboarded, setOnboarded] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Hydrate from localStorage (an external system) on mount. The eslint
    // rule that flags setState-in-effect has a documented exception for
    // syncing with external systems; we can't use a lazy useState initializer
    // because this Client Component is SSR'd first and `localStorage` is
    // unavailable then.
    console.log("[ProfileContext] hydrating from localStorage");
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        console.log("[ProfileContext] loaded saved profile", { fullName: parsed?.fullName });
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setProfileState(parsed);
      } else {
        console.log("[ProfileContext] no saved profile, using fake default");
      }
      const wasOnboarded = localStorage.getItem(ONBOARDED_KEY) === "true";
      console.log("[ProfileContext] onboarded flag", { onboarded: wasOnboarded });
      setOnboarded(wasOnboarded);
    } catch (err) {
      console.warn("[ProfileContext] hydrate error", err);
      // ignore parse errors, fall back to fake profile
    }
    setHydrated(true);
    console.log("[ProfileContext] hydrated");
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    console.log("[ProfileContext] persisting profile to localStorage");
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }, [profile, hydrated]);

  const setProfile = useCallback((next: Profile) => {
    console.log("[ProfileContext] setProfile", { fullName: next.fullName });
    setProfileState(next);
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    console.log("[ProfileContext] updateProfile", { fields: Object.keys(patch) });
    setProfileState((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateExperience = useCallback(
    (id: string, patch: Partial<Experience>) => {
      console.log("[ProfileContext] updateExperience", {
        id,
        fields: Object.keys(patch),
      });
      setProfileState((prev) => ({
        ...prev,
        experiences: prev.experiences.map((e) =>
          e.id === id ? { ...e, ...patch } : e,
        ),
      }));
    },
    [],
  );

  const addExperience = useCallback(() => {
    console.log("[ProfileContext] addExperience");
    setProfileState((prev) => ({
      ...prev,
      experiences: [
        {
          id: makeId("exp"),
          title: "New role",
          company: "Company",
          startDate: "",
          current: true,
          description: "",
        },
        ...prev.experiences,
      ],
    }));
  }, []);

  const removeExperience = useCallback((id: string) => {
    console.log("[ProfileContext] removeExperience", { id });
    setProfileState((prev) => ({
      ...prev,
      experiences: prev.experiences.filter((e) => e.id !== id),
    }));
  }, []);

  const updateEducation = useCallback(
    (id: string, patch: Partial<Education>) => {
      console.log("[ProfileContext] updateEducation", {
        id,
        fields: Object.keys(patch),
      });
      setProfileState((prev) => ({
        ...prev,
        education: prev.education.map((e) =>
          e.id === id ? { ...e, ...patch } : e,
        ),
      }));
    },
    [],
  );

  const addEducation = useCallback(() => {
    console.log("[ProfileContext] addEducation");
    setProfileState((prev) => ({
      ...prev,
      education: [
        {
          id: makeId("edu"),
          school: "School",
          degree: "",
          fieldOfStudy: "",
          startDate: "",
          endDate: "",
        },
        ...prev.education,
      ],
    }));
  }, []);

  const removeEducation = useCallback((id: string) => {
    console.log("[ProfileContext] removeEducation", { id });
    setProfileState((prev) => ({
      ...prev,
      education: prev.education.filter((e) => e.id !== id),
    }));
  }, []);

  const updateSkill = useCallback((id: string, patch: Partial<Skill>) => {
    console.log("[ProfileContext] updateSkill", { id, fields: Object.keys(patch) });
    setProfileState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const addSkill = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
      console.log("[ProfileContext] addSkill skipped (empty)");
      return;
    }
    console.log("[ProfileContext] addSkill", { name: trimmed });
    setProfileState((prev) => ({
      ...prev,
      skills: [...prev.skills, { id: makeId("sk"), name: trimmed }],
    }));
  }, []);

  const removeSkill = useCallback((id: string) => {
    console.log("[ProfileContext] removeSkill", { id });
    setProfileState((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s.id !== id),
    }));
  }, []);

  // Apply a patch produced by the LLM's tool call. The server validates and
  // normalizes; here we just dispatch into the same setters used by the UI so
  // that AI-driven and hand-driven edits go through one code path.
  const applyToolPatch = useCallback((op: ProfilePatchOp) => {
    console.log("[ProfileContext] applyToolPatch", { op: op.op });
    setProfileState((prev) => {
      switch (op.op) {
        case "update_profile":
          return { ...prev, ...op.patch };
        case "add_experience":
          return {
            ...prev,
            experiences: [op.experience, ...prev.experiences],
          };
        case "update_experience":
          return {
            ...prev,
            experiences: prev.experiences.map((e) =>
              e.id === op.id ? { ...e, ...op.patch } : e,
            ),
          };
        case "remove_experience":
          return {
            ...prev,
            experiences: prev.experiences.filter((e) => e.id !== op.id),
          };
        case "add_education":
          return {
            ...prev,
            education: [op.education, ...prev.education],
          };
        case "update_education":
          return {
            ...prev,
            education: prev.education.map((e) =>
              e.id === op.id ? { ...e, ...op.patch } : e,
            ),
          };
        case "remove_education":
          return {
            ...prev,
            education: prev.education.filter((e) => e.id !== op.id),
          };
        case "add_skill":
          return { ...prev, skills: [...prev.skills, op.skill] };
        case "update_skill":
          return {
            ...prev,
            skills: prev.skills.map((s) =>
              s.id === op.id ? { ...s, ...op.patch } : s,
            ),
          };
        case "remove_skill":
          return {
            ...prev,
            skills: prev.skills.filter((s) => s.id !== op.id),
          };
      }
    });
  }, []);

  const markOnboarded = useCallback(() => {
    console.log("[ProfileContext] markOnboarded");
    setOnboarded(true);
    localStorage.setItem(ONBOARDED_KEY, "true");
  }, []);

  const resetToFake = useCallback(() => {
    console.log("[ProfileContext] resetToFake");
    setProfileState(FAKE_PROFILE);
    setOnboarded(false);
    localStorage.removeItem(ONBOARDED_KEY);
  }, []);

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      onboarded,
      hydrated,
      setProfile,
      updateProfile,
      updateExperience,
      addExperience,
      removeExperience,
      updateEducation,
      addEducation,
      removeEducation,
      updateSkill,
      addSkill,
      removeSkill,
      applyToolPatch,
      markOnboarded,
      resetToFake,
    }),
    [
      profile,
      onboarded,
      hydrated,
      setProfile,
      updateProfile,
      updateExperience,
      addExperience,
      removeExperience,
      updateEducation,
      addEducation,
      removeEducation,
      updateSkill,
      addSkill,
      removeSkill,
      applyToolPatch,
      markOnboarded,
      resetToFake,
    ],
  );

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}
