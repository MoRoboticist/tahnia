import { NextResponse, type NextRequest } from "next/server";
import { envValue } from "@/lib/env";
import { searchGifs } from "@/lib/gifs/giphy";

/** GIF search for the message composer. 404 when GIPHY isn't set up (the picker then hides itself). */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const locale = request.nextUrl.searchParams.get("locale") === "ar" ? "ar" : "en";
  try {
    const results = await searchGifs(envValue("GIPHY_API_KEY"), q, locale);
    if (results === null) return NextResponse.json({ error: "notConfigured" }, { status: 404 });
    return NextResponse.json({ results }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
