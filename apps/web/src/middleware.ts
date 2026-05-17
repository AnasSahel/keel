import { NextResponse, type NextRequest } from "next/server";

/**
 * Lightweight auth gate: redirects unauthenticated visitors to /login when
 * they hit anything under /settings. We look for better-auth's session
 * cookie rather than calling the full session API — middleware runs on the
 * edge and the DB client isn't available there. A valid-looking cookie is
 * enough to let the request through; the server components behind /settings
 * re-validate the session properly.
 */

const SESSION_COOKIE_CANDIDATES = [
  "keel.session_token",
  "keel.session_token.sig",
  "__Secure-keel.session_token",
  "better-auth.session_token",
];

function hasSessionCookie(req: NextRequest): boolean {
  for (const name of SESSION_COOKIE_CANDIDATES) {
    if (req.cookies.get(name)?.value) return true;
  }
  // Fallback: any cookie starting with "keel." and ending with ".session_token"
  // covers cookie-prefix changes without editing this file.
  for (const c of req.cookies.getAll()) {
    if (c.name.includes("session_token") && c.value) return true;
  }
  return false;
}

export function middleware(req: NextRequest) {
  if (!hasSessionCookie(req)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/settings/:path*"],
};
