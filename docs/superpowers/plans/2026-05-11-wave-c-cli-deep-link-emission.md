# Wave C: papia CLI Native Deep-Link Emission — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a markdown reporter to `@papia/text-cli` that emits per-diagnostic deep-links. Support a named-editor registry (`--editor=skrebe`, `--editor=vscode`, `--editor=finder`) and a generic template escape hatch (`--editor-url-template=<template>`). Move URL-construction contract knowledge from downstream consumers (pipeline-app) into the producer (the CLI).

**Architecture:** Skrebe URLs come from `buildSkrebeEditorUrl` in `@papia/text-core` (Wave A). VSCode and Finder helpers join it as sibling exports under the same `deep-link` module. The CLI imports the registry, registers the three names, and exposes the registry plus the template option through the new `markdown` reporter. The `lint` command grows two flags: `--editor=<name>` (repeatable) and `--editor-url-template=<template>` (repeatable). Each diagnostic in the markdown report emits one link per active editor entry. Pipeline-app's downstream migration is documented but not part of this plan (cross-repo coordination, downstream of release).

**Tech Stack:** TypeScript (strict mode, ES2022 target), Vitest for testing, existing `text-cli` CLI parser (Commander or hand-rolled — discover during Task 0).

**Spec:** `docs/superpowers/specs/2026-05-11-skrebe-deep-link-contract-design.md` Wave C

**Depends on:** Wave A (`buildSkrebeEditorUrl` must be exported from `@papia/text-core` before Task 2). Value contingent on Wave B for nested files, but Wave C ships independently — its tests do not require Wave B's path-aware loader to be present in skrebe-web.

---

## Discovery / Reality Check (Task 0)

_Read on 2026-05-12. Files inspected: `cli.ts`, `command.ts`, `commands/lint.ts`, `reporters/index.ts`, `reporters/json.ts`, `reporters/text.ts`, `core/diagnostic.ts`, `core/load-input.ts`._

### CLI parser library

**`citty`** (not Commander, not hand-rolled). Entry point is `runMain(main)` from `citty`. Commands are defined via `defineCommand({ meta, args, run })`. Flag types are declared inline in the `args` object of each command. To add new flags, add entries to `lint.ts`'s `args` object — no separate option-registration step.

### Exact `Reporter` interface

```typescript
// reporters/index.ts
export interface Reporter {
  format(diagnostics: Diagnostic[], summary: ReporterSummary): string;
}
```

Both existing reporters (`TextReporter`, `JsonReporter`) are **classes** that implement this interface. `createReporter(name, opts)` is the dispatch factory — it returns an instance, not a function.

**Critical mismatch vs. plan snippets (Tasks 4–5):** The plan's `markdownReporter(result, opts)` snippet is a **standalone function** with a completely different signature (`result: { workspaceRoot, files: [] }`, no `diagnostics[]` or `summary`). That signature does **not** fit the `Reporter` interface. The markdown reporter must either:

- (a) Implement `Reporter` with `format(diagnostics, summary)` — but then `workspaceRoot`, `relPath`, and `absPath` per file cannot come through that interface without extension; or
- (b) Be a class with extra constructor options that holds `workspaceRoot` + a pre-grouped file map, receiving the flat `diagnostics[]` in `format()` and re-grouping by `d.filePath`.

Option (b) is the least disruptive — it keeps the `Reporter` interface intact and lets `createReporter` stay the sole dispatch point. The plan's standalone-function approach requires a parallel dispatch path that bypasses the `Reporter` interface entirely. **Implementers must choose one of these two approaches and update Task 4's snippet accordingly.**

### Exact `Diagnostic` interface fields

```typescript
interface Diagnostic {
  ruleId: string;
  severity: "error" | "warning" | "info";
  message: string;
  filePath: string | null; // single file path, not grouped by file
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  fix?: DiagnosticFix; // { text: string; range: [number, number] }
  url?: string;
  aiSuggestion?: string;
}
```

`filePath` is **`string | null`** (null when reading from stdin). Each diagnostic carries its own `filePath` — there is no pre-grouped file structure. To produce a per-file section in markdown output, the reporter must group the flat list by `filePath`.

### Reporter registration and dispatch

`createReporter(name: ReporterName, opts: CreateReporterOptions): Reporter` in `reporters/index.ts`. `ReporterName` is currently a union `"pretty" | "json"`. Adding `"markdown"` means:

1. Widen the `ReporterName` union.
2. Add a branch in `createReporter` that constructs a `MarkdownReporter` instance.
3. Thread `workspaceRoot` + editor/template options through `CreateReporterOptions` (the opts bag already exists for this purpose — `TextReporterOptions` shows the pattern).

### Single-file vs. directory walk

`loadInput(args.file, io.stdin)` in `lint.ts` handles **one file path or stdin only** — no glob or directory recursion. `load-input.ts` calls `readFile(file, "utf8")` directly; there is no walker.

**What Tasks 5–6 must add for multi-file markdown output:**

- New `--files` glob / directory argument (or change the positional to accept multiple paths).
- A directory-walk utility (e.g. `fast-glob` or `node:fs` `readdir` recursion) that discovers `*.md` / `*.mdx` files under the given path.
- An `absPath` resolver: `path.resolve(workspaceRoot, relPath)` where `workspaceRoot = args.workspaceRoot ?? process.cwd()`.
- The lint loop then iterates over the file list, accumulates all diagnostics, and passes the resolved `absPath` into `fromLinterMatch`.

The smoke test (Task 6) that exercises "one nested file and one root-level file" **cannot work with the current single-file `loadInput` plumbing.** Either Task 5 adds the walk, or the smoke test uses two sequential `lint` invocations piped together (weaker).

### Other surprises affecting downstream tasks

- `computeSummary` takes a `fileCount: number` second argument (currently hardcoded to `1`). Multi-file walk will need to pass the actual count.
- The `args.reporter` flag currently accepts only `"json"` or `"pretty"` (fallback). `citty` does not validate enum values natively, so unknown reporter names silently fall through to `"pretty"`. Task 5 must add an explicit guard for `"markdown"`.
- `lint.ts` already validates against bad reporter names by falling through — the warning-on-unknown-`--editor` logic (Task 5 Step 2) needs to be added by the implementer from scratch.
- No existing test uses a directory path as input. The `lint.test.ts` and smoke test are file/stdin oriented. New test fixtures for multi-file walk will need to be added under `packages/text-cli/src/__fixtures__/` or equivalent.

---

## File Structure

| File                                                      | Action | Responsibility                                          |
| --------------------------------------------------------- | ------ | ------------------------------------------------------- |
| `packages/text-core/src/deep-link/vscode.ts`              | Create | `buildVSCodeUrl()` pure function                        |
| `packages/text-core/src/deep-link/finder.ts`              | Create | `buildFinderUrl()` pure function (macOS `file://` form) |
| `packages/text-core/src/deep-link/vscode.test.ts`         | Create | Tests for VSCode URL shape                              |
| `packages/text-core/src/deep-link/finder.test.ts`         | Create | Tests for Finder URL shape                              |
| `packages/text-core/src/deep-link/index.ts`               | Modify | Re-export the new helpers                               |
| `packages/text-cli/src/reporters/markdown.ts`             | Create | Markdown reporter implementation                        |
| `packages/text-cli/src/reporters/markdown.test.ts`        | Create | Reporter tests (per-finding rows, multi-editor)         |
| `packages/text-cli/src/reporters/index.ts`                | Modify | Register the markdown reporter                          |
| `packages/text-cli/src/reporters/editor-registry.ts`      | Create | Named-editor registry (skrebe, vscode, finder)          |
| `packages/text-cli/src/reporters/editor-registry.test.ts` | Create | Registry tests                                          |
| `packages/text-cli/src/reporters/template.ts`             | Create | `--editor-url-template` parser + applier                |
| `packages/text-cli/src/reporters/template.test.ts`        | Create | Template parser tests                                   |
| `packages/text-cli/src/commands/lint.ts`                  | Modify | Add `--editor` and `--editor-url-template` flags        |
| `packages/text-cli/src/commands/lint.test.ts`             | Modify | Cover the new flags                                     |
| `packages/text-cli/src/__smoke__/cli.smoke.test.ts`       | Modify | Smoke a real markdown invocation                        |
| `packages/text-cli/README.md`                             | Modify | Document the new flags + reporter                       |

---

### Task 0: Map the CLI structure

**Files:** read-only

- [ ] **Step 1: Read `packages/text-cli/src/cli.ts`, `command.ts`, `commands/lint.ts`, `reporters/index.ts`, and `reporters/json.ts`** to understand the flag-parsing mechanism (Commander vs hand-rolled), how reporters register, and the existing diagnostic shape (`core/diagnostic.ts`).

- [ ] **Step 2: Confirm the reporter contract**

Existing `json.ts` and `text.ts` reporters define the signature pattern. Match it. Document in this plan if the contract needs extension (e.g. reporters did not previously receive editor URL options).

- [ ] **Step 3: Note any discoveries** in a brief comment block at the top of this plan or in a new section if the reality diverges from the spec's assumptions.

---

### Task 1: Add `buildVSCodeUrl` and `buildFinderUrl` helpers to text-core

**Files:**

- Create: `packages/text-core/src/deep-link/vscode.ts`
- Create: `packages/text-core/src/deep-link/finder.ts`
- Create: `packages/text-core/src/deep-link/vscode.test.ts`
- Create: `packages/text-core/src/deep-link/finder.test.ts`
- Modify: `packages/text-core/src/deep-link/index.ts`

- [ ] **Step 1: Write failing tests for `buildVSCodeUrl`**

```typescript
// packages/text-core/src/deep-link/vscode.test.ts
import { describe, it, expect } from "vitest";
import { buildVSCodeUrl } from "./vscode";

describe("buildVSCodeUrl", () => {
  it("builds a vscode://file URL with line + col", () => {
    expect(
      buildVSCodeUrl({
        absPath: "/Users/me/proj/drafts/index.md",
        line: 12,
        column: 4,
      })
    ).toBe("vscode://file/Users/me/proj/drafts/index.md:12:4");
  });

  it("omits column when not provided", () => {
    expect(buildVSCodeUrl({ absPath: "/Users/me/proj/a.md", line: 3 })).toBe(
      "vscode://file/Users/me/proj/a.md:3"
    );
  });

  it("omits line + column when neither is provided", () => {
    expect(buildVSCodeUrl({ absPath: "/Users/me/proj/a.md" })).toBe(
      "vscode://file/Users/me/proj/a.md"
    );
  });

  it("encodes spaces in the path", () => {
    expect(buildVSCodeUrl({ absPath: "/Users/me/My Proj/a.md", line: 1 })).toBe(
      "vscode://file/Users/me/My%20Proj/a.md:1"
    );
  });

  it("rejects relative paths", () => {
    expect(() => buildVSCodeUrl({ absPath: "drafts/a.md", line: 1 })).toThrow(
      /absolute/i
    );
  });
});
```

- [ ] **Step 2: Implement `vscode.ts`**

```typescript
// packages/text-core/src/deep-link/vscode.ts

export interface BuildVSCodeUrlInput {
  /** Absolute POSIX-style path (the CLI resolves relpath → abspath via the workspace root). */
  absPath: string;
  /** 1-based line number. Optional. */
  line?: number;
  /** 1-based column number. Requires `line` to be present. */
  column?: number;
}

export function buildVSCodeUrl(input: BuildVSCodeUrlInput): string {
  if (!input.absPath.startsWith("/")) {
    throw new Error(`absPath must be absolute, got "${input.absPath}"`);
  }
  // Preserve slashes; encode spaces and other URI-unsafe chars per segment.
  const encoded = input.absPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  let suffix = "";
  if (input.line !== undefined) {
    suffix = `:${input.line}`;
    if (input.column !== undefined) suffix += `:${input.column}`;
  }
  return `vscode://file${encoded}${suffix}`;
}
```

- [ ] **Step 3: Write failing tests for `buildFinderUrl`**

```typescript
// packages/text-core/src/deep-link/finder.test.ts
import { describe, it, expect } from "vitest";
import { buildFinderUrl } from "./finder";

describe("buildFinderUrl", () => {
  it("builds a file:// URL for an absolute path", () => {
    expect(buildFinderUrl({ absPath: "/Users/me/proj/drafts/index.md" })).toBe(
      "file:///Users/me/proj/drafts/index.md"
    );
  });

  it("encodes spaces and special characters", () => {
    expect(buildFinderUrl({ absPath: "/Users/me/My Proj/lição.md" })).toBe(
      "file:///Users/me/My%20Proj/li%C3%A7%C3%A3o.md"
    );
  });

  it("rejects relative paths", () => {
    expect(() => buildFinderUrl({ absPath: "drafts/a.md" })).toThrow(
      /absolute/i
    );
  });
});
```

- [ ] **Step 4: Implement `finder.ts`**

```typescript
// packages/text-core/src/deep-link/finder.ts

export interface BuildFinderUrlInput {
  absPath: string;
}

export function buildFinderUrl(input: BuildFinderUrlInput): string {
  if (!input.absPath.startsWith("/")) {
    throw new Error(`absPath must be absolute, got "${input.absPath}"`);
  }
  const encoded = input.absPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `file://${encoded}`;
}
```

- [ ] **Step 5: Re-export from `deep-link/index.ts`**

```typescript
export { buildSkrebeEditorUrl } from "./build";
export { parseSkrebeEditorUrl } from "./parse";
export { buildVSCodeUrl } from "./vscode";
export { buildFinderUrl } from "./finder";
export type {
  BuildSkrebeUrlInput,
  ParsedSkrebeUrl,
  BuildVSCodeUrlInput,
  BuildFinderUrlInput,
} from "./types";
```

(Move the per-helper input types into `types.ts` to keep the public type surface in one place.)

- [ ] **Step 6: Build text-core and confirm exports are reachable**

```bash
pnpm -C packages/text-core test deep-link
pnpm -C packages/text-core build
```

---

### Task 2: Named-editor registry in text-cli

**Files:**

- Create: `packages/text-cli/src/reporters/editor-registry.ts`
- Create: `packages/text-cli/src/reporters/editor-registry.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// packages/text-cli/src/reporters/editor-registry.test.ts
import { describe, it, expect } from "vitest";
import { resolveNamedEditor, KNOWN_EDITORS } from "./editor-registry";

describe("editor-registry", () => {
  const ctx = {
    workspaceRoot: "/Users/me/proj",
    relPath: "drafts/index.md",
    absPath: "/Users/me/proj/drafts/index.md",
    line: 12,
    column: 4,
  };

  it("resolves 'skrebe' to a Skrebe deep-link", () => {
    const url = resolveNamedEditor("skrebe", ctx);
    expect(url).toContain("/editor/index");
    expect(url).toContain("file=drafts%2Findex.md");
  });

  it("resolves 'vscode' to a vscode://file URL with line + col", () => {
    const url = resolveNamedEditor("vscode", ctx);
    expect(url).toBe("vscode://file/Users/me/proj/drafts/index.md:12:4");
  });

  it("resolves 'finder' to a file:// URL", () => {
    const url = resolveNamedEditor("finder", ctx);
    expect(url).toBe("file:///Users/me/proj/drafts/index.md");
  });

  it("returns null for an unknown editor name", () => {
    expect(resolveNamedEditor("zed", ctx)).toBeNull();
  });

  it("exposes the set of known editor names", () => {
    expect(KNOWN_EDITORS).toEqual(
      expect.arrayContaining(["skrebe", "vscode", "finder"])
    );
  });
});
```

- [ ] **Step 2: Implement the registry**

```typescript
// packages/text-cli/src/reporters/editor-registry.ts

import {
  buildSkrebeEditorUrl,
  buildVSCodeUrl,
  buildFinderUrl,
} from "@papia/text-core";

export interface EditorContext {
  /** Absolute path to the workspace root (the dir the CLI walked from). */
  workspaceRoot: string;
  /** Workspace-relative POSIX path to the file. */
  relPath: string;
  /** Absolute POSIX path to the file. */
  absPath: string;
  /** 1-based line number for the finding. Optional. */
  line?: number;
  /** 1-based column number for the finding. Optional. */
  column?: number;
  /** Optional override for the Skrebe host (defaults to localhost:3001). */
  skrebeHost?: string;
}

export type NamedEditor = "skrebe" | "vscode" | "finder";

export const KNOWN_EDITORS: NamedEditor[] = ["skrebe", "vscode", "finder"];

export function resolveNamedEditor(
  name: string,
  ctx: EditorContext
): string | null {
  switch (name) {
    case "skrebe":
      return buildSkrebeEditorUrl({
        host: ctx.skrebeHost,
        filePath: ctx.relPath,
      });
    case "vscode":
      return buildVSCodeUrl({
        absPath: ctx.absPath,
        line: ctx.line,
        column: ctx.column,
      });
    case "finder":
      return buildFinderUrl({ absPath: ctx.absPath });
    default:
      return null;
  }
}
```

- [ ] **Step 3: Run tests and confirm they pass**.

---

### Task 3: Template parser + applier

**Files:**

- Create: `packages/text-cli/src/reporters/template.ts`
- Create: `packages/text-cli/src/reporters/template.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// packages/text-cli/src/reporters/template.test.ts
import { describe, it, expect } from "vitest";
import { applyEditorTemplate } from "./template";

describe("applyEditorTemplate", () => {
  const ctx = {
    workspaceRoot: "/Users/me/proj",
    relPath: "drafts/index.md",
    absPath: "/Users/me/proj/drafts/index.md",
    line: 12,
    column: 4,
  };

  it("substitutes {absPath}, {line}, {col}", () => {
    expect(applyEditorTemplate("zed://file/{absPath}:{line}:{col}", ctx)).toBe(
      "zed://file/Users/me/proj/drafts/index.md:12:4"
    );
  });

  it("URL-encodes substitutions by default", () => {
    expect(
      applyEditorTemplate("zed://file/{absPath}", {
        ...ctx,
        absPath: "/Users/me/My Proj/a.md",
      })
    ).toBe("zed://file/Users%2Fme%2FMy%20Proj%2Fa.md");
  });

  it("supports :raw modifier to skip encoding", () => {
    expect(applyEditorTemplate("custom://{absPath:raw}", ctx)).toBe(
      "custom:///Users/me/proj/drafts/index.md"
    );
  });

  it("substitutes {relPath} and {basename}", () => {
    expect(applyEditorTemplate("x://{relPath:raw}#{basename}", ctx)).toBe(
      "x://drafts/index.md#index"
    );
  });

  it("leaves unknown placeholders empty (no crash)", () => {
    expect(applyEditorTemplate("x://{unknown}", ctx)).toBe("x://");
  });

  it("omits line/col placeholders when values are absent", () => {
    expect(
      applyEditorTemplate("x://{absPath:raw}:{line}", {
        ...ctx,
        line: undefined,
      })
    ).toBe("x:///Users/me/proj/drafts/index.md:");
  });
});
```

- [ ] **Step 2: Implement the template applier**

```typescript
// packages/text-cli/src/reporters/template.ts

import type { EditorContext } from "./editor-registry";

const PLACEHOLDER_RE = /\{(absPath|relPath|basename|line|col)(?::raw)?\}/g;

function basenameOf(relPath: string): string {
  const leaf = relPath.split("/").pop() ?? "";
  return leaf.replace(/\.(md|mdx)$/i, "");
}

export function applyEditorTemplate(
  template: string,
  ctx: EditorContext
): string {
  return template.replace(PLACEHOLDER_RE, (match, name: string) => {
    const raw = match.includes(":raw");
    let value: string;
    switch (name) {
      case "absPath":
        value = ctx.absPath;
        break;
      case "relPath":
        value = ctx.relPath;
        break;
      case "basename":
        value = basenameOf(ctx.relPath);
        break;
      case "line":
        value = ctx.line !== undefined ? String(ctx.line) : "";
        break;
      case "col":
        value = ctx.column !== undefined ? String(ctx.column) : "";
        break;
      default:
        value = "";
    }
    return raw ? value : encodeURIComponent(value);
  });
}
```

- [ ] **Step 3: Run tests and confirm they pass**.

---

### Task 4: Markdown reporter

**Files:**

- Create: `packages/text-cli/src/reporters/markdown.ts`
- Create: `packages/text-cli/src/reporters/markdown.test.ts`
- Modify: `packages/text-cli/src/reporters/index.ts`

- [ ] **Step 1: Read the existing reporter shape**

Read `packages/text-cli/src/reporters/json.ts` and `text.ts` to discover the function signature. The markdown reporter must match it. Adjust the snippets below if the real signature differs.

- [ ] **Step 2: Write failing tests**

```typescript
// packages/text-cli/src/reporters/markdown.test.ts
import { describe, it, expect } from "vitest";
import { markdownReporter } from "./markdown";

const sampleResult = {
  workspaceRoot: "/Users/me/proj",
  files: [
    {
      relPath: "drafts/microlearn/index.md",
      absPath: "/Users/me/proj/drafts/microlearn/index.md",
      diagnostics: [
        {
          ruleId: "alupec/ch-to-tx",
          severity: "error" as const,
          message: "Forbidden digraph 'ch'",
          line: 12,
          column: 4,
        },
      ],
    },
  ],
};

describe("markdownReporter", () => {
  it("emits a file section + finding row", () => {
    const out = markdownReporter(sampleResult, { editors: [], templates: [] });
    expect(out).toContain("## drafts/microlearn/index.md");
    expect(out).toContain("alupec/ch-to-tx");
    expect(out).toContain("Forbidden digraph 'ch'");
  });

  it("emits a Skrebe link when --editor=skrebe is set", () => {
    const out = markdownReporter(sampleResult, {
      editors: ["skrebe"],
      templates: [],
    });
    expect(out).toContain("/editor/index");
    expect(out).toContain("file=drafts%2Fmicrolearn%2Findex.md");
  });

  it("emits multiple editor links per finding", () => {
    const out = markdownReporter(sampleResult, {
      editors: ["skrebe", "vscode", "finder"],
      templates: [],
    });
    expect(out).toContain("[Skrebe](");
    expect(out).toContain("[VSCode](vscode://file");
    expect(out).toContain("[Finder](file://");
  });

  it("emits template-driven links via --editor-url-template", () => {
    const out = markdownReporter(sampleResult, {
      editors: [],
      templates: ["zed://file/{absPath:raw}:{line}:{col}"],
    });
    expect(out).toContain(
      "zed://file//Users/me/proj/drafts/microlearn/index.md:12:4"
    );
  });

  it("omits the link section entirely when no editors and no templates", () => {
    const out = markdownReporter(sampleResult, {
      editors: [],
      templates: [],
    });
    expect(out).not.toContain("vscode://");
    expect(out).not.toContain("file://");
    expect(out).not.toContain("/editor/");
  });
});
```

- [ ] **Step 3: Implement the markdown reporter**

```typescript
// packages/text-cli/src/reporters/markdown.ts

import {
  resolveNamedEditor,
  type EditorContext,
  KNOWN_EDITORS,
  type NamedEditor,
} from "./editor-registry";
import { applyEditorTemplate } from "./template";
import type { Diagnostic } from "../core/diagnostic"; // adjust import to the real type

export interface MarkdownReporterOptions {
  /** Named editors to emit links for, in order. */
  editors: string[];
  /** Raw template strings to emit links for, in order. */
  templates: string[];
  /** Optional Skrebe host override. */
  skrebeHost?: string;
}

export interface ReporterFileInput {
  relPath: string;
  absPath: string;
  diagnostics: Diagnostic[];
}

export interface ReporterInput {
  workspaceRoot: string;
  files: ReporterFileInput[];
}

export function markdownReporter(
  result: ReporterInput,
  opts: MarkdownReporterOptions
): string {
  const lines: string[] = [];
  lines.push("# papia lint report\n");

  for (const file of result.files) {
    if (file.diagnostics.length === 0) continue;
    lines.push(`## ${file.relPath}\n`);
    lines.push("| Severity | Rule | Message | Location | Links |");
    lines.push("|---|---|---|---|---|");
    for (const d of file.diagnostics) {
      const ctx: EditorContext = {
        workspaceRoot: result.workspaceRoot,
        relPath: file.relPath,
        absPath: file.absPath,
        line: d.line,
        column: d.column,
        skrebeHost: opts.skrebeHost,
      };
      const links = buildLinks(ctx, opts);
      lines.push(
        `| ${d.severity} | \`${d.ruleId}\` | ${escapePipe(d.message)} | ${d.line}:${d.column ?? ""} | ${links} |`
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

function buildLinks(ctx: EditorContext, opts: MarkdownReporterOptions): string {
  const out: string[] = [];
  for (const name of opts.editors) {
    const url = resolveNamedEditor(name, ctx);
    if (!url) continue;
    out.push(`[${labelFor(name)}](${url})`);
  }
  for (const tmpl of opts.templates) {
    out.push(`[Custom](${applyEditorTemplate(tmpl, ctx)})`);
  }
  return out.join(" · ");
}

function labelFor(name: string): string {
  if (name === "skrebe") return "Skrebe";
  if (name === "vscode") return "VSCode";
  if (name === "finder") return "Finder";
  return name;
}

function escapePipe(s: string): string {
  return s.replace(/\|/g, "\\|");
}
```

- [ ] **Step 4: Register the reporter in `reporters/index.ts`** (match the existing pattern — name keyed on `"markdown"`).

- [ ] **Step 5: Run tests and confirm they pass**.

---

### Task 5: Wire flags into the `lint` command

**Files:**

- Modify: `packages/text-cli/src/commands/lint.ts`
- Modify: `packages/text-cli/src/commands/lint.test.ts`

- [ ] **Step 1: Read the existing flag-parsing layer in `lint.ts`** and add:

```text
--reporter=<name>           default: json (existing)
                            new: accepts "markdown"
--editor=<name>             repeatable; values from KNOWN_EDITORS
--editor-url-template=<t>   repeatable; raw template strings
--skrebe-host=<url>         optional override for the Skrebe host
```

- [ ] **Step 2: Validate inputs**

- Unknown `--editor` values: emit a warning to stderr and skip (not a hard error — keeps invocations forward-compatible across CLI versions).
- `--editor` or `--editor-url-template` set without `--reporter=markdown`: emit a warning to stderr explaining the JSON reporter does not consume these. Continue normally.
- `--skrebe-host`: validate as a URL via `new URL()`; on parse failure exit with a clear error.

- [ ] **Step 3: Plumb the new options into the reporter call site**

Pass `MarkdownReporterOptions` through the existing reporter-dispatch seam.

- [ ] **Step 4: Add unit tests for the flag wiring**

Cover: (a) `--editor=skrebe` emits Skrebe link, (b) repeated `--editor` flags accumulate, (c) `--editor-url-template` works without `--editor`, (d) `--editor` with non-markdown reporter warns, (e) bad `--skrebe-host` exits non-zero.

- [ ] **Step 5: Run tests and confirm they pass**.

---

### Task 6: Smoke test

**Files:**

- Modify: `packages/text-cli/src/__smoke__/cli.smoke.test.ts`

- [ ] **Step 1: Add a smoke case** that invokes the CLI binary against a fixture containing one nested file and one root-level file. Assert that:

- The markdown output contains a `## <relpath>` header for each file with diagnostics.
- The output contains a Skrebe deep-link with the correct `file=` query for the nested file.
- The output contains a VSCode link with the correct absolute path + line.

This is the only place the plan exercises the binary end-to-end.

- [ ] **Step 2: Run smoke**

```bash
pnpm -C packages/text-cli test __smoke__
```

---

### Task 7: Update README + docs

**Files:**

- Modify: `packages/text-cli/README.md`
- Cross-link from: `docs/skrebe/20-architecture/deep-link-contract.md` (Wave A doc, "Known consumers" section)

- [ ] **Step 1: Document the new flags** in `packages/text-cli/README.md`:

```
## Editor deep-links

`papia lint` can emit per-finding deep-links in its markdown reporter:

    papia lint --reporter=markdown --editor=skrebe --editor=vscode ./drafts

Named editors: skrebe, vscode, finder.

For other editors, use --editor-url-template:

    papia lint --reporter=markdown \
      --editor-url-template='zed://file/{absPath}:{line}:{col}' ./drafts

Template placeholders: {relPath}, {absPath}, {basename}, {line}, {col}.
Append `:raw` to skip URL-encoding (e.g. `{absPath:raw}`).
```

- [ ] **Step 2: Cross-link** from `docs/skrebe/20-architecture/deep-link-contract.md` so the contract doc names the CLI as a first-class emitter.

---

### Task 8: Verification

- [ ] **Step 1: Full repo build**

```bash
pnpm build:core && pnpm -C packages/text-cli build
```

- [ ] **Step 2: Full repo test**

```bash
pnpm test:core && pnpm -C packages/text-cli test
```

- [ ] **Step 3: Manual smoke against a real Kriolu doc**

```bash
pnpm -C packages/text-cli build
node packages/text-cli/dist/cli.js lint \
  --reporter=markdown \
  --editor=skrebe \
  --editor=vscode \
  packages/skrebe-web/src/__fixtures__  # or any path with at least one Kriolu .md
```

Confirm the rendered Skrebe link works when pasted into the running Skrebe dev server (root-level file works pre-Wave-B; nested file works post-Wave-B).

---

## Done criteria

- `@papia/text-core` exports `buildVSCodeUrl`, `buildFinderUrl` alongside the Wave A helpers.
- `@papia/text-cli` ships a `markdown` reporter and the `--editor` / `--editor-url-template` / `--skrebe-host` flags.
- Named editors: skrebe, vscode, finder all produce correct URLs.
- Template placeholders work with default encoding + `:raw` escape.
- Smoke test exercises the binary end-to-end.
- README documents the flags with copy-pasteable examples.
- Pipeline-app migration is documented in the spec's release notes but not part of this plan (cross-repo coordination).

---

## Cross-repo follow-up (not part of this plan)

After Wave C merges, pipeline-app's `lib/cli-jobs/papia-report.ts:66` can either:

1. Switch from constructing URLs by hand to invoking `papia lint --reporter=markdown --editor=skrebe …` and passing the output through; or
2. Import `buildSkrebeEditorUrl` from `@papia/text-core` directly (lighter, no subprocess).

Either is downstream of this work. Wave B's release notes carry the coordination cue.
