"use client";

import { useEffect, useState } from "react";
import { useProfile } from "@/lib/profile-context";

export function Onboarding() {
  const { setProfile, markOnboarded } = useProfile();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    source: "exa" | "fallback";
    warning?: string;
  } | null>(null);

  useEffect(() => {
    console.log("[Onboarding] mounted");
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    console.log("[Onboarding] submit", { url });
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      console.log("[Onboarding] POST /api/scrape", { url });
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      console.log("[Onboarding] /api/scrape response", { status: res.status, ok: res.ok });
      const data = await res.json();
      if (!res.ok) {
        console.warn("[Onboarding] scrape failed", data);
        setError(data?.error ?? "Something went wrong.");
        return;
      }
      console.log("[Onboarding] scrape ok", {
        source: data.source,
        warning: data.warning,
        fullName: data.profile?.fullName,
      });
      setProfile(data.profile);
      // If we got back a fallback (no Exa key, or extraction failed), show
      // the warning briefly before continuing into the app so the user
      // understands why their profile looks generic.
      if (data.source === "fallback") {
        setNotice({ source: "fallback", warning: data.warning });
        setTimeout(() => {
          console.log("[Onboarding] fallback delay elapsed, marking onboarded");
          markOnboarded();
        }, 1500);
      } else {
        markOnboarded();
      }
    } catch (err) {
      console.error("[Onboarding] network error", err);
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-50 via-white to-blue-50 px-4">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-zinc-200 p-8 sm:p-10">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-8 h-8 rounded bg-[#0a66c2] text-white flex items-center justify-center font-bold text-sm">
            in
          </div>
          <span className="text-zinc-500 text-sm">Profile Strengthener</span>
        </div>
        <h1 className="text-3xl font-semibold text-zinc-900 tracking-tight">
          Strengthen your LinkedIn profile.
        </h1>
        <p className="mt-3 text-zinc-600 leading-relaxed">
          Paste your LinkedIn profile URL. We&apos;ll pull your current profile
          and an AI assistant will help you sharpen your headline, About,
          experience bullets, and skills.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-3">
          <label
            htmlFor="linkedin-url"
            className="block text-sm font-medium text-zinc-700"
          >
            LinkedIn profile URL
          </label>
          <input
            id="linkedin-url"
            type="url"
            required
            placeholder="https://www.linkedin.com/in/your-handle"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-4 py-3 text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#0a66c2] focus:border-[#0a66c2]"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          {notice?.source === "fallback" && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">Showing a sample profile.</p>
              {notice.warning && (
                <p className="mt-1 text-xs text-amber-800">{notice.warning}</p>
              )}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#0a66c2] hover:bg-[#004182] disabled:opacity-60 text-white font-semibold py-3 transition-colors"
          >
            {loading ? "Importing your profile…" : "Import my profile"}
          </button>
        </form>

        <div className="mt-6 flex items-center gap-3 text-xs text-zinc-500">
          <div className="flex-1 h-px bg-zinc-200" />
          <span>or</span>
          <div className="flex-1 h-px bg-zinc-200" />
        </div>

        <button
          type="button"
          onClick={() => {
            console.log("[Onboarding] skip — using sample profile");
            markOnboarded();
          }}
          className="mt-6 w-full rounded-full border border-zinc-300 text-zinc-700 hover:bg-zinc-50 font-medium py-3 transition-colors"
        >
          Skip — explore with sample profile
        </button>
        <p className="mt-3 text-xs text-zinc-500 text-center">
          Sample profile is for testing only.
        </p>
      </div>
    </div>
  );
}
