/**
 * Spec 070 T-19 — no navigation that drops the `/kea` prefix.
 *
 * `next/navigation`'s `useRouter` and `redirect` take a path verbatim, so
 * `router.push("/editor/…")` from a `/kea` page lands on the unprefixed URL.
 * Measured in a browser before this guard existed: the RSC fetch failed, the
 * router fell back to a full page load, and the proxy 307'd back to `/kea` —
 * but only because the `NEXT_LOCALE` cookie happened to be set. Without the
 * cookie, opening a document switched the reader to English.
 *
 * `@/i18n/navigation` re-exports next-intl's locale-aware `useRouter` and
 * `redirect`; everything outside tests must use those.
 */
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/**
 * Files allowed to keep `next/navigation`'s router, each with the reason.
 * An entry is only safe when the file pairs that router with
 * `next/navigation`'s *prefixed* `usePathname`, so the prefix travels with the
 * path it pushes.
 */
const ALLOWED: Record<string, string> = {
  "src/hooks/useDictionaryEntries.ts":
    "replaces with `${pathname}?${qs}` from next/navigation's prefixed usePathname",
};

const IMPORT_FROM_NEXT_NAVIGATION =
  /import\s*\{([^}]*)\}\s*from\s*["']next\/navigation["']/g;

function offenders(): string[] {
  const files = execFileSync(
    "git",
    ["ls-files", "src/**/*.ts", "src/**/*.tsx", "src/*.ts", "src/*.tsx"],
    { encoding: "utf8" }
  )
    .split("\n")
    .filter((f) => f && !/(\.test\.|__tests__|\/test\/)/.test(f));

  const bad: string[] = [];
  for (const file of files) {
    if (file in ALLOWED) continue;
    for (const m of readFileSync(file, "utf8").matchAll(
      IMPORT_FROM_NEXT_NAVIGATION
    )) {
      const names = (m[1] ?? "")
        .split(",")
        .map((n) => n.trim().split(/\s+as\s+/)[0]);
      for (const name of ["useRouter", "redirect"]) {
        if (names.includes(name)) bad.push(`${file}: ${name}`);
      }
    }
  }
  return bad;
}

describe("locale-aware navigation (spec 070 T-19)", () => {
  it("takes useRouter and redirect from @/i18n/navigation, not next/navigation", () => {
    expect(offenders()).toEqual([]);
  });

  it("allow-list entries still exist and still import the router", () => {
    for (const file of Object.keys(ALLOWED)) {
      expect(readFileSync(file, "utf8")).toMatch(
        /import\s*\{[^}]*\buseRouter\b[^}]*\}\s*from\s*["']next\/navigation["']/
      );
    }
  });
});
