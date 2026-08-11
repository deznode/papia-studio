import { clerkMiddleware } from "@clerk/nextjs/server";
import createIntlMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { isLocalMode } from "@/lib/local-mode";
import { routing } from "@/i18n/routing";

const REDIRECT_DOMAINS = new Set(["skrebe.app", "www.skrebe.app"]);
const PRIMARY_DOMAIN = "papia.studio";

const handleI18n = createIntlMiddleware(routing);

/**
 * API routes must never pass through next-intl — a locale rewrite on
 * `/api/translate` would break the route. next-intl's own recommended matcher
 * excludes `api` for this reason, but ours cannot: Clerk needs the same matcher
 * to reach API routes for auth. So the exclusion lives here instead.
 */
function isApiPath(pathname: string): boolean {
  return pathname.startsWith("/api") || pathname.startsWith("/trpc");
}

/**
 * Locale negotiation, or nothing for API paths.
 *
 * One definition of "run i18n unless this is an API route", used by both the
 * local-mode branch and the Clerk handler. The two used to state the rule
 * separately, which is how a fifth stage would get it right in one branch and
 * wrong in the other. `undefined` is the shared "not my business" answer —
 * Clerk reads it as "proceed with your default", and the local-mode branch
 * turns it into `NextResponse.next()`.
 */
function handleLocale(request: NextRequest) {
  return isApiPath(request.nextUrl.pathname) ? undefined : handleI18n(request);
}

/**
 * Clerk owns the outgoing response, and returns next-intl's response from
 * inside its handler so the locale rewrite survives into it.
 */
const clerk = clerkMiddleware((_auth, request) => handleLocale(request));

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  // Use Host header — nextUrl.hostname is always "localhost" on self-hosted (Fly.io)
  const hostname = (request.headers.get("host") || "").replace(/:\d+$/, "");

  // Stage 1 — Redirect skrebe.app → papia.studio (path-preserving 301).
  // First, so a Kriolu link forwarded as `skrebe.app/kea/…` costs exactly one
  // hop and keeps its prefix, rather than redirecting twice or losing it.
  if (REDIRECT_DOMAINS.has(hostname)) {
    const url = request.nextUrl.clone();
    url.hostname = PRIMARY_DOMAIN;
    url.port = "";
    url.protocol = "https:";
    return NextResponse.redirect(url, 301);
  }

  // ADR-0012 Principle 2: skip auth on a developer's machine.
  // Stage 2 (locale) runs *before* this bypass — `isLocalMode()` returns early,
  // so negotiating locale afterwards would leave /kea dead in local dev and make
  // the whole feature impossible to test without deploying.
  if (isLocalMode()) {
    return handleLocale(request) ?? NextResponse.next();
  }

  // All other requests go through Clerk auth, which folds in locale routing.
  return clerk(request, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals, the extensionless metadata routes, and all static
    // files, unless found in search params.
    //
    // `opengraph-image`/`twitter-image` are the exception that has to be named:
    // every other metadata file lands on a path with an extension
    // (`/icon.svg`, `/apple-icon.png`, `/manifest.webmanifest`) and is caught
    // by the extension group below. These two do not, so before this exclusion
    // next-intl rewrote `/opengraph-image` to `/en/opengraph-image` — a path
    // with no route under `[locale]` — and the card image 404'd for every
    // shared link, which is the one asset a forwarded WhatsApp link renders.
    "/((?!_next|opengraph-image|twitter-image|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
