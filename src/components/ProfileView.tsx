"use client";

import { useState } from "react";
import { useProfile } from "@/lib/profile-context";
import { EditableText } from "./EditableText";

function formatRange(start?: string, end?: string, current?: boolean) {
  if (!start && !end && !current) return "";
  const fmt = (d?: string) => {
    if (!d) return "";
    if (/^\d{4}-\d{2}/.test(d)) {
      const [y, m] = d.split("-");
      const date = new Date(Number(y), Number(m) - 1);
      return date.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      });
    }
    return d;
  };
  return `${fmt(start)} – ${current ? "Present" : fmt(end)}`;
}

export function ProfileView() {
  const {
    profile,
    updateProfile,
    updateExperience,
    addExperience,
    removeExperience,
    updateEducation,
    addEducation,
    removeEducation,
    addSkill,
    removeSkill,
  } = useProfile();
  const [newSkill, setNewSkill] = useState("");

  return (
    <div className="bg-[#f4f2ee] min-h-full pb-12">
      <div className="max-w-4xl mx-auto px-4 pt-6 space-y-3">
        {/* Top card */}
        <section className="bg-white rounded-lg border border-zinc-200 overflow-hidden">
          <div className="h-32 sm:h-48 bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500" />
          <div className="px-6 pb-6 -mt-12 sm:-mt-16">
            <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-white p-1 ring-1 ring-zinc-200">
              <div className="w-full h-full rounded-full bg-gradient-to-br from-zinc-200 to-zinc-300 flex items-center justify-center text-3xl sm:text-4xl font-semibold text-zinc-600">
                {profile.fullName
                  .split(" ")
                  .map((n) => n[0])
                  .filter(Boolean)
                  .slice(0, 2)
                  .join("")}
              </div>
            </div>
            <div className="mt-4 space-y-1">
              <EditableText
                value={profile.fullName}
                onChange={(v) => updateProfile({ fullName: v })}
                className="text-2xl sm:text-3xl font-semibold text-zinc-900"
                ariaLabel="Edit name"
              />
              <EditableText
                value={profile.headline}
                onChange={(v) => updateProfile({ headline: v })}
                multiline
                className="text-zinc-700"
                ariaLabel="Edit headline"
              />
              <div className="flex flex-wrap items-center gap-x-2 text-sm text-zinc-500 pt-1">
                <EditableText
                  value={profile.location}
                  onChange={(v) => updateProfile({ location: v })}
                  className="inline-block"
                  ariaLabel="Edit location"
                />
                <span>·</span>
                <a
                  href={profile.linkedinUrl ?? "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#0a66c2] hover:underline"
                >
                  Contact info
                </a>
              </div>
              <p className="text-sm text-[#0a66c2] font-medium pt-1">
                {profile.connections?.toLocaleString() ?? 0}+ connections
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="px-4 py-1.5 rounded-full bg-[#0a66c2] hover:bg-[#004182] text-white font-semibold text-sm">
                Open to
              </button>
              <button className="px-4 py-1.5 rounded-full border border-[#0a66c2] text-[#0a66c2] hover:bg-sky-50 font-semibold text-sm">
                Add profile section
              </button>
              <button className="px-4 py-1.5 rounded-full border border-zinc-400 text-zinc-700 hover:bg-zinc-50 font-semibold text-sm">
                More
              </button>
            </div>
          </div>
        </section>

        {/* About */}
        <section className="bg-white rounded-lg border border-zinc-200 p-6">
          <h2 className="text-xl font-semibold text-zinc-900 mb-3">About</h2>
          <EditableText
            value={profile.about}
            onChange={(v) => updateProfile({ about: v })}
            multiline
            placeholder="Tell your professional story…"
            className="text-zinc-800 leading-relaxed whitespace-pre-wrap"
            ariaLabel="Edit about"
          />
        </section>

        {/* Experience */}
        <section className="bg-white rounded-lg border border-zinc-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-zinc-900">Experience</h2>
            <button
              onClick={addExperience}
              className="text-sm font-semibold text-[#0a66c2] hover:bg-sky-50 rounded-full px-3 py-1"
            >
              + Add
            </button>
          </div>
          <ul className="divide-y divide-zinc-200">
            {profile.experiences.map((exp) => (
              <li key={exp.id} className="py-4 first:pt-0 last:pb-0 group">
                <div className="flex gap-4">
                  <div className="w-12 h-12 shrink-0 rounded bg-zinc-100 flex items-center justify-center text-zinc-500 font-bold">
                    {exp.company.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="flex-1 space-y-1">
                    <EditableText
                      value={exp.title}
                      onChange={(v) =>
                        updateExperience(exp.id, { title: v })
                      }
                      className="font-semibold text-zinc-900"
                      ariaLabel="Edit job title"
                    />
                    <div className="text-sm text-zinc-700 flex flex-wrap gap-x-2">
                      <EditableText
                        value={exp.company}
                        onChange={(v) =>
                          updateExperience(exp.id, { company: v })
                        }
                        className="inline-block"
                        ariaLabel="Edit company"
                      />
                      {exp.employmentType && (
                        <>
                          <span>·</span>
                          <EditableText
                            value={exp.employmentType}
                            onChange={(v) =>
                              updateExperience(exp.id, { employmentType: v })
                            }
                            className="inline-block"
                            ariaLabel="Edit employment type"
                          />
                        </>
                      )}
                    </div>
                    <div className="text-sm text-zinc-500 flex flex-wrap gap-x-2">
                      <span>
                        {formatRange(exp.startDate, exp.endDate, exp.current)}
                      </span>
                      {exp.location && (
                        <>
                          <span>·</span>
                          <EditableText
                            value={exp.location}
                            onChange={(v) =>
                              updateExperience(exp.id, { location: v })
                            }
                            className="inline-block"
                            ariaLabel="Edit location"
                          />
                        </>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-zinc-500 pt-1">
                      <EditableText
                        value={exp.startDate}
                        onChange={(v) =>
                          updateExperience(exp.id, { startDate: v })
                        }
                        placeholder="Start (YYYY-MM)"
                        ariaLabel="Edit start date"
                      />
                      <EditableText
                        value={exp.current ? "Present" : exp.endDate ?? ""}
                        onChange={(v) => {
                          if (v.toLowerCase() === "present") {
                            updateExperience(exp.id, {
                              current: true,
                              endDate: undefined,
                            });
                          } else {
                            updateExperience(exp.id, {
                              current: false,
                              endDate: v,
                            });
                          }
                        }}
                        placeholder="End (YYYY-MM or Present)"
                        ariaLabel="Edit end date"
                      />
                    </div>
                    <EditableText
                      value={exp.description ?? ""}
                      onChange={(v) =>
                        updateExperience(exp.id, { description: v })
                      }
                      multiline
                      placeholder="Describe your impact…"
                      className="text-sm text-zinc-800 pt-2 whitespace-pre-wrap"
                      ariaLabel="Edit description"
                    />
                  </div>
                  <button
                    onClick={() => removeExperience(exp.id)}
                    className="opacity-0 group-hover:opacity-100 text-xs text-zinc-500 hover:text-red-600 self-start"
                    aria-label="Remove experience"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Education */}
        <section className="bg-white rounded-lg border border-zinc-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-zinc-900">Education</h2>
            <button
              onClick={addEducation}
              className="text-sm font-semibold text-[#0a66c2] hover:bg-sky-50 rounded-full px-3 py-1"
            >
              + Add
            </button>
          </div>
          <ul className="divide-y divide-zinc-200">
            {profile.education.map((edu) => (
              <li key={edu.id} className="py-4 first:pt-0 last:pb-0 group">
                <div className="flex gap-4">
                  <div className="w-12 h-12 shrink-0 rounded bg-zinc-100 flex items-center justify-center text-zinc-500 font-bold">
                    {edu.school.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="flex-1 space-y-1">
                    <EditableText
                      value={edu.school}
                      onChange={(v) => updateEducation(edu.id, { school: v })}
                      className="font-semibold text-zinc-900"
                      ariaLabel="Edit school"
                    />
                    <div className="text-sm text-zinc-700 flex flex-wrap gap-x-2">
                      <EditableText
                        value={edu.degree ?? ""}
                        onChange={(v) =>
                          updateEducation(edu.id, { degree: v })
                        }
                        placeholder="Degree"
                        className="inline-block"
                        ariaLabel="Edit degree"
                      />
                      {edu.fieldOfStudy && <span>·</span>}
                      <EditableText
                        value={edu.fieldOfStudy ?? ""}
                        onChange={(v) =>
                          updateEducation(edu.id, { fieldOfStudy: v })
                        }
                        placeholder="Field of study"
                        className="inline-block"
                        ariaLabel="Edit field of study"
                      />
                    </div>
                    <div className="text-sm text-zinc-500">
                      {edu.startDate} – {edu.endDate}
                    </div>
                    {edu.description !== undefined && (
                      <EditableText
                        value={edu.description ?? ""}
                        onChange={(v) =>
                          updateEducation(edu.id, { description: v })
                        }
                        multiline
                        placeholder="Activities, honors…"
                        className="text-sm text-zinc-800 pt-2"
                        ariaLabel="Edit education description"
                      />
                    )}
                  </div>
                  <button
                    onClick={() => removeEducation(edu.id)}
                    className="opacity-0 group-hover:opacity-100 text-xs text-zinc-500 hover:text-red-600 self-start"
                    aria-label="Remove education"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Skills */}
        <section className="bg-white rounded-lg border border-zinc-200 p-6">
          <h2 className="text-xl font-semibold text-zinc-900 mb-4">Skills</h2>
          <ul className="flex flex-wrap gap-2">
            {profile.skills.map((s) => (
              <li
                key={s.id}
                className="group inline-flex items-center gap-2 rounded-full bg-zinc-100 hover:bg-zinc-200 px-3 py-1.5 text-sm text-zinc-800"
              >
                <span>{s.name}</span>
                {typeof s.endorsements === "number" && (
                  <span className="text-xs text-zinc-500">
                    · {s.endorsements}
                  </span>
                )}
                <button
                  onClick={() => removeSkill(s.id)}
                  className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-red-600"
                  aria-label={`Remove ${s.name}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addSkill(newSkill);
              setNewSkill("");
            }}
            className="mt-4 flex gap-2"
          >
            <input
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              placeholder="Add a skill…"
              className="flex-1 rounded-full border border-zinc-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0a66c2] focus:border-[#0a66c2]"
            />
            <button
              type="submit"
              className="rounded-full bg-[#0a66c2] hover:bg-[#004182] text-white font-semibold px-4 py-2 text-sm"
            >
              Add
            </button>
          </form>
        </section>

        <p className="text-center text-xs text-zinc-500 pt-2">
          Hover any field and click to edit. Press Esc to cancel,{" "}
          <kbd className="px-1 py-0.5 bg-zinc-200 rounded">⌘/Ctrl + Enter</kbd>{" "}
          to save multiline text.
        </p>
      </div>
    </div>
  );
}
