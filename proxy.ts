import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/proxy";
import { TEST_AUTH_COOKIE, testAuthEnabled } from "@/lib/auth/test-auth";

const intlProxy = createMiddleware(routing);

/** Pages under /{locale}/app need an account. Pages also check on the server. */
const PROTECTED = /^\/(en|ar)\/app(\/|$)/;

export default async function proxy(request: NextRequest) {
  const intlResponse = intlProxy(request);
  const { response, signedIn } = await updateSession(request, intlResponse);

  const { pathname, search } = request.nextUrl;
  const match = pathname.match(PROTECTED);
  const testSignedIn = testAuthEnabled() && Boolean(request.cookies.get(TEST_AUTH_COOKIE)?.value);
  if (match && !signedIn && !testSignedIn) {
    const url = new URL(`/${match[1]}/signin`, request.url);
    url.searchParams.set("next", pathname + search);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  return response;
}

export const config = {
  // Skip API routes, the auth callback, dev tools, Next internals and files.
  matcher: ["/((?!api|auth|dev|_next|_vercel|.*\\..*).*)"],
};
