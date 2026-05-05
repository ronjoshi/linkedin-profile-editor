import { NextResponse } from "next/server";
import { isLinkedInUrl, scrapeLinkedIn } from "@/lib/scrape";

export const runtime = "nodejs";

export async function POST(req: Request) {
  console.log("[api/scrape] POST received");
  let url = "";
  try {
    const body = await req.json();
    url = typeof body?.url === "string" ? body.url : "";
  } catch {
    console.warn("[api/scrape] invalid JSON body");
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  console.log("[api/scrape] url", { url });
  if (!isLinkedInUrl(url)) {
    console.warn("[api/scrape] rejected non-LinkedIn url");
    return NextResponse.json(
      { error: "Please provide a valid LinkedIn profile URL." },
      { status: 400 },
    );
  }

  try {
    console.log("[api/scrape] calling scrapeLinkedIn");
    const result = await scrapeLinkedIn(url);
    console.log("[api/scrape] scrape complete", {
      source: result.source,
      warning: result.warning,
      fullName: result.profile.fullName,
    });
    return NextResponse.json({
      profile: result.profile,
      source: result.source,
      warning: result.warning,
    });
  } catch (err) {
    console.error("[api/scrape] error", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Scrape failed" },
      { status: 502 },
    );
  }
}
