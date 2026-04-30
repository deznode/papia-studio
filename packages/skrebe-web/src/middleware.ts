import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { isLocalMode } from "@/lib/local-mode";

const REDIRECT_DOMAINS = new Set(["skrebe.app", "www.skrebe.app"]);
const PRIMARY_DOMAIN = "papia.studio";

const clerk = clerkMiddleware();

export default function middleware(
  request: NextRequest,
  event: NextFetchEvent
) {
  // Use Host header — nextUrl.hostname is always "localhost" on self-hosted (Fly.io)
  const hostname = (request.headers.get("host") || "").replace(/:\d+$/, "");

  // Redirect skrebe.app → papia.studio (path-preserving 301)
  if (REDIRECT_DOMAINS.has(hostname)) {
    const url = request.nextUrl.clone();
    url.hostname = PRIMARY_DOMAIN;
    url.port = "";
    url.protocol = "https:";
    return NextResponse.redirect(url, 301);
  }

  // ADR-0012 Principle 2: skip auth on a developer's machine
  if (isLocalMode()) {
    return NextResponse.next();
  }

  // All other requests go through Clerk auth
  return clerk(request, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
