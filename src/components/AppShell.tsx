"use client";

import { useEffect, useState } from "react";
import { useProfile } from "@/lib/profile-context";
import { Chat } from "./Chat";
import { ProfileView } from "./ProfileView";

type Tab = "chat" | "profile";

export function AppShell() {
  const { profile, resetToFake } = useProfile();
  const [tab, setTab] = useState<Tab>("profile");

  useEffect(() => {
    console.log("[AppShell] mounted", { initialTab: "profile" });
  }, []);

  function switchTab(next: Tab) {
    console.log("[AppShell] tab switch", { from: tab, to: next });
    setTab(next);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f2ee]">
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-[#0a66c2] text-white flex items-center justify-center font-bold text-sm">
              in
            </div>
            <span className="font-semibold text-zinc-900 hidden sm:inline">
              Profile Strengthener
            </span>
          </div>

          <nav className="flex bg-zinc-100 rounded-full p-1">
            <TabButton
              active={tab === "chat"}
              onClick={() => switchTab("chat")}
              label="Chat"
            />
            <TabButton
              active={tab === "profile"}
              onClick={() => switchTab("profile")}
              label="View profile"
            />
          </nav>

          <div className="flex items-center gap-3">
            <span className="text-sm text-zinc-600 hidden sm:inline">
              {profile.fullName}
            </span>
            <button
              onClick={() => {
                console.log("[AppShell] reset button clicked");
                if (confirm("Reset to sample profile and re-onboard?")) {
                  console.log("[AppShell] reset confirmed");
                  resetToFake();
                } else {
                  console.log("[AppShell] reset cancelled");
                }
              }}
              className="text-xs text-zinc-500 hover:text-zinc-900"
            >
              Reset
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col min-h-0">
        {tab === "chat" ? <Chat /> : <ProfileView />}
      </main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
        active
          ? "bg-white text-[#0a66c2] shadow-sm"
          : "text-zinc-600 hover:text-zinc-900"
      }`}
    >
      {label}
    </button>
  );
}
