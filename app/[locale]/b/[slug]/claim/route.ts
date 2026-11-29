import { NextResponse, type NextRequest } from "next/server";
import { setAuthorKey } from "@/lib/posts/author-key";

/**
 * The "edit your message" link from the confirmation email: puts the author key
 * on this device, then opens the composer for that post.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const key = request.nextUrl.searchParams.get("k") ?? "";
  const post = request.nextUrl.searchParams.get("post") ?? "";
  const target = new URL(`/${locale}/b/${slug}`, request.url);
  if (/^[0-9A-Za-z]{20,64}$/.test(key) && /^[0-9a-f-]{36}$/i.test(post)) {
    await setAuthorKey(key);
    target.pathname = `/${locale}/b/${slug}/post`;
    target.searchParams.set("edit", post);
  }
  return NextResponse.redirect(target);
}
