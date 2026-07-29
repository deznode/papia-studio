# Wave A: Skrebe Deep-Link Helper + Contract Doc — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship `buildSkrebeEditorUrl()` and `parseSkrebeEditorUrl()` as a new `deep-link` module in `@papia/text-core`, migrate `packages/skrebe-web`'s `?file=` reader to consume the parser, and publish the canonical contract doc at `docs/skrebe/20-architecture/deep-link-contract.md`. No runtime behavior change in Skrebe — pure refactor on the read side, additive exports for downstream consumers.

**Architecture:** Two pure functions in a new `deep-link/` module within `packages/text-core`. No IO, no React, no DOM. Build rejects absolute paths and `..` segments at construction time, matching the invariants `fs-adapter.ts:splitRelativePath` enforces. Parse handles either a full URL or just the search portion. The skrebe-web `active-file.ts` reader becomes a thin wrapper around `parseSkrebeEditorUrl`. The doc page captures shape, derivation rules, and FS-mode bootstrap requirement so future consumers don't reverse-engineer.

**Tech Stack:** TypeScript (strict mode, ES2022 target), Vitest for testing, tsc for build. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-05-11-skrebe-deep-link-contract-design.md` Wave A

---

## File Structure

| File                                                      | Action | Responsibility                                              |
| --------------------------------------------------------- | ------ | ----------------------------------------------------------- |
| `packages/text-core/src/deep-link/build.ts`               | Create | `buildSkrebeEditorUrl()` pure function                      |
| `packages/text-core/src/deep-link/parse.ts`               | Create | `parseSkrebeEditorUrl()` pure function                      |
| `packages/text-core/src/deep-link/types.ts`               | Create | `BuildSkrebeUrlInput`, `ParsedSkrebeUrl` types              |
| `packages/text-core/src/deep-link/build.test.ts`          | Create | Build tests (host, encoding, rejection)                     |
| `packages/text-core/src/deep-link/parse.test.ts`          | Create | Parse tests (full URL, search-only, missing params)         |
| `packages/text-core/src/deep-link/roundtrip.test.ts`      | Create | Round-trip equivalence under build/parse                    |
| `packages/text-core/src/deep-link/index.ts`               | Create | Barrel export                                               |
| `packages/text-core/src/index.ts`                         | Modify | Add `deep-link` re-exports                                  |
| `packages/skrebe-web/src/lib/project/active-file.ts`      | Modify | Use `parseSkrebeEditorUrl` for the `?file=` read path       |
| `packages/skrebe-web/src/lib/project/active-file.test.ts` | Modify | Update assertions if any encoded-edge-case behavior changes |
| `docs/skrebe/20-architecture/deep-link-contract.md`       | Create | Canonical contract reference                                |

---

### Task 1: Write failing tests for `buildSkrebeEditorUrl`

**Files:**

- Create: `packages/text-core/src/deep-link/build.test.ts`

- [ ] **Step 1: Create the test file**

```typescript
import { describe, it, expect } from "vitest";
import { buildSkrebeEditorUrl } from "./build";

describe("buildSkrebeEditorUrl", () => {
  describe("happy path", () => {
    it("builds a URL with default host for a root-level file", () => {
      expect(buildSkrebeEditorUrl({ filePath: "cheatsheet.md" })).toBe(
        "http://localhost:3001/editor/cheatsheet?file=cheatsheet.md"
      );
    });

    it("builds a URL for a nested file", () => {
      expect(
        buildSkrebeEditorUrl({ filePath: "drafts/microlearn/index.md" })
      ).toBe(
        "http://localhost:3001/editor/index?file=drafts%2Fmicrolearn%2Findex.md"
      );
    });

    it("respects a custom host", () => {
      expect(
        buildSkrebeEditorUrl({
          host: "https://skrebe.example.com",
          filePath: "intro.md",
        })
      ).toBe("https://skrebe.example.com/editor/intro?file=intro.md");
    });

    it("strips a trailing slash from the host", () => {
      expect(
        buildSkrebeEditorUrl({
          host: "https://skrebe.example.com/",
          filePath: "intro.md",
        })
      ).toBe("https://skrebe.example.com/editor/intro?file=intro.md");
    });

    it("preserves .mdx extensions", () => {
      expect(buildSkrebeEditorUrl({ filePath: "lesson-01.mdx" })).toBe(
        "http://localhost:3001/editor/lesson-01?file=lesson-01.mdx"
      );
    });
  });

  describe("URL encoding", () => {
    it("encodes spaces in the basename and filePath", () => {
      expect(buildSkrebeEditorUrl({ filePath: "My File.md" })).toBe(
        "http://localhost:3001/editor/My%20File?file=My%20File.md"
      );
    });

    it("encodes Unicode in the basename and filePath", () => {
      expect(buildSkrebeEditorUrl({ filePath: "drafts/lição-01.md" })).toBe(
        "http://localhost:3001/editor/li%C3%A7%C3%A3o-01?file=drafts%2Fli%C3%A7%C3%A3o-01.md"
      );
    });

    it("encodes slashes in the file param as %2F", () => {
      const url = buildSkrebeEditorUrl({ filePath: "a/b/c.md" });
      expect(url).toContain("file=a%2Fb%2Fc.md");
    });
  });

  describe("rejection", () => {
    it("rejects absolute paths", () => {
      expect(() =>
        buildSkrebeEditorUrl({ filePath: "/etc/passwd.md" })
      ).toThrow(/relative/i);
    });

    it("rejects parent-traversal segments", () => {
      expect(() => buildSkrebeEditorUrl({ filePath: "../escape.md" })).toThrow(
        /parent|traversal|\.\./i
      );
    });

    it("rejects paths with embedded '..' segments", () => {
      expect(() =>
        buildSkrebeEditorUrl({ filePath: "drafts/../escape.md" })
      ).toThrow(/parent|traversal|\.\./i);
    });

    it("rejects empty filePath", () => {
      expect(() => buildSkrebeEditorUrl({ filePath: "" })).toThrow(/empty/i);
    });

    it("rejects filePath that is only whitespace", () => {
      expect(() => buildSkrebeEditorUrl({ filePath: "   " })).toThrow(/empty/i);
    });
  });
});
```

- [ ] **Step 2: Run tests and confirm they fail** (`pnpm -C packages/text-core test deep-link/build`). All tests should fail because `build.ts` does not exist yet.

---

### Task 2: Implement `buildSkrebeEditorUrl`

**Files:**

- Create: `packages/text-core/src/deep-link/types.ts`
- Create: `packages/text-core/src/deep-link/build.ts`

- [ ] **Step 1: Create the types file**

```typescript
// packages/text-core/src/deep-link/types.ts

export interface BuildSkrebeUrlInput {
  /**
   * Host origin including scheme, no trailing slash required.
   * Defaults to "http://localhost:3001" — the Skrebe dev server.
   */
  host?: string;
  /**
   * Workspace-relative POSIX path (e.g. "drafts/microlearn/index.md").
   * Must not be absolute or contain ".." segments.
   */
  filePath: string;
}

export interface ParsedSkrebeUrl {
  /** POSIX basename without extension, decoded. */
  basename: string;
  /** Workspace-relative POSIX path from the `?file=` query, decoded. Undefined when absent. */
  filePath?: string;
}
```

- [ ] **Step 2: Implement build.ts**

```typescript
// packages/text-core/src/deep-link/build.ts

import type { BuildSkrebeUrlInput } from "./types";

const DEFAULT_HOST = "http://localhost:3001";
const POSIX_SEP = "/";
const MD_EXT_RE = /\.(md|mdx)$/i;

function assertRelativePath(path: string): void {
  if (path.startsWith("/")) {
    throw new Error(`filePath must be relative, got "${path}"`);
  }
  const segments = path.split(POSIX_SEP).filter((s) => s.length > 0);
  if (segments.length === 0) {
    throw new Error(`filePath must not be empty`);
  }
  for (const seg of segments) {
    if (seg === "." || seg === "..") {
      throw new Error(
        `filePath must not contain parent-traversal ("..") or "." segments: "${path}"`
      );
    }
  }
}

function basenameWithoutExt(path: string): string {
  const segments = path.split(POSIX_SEP);
  const leaf = segments[segments.length - 1] ?? "";
  return leaf.replace(MD_EXT_RE, "");
}

function stripTrailingSlash(host: string): string {
  return host.replace(/\/+$/, "");
}

export function buildSkrebeEditorUrl(input: BuildSkrebeUrlInput): string {
  const trimmed = input.filePath.trim();
  assertRelativePath(trimmed);
  const host = stripTrailingSlash(input.host ?? DEFAULT_HOST);
  const basename = basenameWithoutExt(trimmed);
  return `${host}/editor/${encodeURIComponent(basename)}?file=${encodeURIComponent(trimmed)}`;
}
```

- [ ] **Step 3: Run tests and confirm they pass** (`pnpm -C packages/text-core test deep-link/build`).

---

### Task 3: Write failing tests for `parseSkrebeEditorUrl`

**Files:**

- Create: `packages/text-core/src/deep-link/parse.test.ts`

- [ ] **Step 1: Create the test file**

```typescript
import { describe, it, expect } from "vitest";
import { parseSkrebeEditorUrl } from "./parse";

describe("parseSkrebeEditorUrl", () => {
  describe("full URL", () => {
    it("parses a root-level URL with ?file=", () => {
      const url = "http://localhost:3001/editor/cheatsheet?file=cheatsheet.md";
      expect(parseSkrebeEditorUrl(url)).toEqual({
        basename: "cheatsheet",
        filePath: "cheatsheet.md",
      });
    });

    it("parses a nested URL with ?file=", () => {
      const url =
        "http://localhost:3001/editor/index?file=drafts%2Fmicrolearn%2Findex.md";
      expect(parseSkrebeEditorUrl(url)).toEqual({
        basename: "index",
        filePath: "drafts/microlearn/index.md",
      });
    });

    it("returns undefined filePath when ?file= is absent", () => {
      expect(
        parseSkrebeEditorUrl("http://localhost:3001/editor/cheatsheet")
      ).toEqual({
        basename: "cheatsheet",
      });
    });

    it("returns undefined filePath when ?file= is empty", () => {
      expect(
        parseSkrebeEditorUrl("http://localhost:3001/editor/cheatsheet?file=")
      ).toEqual({
        basename: "cheatsheet",
      });
    });

    it("trims whitespace in the decoded filePath", () => {
      expect(
        parseSkrebeEditorUrl(
          "http://localhost:3001/editor/x?file=%20%20drafts%2Fa.md%20"
        )
      ).toEqual({
        basename: "x",
        filePath: "drafts/a.md",
      });
    });

    it("decodes Unicode in the basename", () => {
      expect(
        parseSkrebeEditorUrl("http://localhost:3001/editor/li%C3%A7%C3%A3o-01")
      ).toEqual({ basename: "lição-01" });
    });
  });

  describe("relative form", () => {
    it("parses a path-only URL with search", () => {
      expect(
        parseSkrebeEditorUrl("/editor/index?file=drafts%2Findex.md")
      ).toEqual({
        basename: "index",
        filePath: "drafts/index.md",
      });
    });
  });

  describe("rejection", () => {
    it("rejects URLs that don't match /editor/<basename>", () => {
      expect(() => parseSkrebeEditorUrl("http://localhost:3001/papia")).toThrow(
        /editor/i
      );
    });

    it("rejects empty basename segment", () => {
      expect(() =>
        parseSkrebeEditorUrl("http://localhost:3001/editor/")
      ).toThrow(/basename/i);
    });
  });
});
```

- [ ] **Step 2: Run tests and confirm they fail**.

---

### Task 4: Implement `parseSkrebeEditorUrl`

**Files:**

- Create: `packages/text-core/src/deep-link/parse.ts`

- [ ] **Step 1: Implement parse.ts**

```typescript
// packages/text-core/src/deep-link/parse.ts

import type { ParsedSkrebeUrl } from "./types";

const EDITOR_PATH_RE = /^\/editor\/([^/?#]+)\/?$/;

/**
 * Parse a Skrebe editor URL into its `basename` and optional `filePath`.
 * Accepts either a full URL (with scheme + host) or a relative form
 * starting with `/editor/`. Throws when the URL does not match the
 * canonical `/editor/<basename>` shape.
 */
export function parseSkrebeEditorUrl(input: string): ParsedSkrebeUrl {
  // URL constructor needs a base when input is relative. Using a sentinel
  // host lets us reuse the same parsing path for both forms without
  // splitting on "?" by hand.
  const url = input.startsWith("/")
    ? new URL(input, "http://_sentinel_")
    : new URL(input);

  const match = url.pathname.match(EDITOR_PATH_RE);
  if (!match) {
    throw new Error(
      `URL does not match /editor/<basename>: pathname="${url.pathname}"`
    );
  }
  const basenameRaw = match[1] ?? "";
  if (!basenameRaw) {
    throw new Error(`URL has empty basename segment: "${input}"`);
  }
  const basename = decodeURIComponent(basenameRaw);

  const fileParam = url.searchParams.get("file");
  const filePath = fileParam ? fileParam.trim() : "";

  return filePath ? { basename, filePath } : { basename };
}
```

- [ ] **Step 2: Run tests and confirm they pass**.

---

### Task 5: Write round-trip tests

**Files:**

- Create: `packages/text-core/src/deep-link/roundtrip.test.ts`

- [ ] **Step 1: Create the test file**

```typescript
import { describe, it, expect } from "vitest";
import { buildSkrebeEditorUrl } from "./build";
import { parseSkrebeEditorUrl } from "./parse";

describe("deep-link round-trip", () => {
  const cases: { filePath: string; basename: string }[] = [
    { filePath: "cheatsheet.md", basename: "cheatsheet" },
    {
      filePath: "drafts/microlearn/index.md",
      basename: "index",
    },
    { filePath: "lesson-01.mdx", basename: "lesson-01" },
    { filePath: "drafts/My File.md", basename: "My File" },
    { filePath: "drafts/lição-01.md", basename: "lição-01" },
    { filePath: "a/b/c/d/e.md", basename: "e" },
  ];

  for (const { filePath, basename } of cases) {
    it(`round-trips "${filePath}"`, () => {
      const url = buildSkrebeEditorUrl({ filePath });
      expect(parseSkrebeEditorUrl(url)).toEqual({ basename, filePath });
    });
  }
});
```

- [ ] **Step 2: Run tests and confirm they pass**.

---

### Task 6: Wire up barrel exports

**Files:**

- Create: `packages/text-core/src/deep-link/index.ts`
- Modify: `packages/text-core/src/index.ts`

- [ ] **Step 1: Create the module barrel**

```typescript
// packages/text-core/src/deep-link/index.ts

export { buildSkrebeEditorUrl } from "./build";
export { parseSkrebeEditorUrl } from "./parse";
export type { BuildSkrebeUrlInput, ParsedSkrebeUrl } from "./types";
```

- [ ] **Step 2: Add re-exports to the package barrel**

Read the existing `packages/text-core/src/index.ts` and append a re-export consistent with the existing pattern (likely `export * from "./deep-link"`).

- [ ] **Step 3: Build and confirm the package compiles** (`pnpm -C packages/text-core build`).

- [ ] **Step 4: Confirm the symbols are reachable from a downstream import** (run typecheck in `packages/skrebe-web`: `pnpm -C packages/skrebe-web typecheck`).

---

### Task 7: Migrate skrebe-web's `?file=` reader

**Files:**

- Modify: `packages/skrebe-web/src/lib/project/active-file.ts`
- Modify: `packages/skrebe-web/src/lib/project/active-file.test.ts` (only if existing tests need adjusting — additive changes preferred)

- [ ] **Step 1: Read the current `active-file.ts`**

The file owns three exports: `getActiveFile()`, `setActiveFile(path)`, `clearActiveFile()`. Only `getActiveFile()` needs migration — the writers stay as-is (URL mutation is the contract on this side, not URL parsing).

- [ ] **Step 2: Replace the read path with `parseSkrebeEditorUrl`**

```typescript
// inside active-file.ts

import { parseSkrebeEditorUrl } from "@papia/text-core";

export function getActiveFile(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = parseSkrebeEditorUrl(window.location.href);
    return parsed.filePath ?? null;
  } catch {
    // Non-editor route (or malformed URL) — fall through to null.
    return null;
  }
}
```

- [ ] **Step 3: Run skrebe-web's active-file tests**

```bash
pnpm -C packages/skrebe-web test active-file
```

Existing test cases use URLs like `/editor?file=…` — note that `parseSkrebeEditorUrl` requires the canonical `/editor/<basename>` shape. If tests use the looser form, update them to the canonical shape (this is the canonical-shape lockdown that Wave A delivers). Tests that exercise the encoded `%2F` / whitespace-trim behavior should pass unchanged.

- [ ] **Step 4: Run the full skrebe-web suite to catch any indirect consumers**

```bash
pnpm -C packages/skrebe-web test
```

---

### Task 8: Write the contract doc

**Files:**

- Create: `docs/skrebe/20-architecture/deep-link-contract.md`

- [ ] **Step 1: Write the doc**

Sections to cover:

1. **Canonical URL shape** — `/editor/<basename>?file=<relpath>`; what each segment means; what's required and what's optional.
2. **Derivation rules** — basename is the POSIX leaf without `.md`/`.mdx`; `<relpath>` is workspace-relative; URL-encode with `encodeURIComponent`.
3. **FS-mode bootstrap** — the user must grant a directory handle once per session before any URL resolves; no query parameter can change that.
4. **IDB-mode behavior** — `?file=` is silently ignored today; Wave B adds a one-time toast.
5. **Build / parse via `@papia/text-core`** — short code example for both directions. State that hand-rolling URLs is forbidden for downstream consumers.
6. **Version policy** — when the URL shape changes, bump the helper's exported version constant; consumers can soft-pin. Spec out the migration story (legacy redirect, dual-shape support window).
7. **Known consumers** — list and link: `packages/skrebe-web`, `packages/text-cli` (post-Wave-C), `pipeline-app/lib/cli-jobs/papia-report.ts` (downstream), and "future LSP / CI gates".

- [ ] **Step 2: Cross-link from `docs/skrebe/README.md` and `docs/adr/0010-skrebe-app-domain-redirect.md`** (URL-shape continuity — ADR-0010 names the domain, this doc names the path shape).

---

### Task 9: Verification

- [ ] **Step 1: Full repo build**

```bash
pnpm build:core && pnpm build:web
```

- [ ] **Step 2: Full repo test**

```bash
pnpm test:core && pnpm test:web
```

- [ ] **Step 3: Manual smoke**

Start the dev server (`pnpm dev:web`) and confirm:

- `/editor/<existing-bundle-id>` still loads (no regression).
- `/editor/<existing-bundle-id>?file=<existing-bundle-id>.md` still loads (no regression).
- Loading `/editor/<existing-bundle-id>?file=` (empty file param) behaves identically to omitting `?file=`.

Wave A is a pure-refactor on the read side, so the manual smoke is a regression check, not a feature test. Wave B's smoke covers nested-file resolution.

- [ ] **Step 4: Confirm downstream consumability**

Open `pipeline-app/lib/cli-jobs/papia-report.ts:66` (separate repo) and confirm the new helper signature is what the consumer needs. No edit yet — pipeline-app's migration is downstream coordination, not part of this plan.

---

## Done criteria

- `@papia/text-core` exports `buildSkrebeEditorUrl`, `parseSkrebeEditorUrl`, and the two type names.
- `packages/skrebe-web/src/lib/project/active-file.ts:getActiveFile` consumes the parser.
- `docs/skrebe/20-architecture/deep-link-contract.md` is published and cross-linked.
- All tests pass; manual smoke confirms no regression on existing flows.
- No new dependencies introduced.
- No runtime behavior change in Skrebe.
