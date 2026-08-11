import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";
import { NextRequest } from "next/server";

/**
 * The proxy chain is the riskiest file in spec 068: it carries the ADR-0010
 * domain redirect, the ADR-0012 local-mode auth bypass, Clerk, and now locale
 * negotiation. Each test below pins one ordering property — a rearrangement
 * that still "works" for the happy path breaks exactly one of these.
 */

const i18nHandler = vi.fn(() =>
  NextResponse.next({ headers: { "x-i18n-ran": "1" } })
);
/** Whatever Clerk's factory was handed, so we can drive it directly. */
let clerkHandler: ((auth: unknown, req: NextRequest) => unknown) | undefined;
const clerkRunner = vi.fn(() =>
  NextResponse.next({ headers: { "x-clerk-ran": "1" } })
);
let localMode = false;

vi.mock("@clerk/nextjs/server", () => ({
  clerkMiddleware: (handler?: (auth: unknown, req: NextRequest) => unknown) => {
    clerkHandler = handler;
    return clerkRunner;
  },
}));

vi.mock("next-intl/middleware", () => ({
  default: () => i18nHandler,
}));

vi.mock("@/lib/local-mode", () => ({
  isLocalMode: () => localMode,
}));

const { default: proxy, config } = await import("@/proxy");

function req(url: string, host: string) {
  return new NextRequest(new URL(url), {
    headers: { host },
  });
}

const event = {} as never;

beforeEach(() => {
  localMode = false;
  i18nHandler.mockClear();
  clerkRunner.mockClear();
});

describe("proxy — stage 1: domain redirect (ADR-0010)", () => {
  it("301s skrebe.app to papia.studio preserving the /kea prefix, exactly once", () => {
    const res = proxy(
      req("https://skrebe.app/kea/skrebe", "skrebe.app"),
      event
    ) as NextResponse;

    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://papia.studio/kea/skrebe");
  });

  it("redirects before locale negotiation runs, so there is only one hop", () => {
    proxy(req("https://skrebe.app/kea/skrebe", "skrebe.app"), event);
    expect(i18nHandler).not.toHaveBeenCalled();
    expect(clerkRunner).not.toHaveBeenCalled();
  });

  it("also covers the www host", () => {
    const res = proxy(
      req("https://www.skrebe.app/dictionary", "www.skrebe.app"),
      event
    ) as NextResponse;
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("https://papia.studio/dictionary");
  });
});

describe("proxy — stage 2: API short-circuit", () => {
  it("never runs locale negotiation on /api, even though the matcher includes it", () => {
    proxy(req("https://papia.studio/api/translate", "papia.studio"), event);
    expect(i18nHandler).not.toHaveBeenCalled();
  });

  it("still sends /api through Clerk", () => {
    proxy(req("https://papia.studio/api/translate", "papia.studio"), event);
    expect(clerkRunner).toHaveBeenCalledOnce();
  });

  it("leaves /api alone in local mode too", () => {
    localMode = true;
    proxy(req("https://papia.studio/api/translate", "papia.studio"), event);
    expect(i18nHandler).not.toHaveBeenCalled();
  });
});

describe("proxy — stage 3 before stage 4: locale resolves in local mode", () => {
  it("negotiates locale for /kea when auth is bypassed", () => {
    localMode = true;
    const res = proxy(
      req("https://localhost:3001/kea/skrebe", "localhost:3001"),
      event
    ) as NextResponse;

    // If locale were placed after the isLocalMode() early return, /kea would
    // be dead on a developer machine and the whole feature untestable locally.
    expect(i18nHandler).toHaveBeenCalledOnce();
    expect(res.headers.get("x-i18n-ran")).toBe("1");
  });

  it("does not invoke Clerk in local mode", () => {
    localMode = true;
    proxy(req("https://localhost:3001/kea/skrebe", "localhost:3001"), event);
    expect(clerkRunner).not.toHaveBeenCalled();
  });
});

describe("proxy — stage 5: Clerk owns the response, i18n rides inside it", () => {
  it("routes normal page requests through Clerk", () => {
    proxy(req("https://papia.studio/skrebe", "papia.studio"), event);
    expect(clerkRunner).toHaveBeenCalledOnce();
  });

  it("hands Clerk a handler that returns the i18n response for page routes", () => {
    proxy(req("https://papia.studio/kea/skrebe", "papia.studio"), event);
    expect(clerkHandler).toBeTypeOf("function");

    const request = req("https://papia.studio/kea/skrebe", "papia.studio");
    const inner = clerkHandler!({}, request) as NextResponse;

    // The rewrite next-intl produces must survive into Clerk's response —
    // otherwise /kea renders but never resolves its locale segment.
    expect(i18nHandler).toHaveBeenCalled();
    expect(inner?.headers.get("x-i18n-ran")).toBe("1");
  });

  it("hands Clerk a handler that declines to touch API routes", () => {
    proxy(req("https://papia.studio/api/translate", "papia.studio"), event);
    const request = req("https://papia.studio/api/translate", "papia.studio");
    i18nHandler.mockClear();

    expect(clerkHandler!({}, request)).toBeUndefined();
    expect(i18nHandler).not.toHaveBeenCalled();
  });
});

describe("proxy — matcher", () => {
  it("still excludes _next and static assets, and still includes api", () => {
    expect(config.matcher).toHaveLength(2);
    expect(config.matcher[0]).toContain("_next");
    expect(config.matcher[0]).toContain("woff2?");
    expect(config.matcher[1]).toBe("/(api|trpc)(.*)");
  });
});
