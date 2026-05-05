"use client";

import { useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { Onboarding } from "@/components/Onboarding";
import { ProfileProvider, useProfile } from "@/lib/profile-context";

function Gate() {
  const { onboarded, hydrated } = useProfile();
  useEffect(() => {
    console.log("[page] Gate render", { hydrated, onboarded });
  }, [hydrated, onboarded]);

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f2ee]">
        <div className="text-zinc-400 text-sm">Loading…</div>
      </div>
    );
  }
  return onboarded ? <AppShell /> : <Onboarding />;
}

export default function Home() {
  useEffect(() => {
    console.log("[page] Home mounted (page load)");
    return () => console.log("[page] Home unmounted");
  }, []);

  return (
    <ProfileProvider>
      <Gate />
    </ProfileProvider>
  );
}
