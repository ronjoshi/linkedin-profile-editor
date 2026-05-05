import { NextResponse } from "next/server";
import { exaSearch, ExaSearchInputSchema } from "@/lib/exa";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ExaSearchInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const result = await exaSearch(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Exa request failed";
    const status = /EXA_API_KEY/.test(message) ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
