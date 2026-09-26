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
 * `@/i18n/navigation` re-exports next-intl's locale-aware `Link`, `redirect`,
 * `usePathname` and `useRouter`; everything outside tests must use those. The
 * same defect has other shapes, so this also flags:
 *
 * - `permanentRedirect`, which drops the prefix exactly like `redirect`;
 * - `next/navigation`'s `usePathname`, which returns the *prefixed* path, so
 *   comparing it to `"/dictionary/new"` never matches under `/kea` (Defect 2).
 *   Code that needs the real URL, e.g. for `history.replaceState`, reads
 *   `window.location`;
 * - `next/link` and bare `<a href="/…">`, which link to the unprefixed URL;
 * - namespace, re-export and dynamic imports of `next/navigation`, which a
 *   named-import check cannot see into.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";

/** `packages/skrebe-web`, resolved from this file, not the working directory. */
const PKG_ROOT = resolve(__dirname, "../..");

const FORBIDDEN_NAMES = [
  "useRouter",
  "redirect",
  "permanentRedirect",
  "usePathname",
];

const NEXT_NAVIGATION = String.raw`["']next/navigation(?:\.js)?["']`;

/** `import { … } from` / `export { … } from` next/navigation. */
const NAMED_FROM_NEXT_NAVIGATION = new RegExp(
  String.raw`(?:import|export)\s*\{([^}]*)\}\s*from\s*${NEXT_NAVIGATION}`,
  "g"
);

/** Shapes whose imported names a brace parse cannot see: flagged outright. */
const OPAQUE: ReadonlyArray<[RegExp, string]> = [
  [
    new RegExp(String.raw`import\s*\*\s*as\s+\w+\s*from\s*${NEXT_NAVIGATION}`),
    "namespace import of next/navigation",
  ],
  [
    new RegExp(String.raw`export\s*\*[^;]*?from\s*${NEXT_NAVIGATION}`),
    "re-export of next/navigation",
  ],
  [
    new RegExp(String.raw`import\s*\(\s*${NEXT_NAVIGATION}\s*\)`),
    "dynamic import of next/navigation",
  ],
  [/from\s*["']next\/link["']|import\s*\(\s*["']next\/link["']/, "next/link"],
  [/<a\s[^>]*?\bhref=\{?\s*["'`]\/(?!\/)/, 'bare <a href="/…">'],
];

/**
 * A `// why` or a `}` inside a comment must not hide a name, and a
 * commented-out import is not an import. Not string-aware, so it can only make
 * the scan miss, never raise a false alarm.
 */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/.*$/gm, "");
}

/** Every prefix-dropping shape in `source`, as a short description. */
function violations(source: string): string[] {
  const code = stripComments(source);
  const found: string[] = [];
  for (const m of code.matchAll(NAMED_FROM_NEXT_NAVIGATION)) {
    for (const part of (m[1] ?? "").split(",")) {
      const spec = part.trim();
      if (/^type\s/.test(spec)) continue; // type-only: cannot navigate
      const name = spec.split(/\s+as\s+/)[0] ?? "";
      if (FORBIDDEN_NAMES.includes(name))
        found.push(`${name} from next/navigation`);
    }
  }
  for (const [pattern, label] of OPAQUE) {
    if (pattern.test(code)) found.push(label);
  }
  return found;
}

/** Non-test `.ts`/`.tsx` under `src`, walked on disk, not from the git index. */
function sourceFiles(): string[] {
  return readdirSync(join(PKG_ROOT, "src"), {
    recursive: true,
    encoding: "utf8",
  })
    .map((f) => `src/${f.split(sep).join("/")}`)
    .filter(
      (f) => /\.tsx?$/.test(f) && !/(\.test\.|__tests__|\/test\/)/.test(f)
    );
}

describe("locale-aware navigation (spec 070 T-19)", () => {
  it("scans the app source", () => {
    // An empty scan would pass the offender check below vacuously.
    expect(sourceFiles().length).toBeGreaterThan(100);
  });

  it("takes navigation from @/i18n/navigation, not next/navigation or next/link", () => {
    const offenders = sourceFiles().flatMap((file) =>
      violations(readFileSync(join(PKG_ROOT, file), "utf8")).map(
        (v) => `${file}: ${v}`
      )
    );
    expect(offenders).toEqual([]);
  });

  // The scanner itself, so a regex change cannot quietly blind the guard.
  describe("scanner", () => {
    it.each([
      `import { useRouter } from "next/navigation";`,
      `import { usePathname as useNextPathname } from "next/navigation";`,
      `import {\n  // why\n  useRouter,\n} from "next/navigation";`,
      `import { notFound /* } */, permanentRedirect } from 'next/navigation';`,
      `export { redirect } from "next/navigation";`,
      `import * as nav from "next/navigation";`,
      `const nav = await import("next/navigation");`,
      `import Link from "next/link";`,
      "<a href={`/glossary?selectedId=${id}`}>",
      `<a className="x" href="/settings">`,
    ])("flags %j", (source) => {
      expect(violations(source)).not.toEqual([]);
    });

    it.each([
      `import { notFound, useParams, useSearchParams } from "next/navigation";`,
      `import type { ReadonlyURLSearchParams } from "next/navigation";`,
      `import { Link, useRouter } from "@/i18n/navigation";`,
      `// import { useRouter } from "next/navigation";`,
      `<a href="https://github.com/deznode/papia-presets">`,
      `<a href="#main">`,
      `<a href={href}>`,
    ])("allows %j", (source) => {
      expect(violations(source)).toEqual([]);
    });
  });
});
