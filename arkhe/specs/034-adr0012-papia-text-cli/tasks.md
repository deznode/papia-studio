# Tasks — 034-adr0012-papia-text-cli

**Spec:** [`spec.md`](./spec.md) | **Plan:** [`plan.md`](./plan.md) | **Reuse Matrix:** [`reuse-matrix.md`](./reuse-matrix.md)

**Total Effort:** ~11h across 14 tasks in 4 waves
**Branch (planned):** `feat/text-cli-spec-034` (created from `main` after `feat/eval-ci-spec-033` merges)

---

## ⏸ Resume Notes (All waves COMPLETE; ready for Phase 5 summary)

**Resume command:**

```
/core:develop @arkhe/specs/034-adr0012-papia-text-cli/
```

**State:** All 14 tasks across 4 waves complete on branch `feat/text-cli-spec-034`. Wave 4 (T-11 lefthook, T-12 README, T-13 subprocess smoke, T-14 repo-root verification) finished 2026-05-05. Production binary verified end-to-end from repo root: `pnpm exec papia --version` → `0.1.0`; `echo 'Esta tem ç.' | pnpm exec papia lint` → exit 1 with `ALUPEC_CHAR_CEDILLA`. Repo-wide gates green: 1103 tests passing, 0 lint errors. Wave 4 confessions + review in `wave-4-context.md`. Pending: Wave 4 commit + Step 4.2 quality gate + Phase 5 summary.

**Cached research:**

- `~/.claude/plugins/research/entries/node-typescript-esm-cli-architecture-2026-framework-choice-cac-vs-commander-vs-clipanion-lessons-from-biome-eslint-oxlint/` (Tier 1, expires 2026-06-04)
- `~/.claude/plugins/research/entries/typescript-esm-dist-directory-imports-nodenext-vs-bundler-emit-dual-consumer-monorepo-next-js-node-cli-2026-best-practice/` (Tier 1, expires 2026-06-04 — informed the NodeNext migration decision)

---

## Status Legend

- **SELECTED** — included in upcoming wave
- **DEFERRED** — explicitly postponed
- **COMPLETED** — done and verified

---

## Dependency Graph

```mermaid
graph LR
    subgraph W1[Wave 1 — Scaffolding + Foundations]
        T01[T-01: Package scaffolding]
        T02[T-02: bin shim + cli entry]
        T03[T-03: Diagnostic types]
        T04[T-04: Input loader]
        T05[T-05: Reporters]
        T06[T-06: Exit + runCli skeleton]
    end
    subgraph W2[Wave 2 — Core Commands]
        T07[T-07: lint command]
        T08[T-08: fix command]
    end
    subgraph W3[Wave 3 — Config + AI]
        T09[T-09: Config walk-up + load]
        T10[T-10: suggest command]
    end
    subgraph W4[Wave 4 — Wiring + Verification]
        T11[T-11: lefthook hooks]
        T12[T-12: README]
        T13[T-13: Subprocess smoke tests]
        T14[T-14: Repo-root verification gate]
    end

    T01 --> T02
    T01 --> T03
    T01 --> T04
    T01 --> T05
    T03 --> T05
    T01 --> T06
    T03 --> T06

    T03 --> T07
    T04 --> T07
    T05 --> T07
    T06 --> T07
    T07 --> T08

    T03 --> T09
    T09 --> T10
    T07 --> T10

    T08 --> T11
    T10 --> T11
    T08 --> T12
    T10 --> T12
    T02 --> T13
    T07 --> T13
    T11 --> T14
    T12 --> T14
    T13 --> T14
```

---

## Summary Table

| ID   | Title                                                                                               | Wave | Effort   | Status    |
| ---- | --------------------------------------------------------------------------------------------------- | ---- | -------- | --------- |
| T-01 | Package scaffolding (`package.json`, `tsconfig.json`, `vitest.config.ts`)                           | 1    | S (1h)   | COMPLETED |
| T-02 | `bin/papia.js` shim + minimal `cli.ts` entry; `--version` works                                     | 1    | S (1h)   | COMPLETED |
| T-03 | `Diagnostic` types in `src/core/diagnostic.ts`                                                      | 1    | S (0.5h) | COMPLETED |
| T-04 | `loadInput()` helper in `src/core/load-input.ts` (file path or stdin)                               | 1    | S (0.5h) | COMPLETED |
| T-05 | `TextReporter` + `JsonReporter` + `createReporter()` factory + snapshot tests                       | 1    | M (2h)   | COMPLETED |
| T-06 | `exit.ts` + `runtime.ts` skeleton (in-process `runCli(argv, io)`)                                   | 1    | S (1h)   | COMPLETED |
| T-07 | `papia lint` command + tests                                                                        | 2    | M (1.5h) | COMPLETED |
| T-08 | `papia fix` command + tests (`--write` rejected on stdin)                                           | 2    | M (1.5h) | COMPLETED |
| T-09 | Config walk-up + `parsePapiaConfig` + `resolveApiKey` bridge                                        | 3    | M (1.5h) | COMPLETED |
| T-10 | `papia suggest` command + tests (LLM mocked)                                                        | 3    | M (1.5h) | COMPLETED |
| T-11 | `lefthook.yml` updates (`typecheck-text-cli` + eslint glob)                                         | 4    | S (0.5h) | COMPLETED |
| T-12 | `README.md` with usage examples + exit-code reference                                               | 4    | S (1h)   | COMPLETED |
| T-13 | Subprocess smoke tests (Layer B via `execa`)                                                        | 4    | S (1h)   | COMPLETED |
| T-14 | Repo-root verification gate (`pnpm install`, `pnpm lint`, `pnpm test`, `pnpm exec papia --version`) | 4    | S (0.5h) | COMPLETED |

**Wave 1:** 6 tasks, ~6h (foundations parallelizable after T-01)
**Wave 2:** 2 tasks, ~3h (sequential — T-08 builds on T-07's diagnostic→fix path)
**Wave 3:** 2 tasks, ~3h (T-09 then T-10)
**Wave 4:** 4 tasks, ~3h (T-11/T-12 parallel, T-13 after build is green, T-14 last)

---

## Wave 1 — Scaffolding + Foundations

### T-01: Package scaffolding

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (1h)
**Dependencies:** none
**Wave:** 1
**Files:** `packages/text-cli/package.json`, `packages/text-cli/tsconfig.json`, `packages/text-cli/vitest.config.ts`

#### Description

Create the package skeleton mirroring `packages/llm-core/`. ESM-only, `tsc`-only build. Workspace deps on `@papia/text-core` and `@papia/llm-core`. New runtime deps: `citty`, `picocolors`. New devDep: `execa`.

#### Acceptance Criteria

- [x] `packages/text-cli/package.json` declares `"name": "@papia/text-cli"`, `"version": "0.1.0"`, `"private": true`, `"type": "module"`, `"main": "./dist/cli.js"`, `"types": "./dist/cli.d.ts"`, `"bin": { "papia": "./bin/papia.js" }`, `"files": ["dist", "bin", "README.md"]`.
- [x] Scripts block matches `llm-core` (`build`, `dev`, `typecheck`, `lint`, `test`, `test:watch`, `test:coverage`).
- [x] Dependencies declared: `@papia/text-core@workspace:*`, `@papia/llm-core@workspace:*`, `citty@^0.2.2`, `picocolors@^1`.
- [x] DevDependencies match `llm-core` (eslint, vitest, typescript) plus `execa@^9`.
- [x] `tsconfig.json` mirrors `packages/llm-core/tsconfig.json` with `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`, `"target": "ES2022"`, output `./dist/`, source `./src/`.
- [x] `vitest.config.ts` mirrors `packages/llm-core/vitest.config.ts` with `node` env, `src/**/*.test.ts` include.
- [x] `pnpm install` from repo root succeeds and links the workspace package.

#### Verification

```bash
pnpm install && pnpm -C packages/text-cli typecheck
```

**Expected:** exit 0, no type errors (empty src is fine at this stage).

---

### T-02: `bin/papia.js` shim + minimal `cli.ts` entry

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (1h)
**Dependencies:** T-01
**Wave:** 1
**Files:** `packages/text-cli/bin/papia.js`, `packages/text-cli/src/cli.ts`

#### Description

Commit the static shebang shim. Wire a minimal `citty` `defineCommand` + `runMain` entry that supports `--version` and `--help`. This validates the build → bin → exec chain end-to-end before any commands land.

#### Acceptance Criteria

- [x] `bin/papia.js` is committed, two-line: `#!/usr/bin/env node` then `import "../dist/cli.js";`.
- [x] `src/cli.ts` defines a root command via `defineCommand({ meta: { name: "papia", version: pkg.version } })` and calls `runMain(...)`.
- [x] Subcommands are stubbed (lazy-resolvable) but not yet implemented: `lint`, `fix`, `suggest`. Each prints `"not implemented"` and sets `process.exitCode = 2`.
- [x] `pnpm -C packages/text-cli build` produces `dist/cli.js`.
- [x] `node packages/text-cli/bin/papia.js --version` prints `0.1.0` and exits 0.
- [x] `node packages/text-cli/bin/papia.js --help` prints command list including `lint`, `fix`, `suggest`.

#### Technical Notes

- Use `citty`'s `defineCommand` per the official 2026 README. `runMain` handles unhandled-rejection wiring.
- Read `package.json` `version` via `import pkg from "../package.json" with { type: "json" }` (ES2022 import attributes; matches `tsconfig.json` `module: NodeNext`).

#### Verification

```bash
pnpm -C packages/text-cli build && node packages/text-cli/bin/papia.js --version
```

**Expected:** `0.1.0`, exit 0.

---

### T-03: `Diagnostic` types

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (0.5h)
**Dependencies:** T-01
**Wave:** 1
**Files:** `packages/text-cli/src/core/diagnostic.ts`, `packages/text-cli/src/core/diagnostic.test.ts`

#### Description

Define the internal CLI `Diagnostic` type (decoupled from text-core's `RuleMatch` so reporters have a stable shape). Helper to map text-core's lint output to `Diagnostic[]`.

#### Acceptance Criteria

- [x] `Diagnostic` interface exported with fields per `plan.md` (ruleId, severity, message, filePath, line, column, endLine?, endColumn?, fix?, url?).
- [x] `ReporterSummary` interface exported with `files`, `errors`, `warnings`.
- [x] `computeSummary(diagnostics, fileCount)` exported and unit-tested.
- [x] `fromLinterMatch(match, filePath, sourceText): Diagnostic` exported and unit-tested for: error severity, warning severity, fix-present and fix-absent, stdin (filePath null) vs file (filePath set), line/column derivation from byte offset.

#### Verification

```bash
pnpm -C packages/text-cli test src/core/diagnostic.test.ts
```

**Expected:** all tests pass.

---

### T-04: `loadInput()` helper

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (0.5h)
**Dependencies:** T-01
**Wave:** 1
**Files:** `packages/text-cli/src/core/load-input.ts`, `packages/text-cli/src/core/load-input.test.ts`

#### Description

Read source text from a file path or from stdin. Returns `{ text, filePath: string | null }`.

#### Acceptance Criteria

- [x] `loadInput(file: string | undefined, stdin: NodeJS.ReadableStream): Promise<{text, filePath}>` exported.
- [x] When `file` is provided: reads via `fs.promises.readFile(file, "utf8")`. Throws when missing (caller maps to exit 2).
- [x] When `file` is undefined: drains stdin to string. Returns `filePath: null`.
- [x] Tests cover: file-present path, file-missing throws, stdin path with mock `Readable`.

#### Verification

```bash
pnpm -C packages/text-cli test src/core/load-input.test.ts
```

**Expected:** all tests pass.

---

### T-05: Reporters (`TextReporter` + `JsonReporter`)

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** M (2h)
**Dependencies:** T-01, T-03
**Wave:** 1
**Files:** `packages/text-cli/src/reporters/index.ts`, `packages/text-cli/src/reporters/text.ts`, `packages/text-cli/src/reporters/json.ts`, `packages/text-cli/src/reporters/{text,json}.test.ts`

#### Description

Implement the Reporter pattern. `TextReporter` emits eslint-style `path:line:col severity rule message` (with picocolors when `process.stdout.isTTY`). `JsonReporter` emits `{ diagnostics: [], summary: {} }`.

#### Acceptance Criteria

- [x] `Reporter` interface: `format(diagnostics, summary): string`.
- [x] `createReporter(name: "pretty" | "json"): Reporter` exported.
- [x] `TextReporter` snapshot tests cover: zero diagnostics, one error, mix of error+warning, stdin (filePath null) shown as `<stdin>`, color disabled when `isTTY === false`.
- [x] `JsonReporter` snapshot tests cover: empty (zero diagnostics), one diagnostic, summary counts, stable key ordering (object spread vs explicit key list).
- [x] Both reporters are pure functions (no I/O) — accept all data via parameters, return string.

#### Technical Notes

- Color toggle: `const c = useColor ? picocolors : passthrough`. `passthrough` returns input unchanged for each method.
- `TextReporter` summary line: `\n✖ N error(s), M warning(s)` (no color when disabled).

#### Verification

```bash
pnpm -C packages/text-cli test src/reporters
```

**Expected:** all tests pass; snapshots stable.

---

### T-06: `exit.ts` + `runtime.ts` skeleton

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (1h)
**Dependencies:** T-01, T-03
**Wave:** 1
**Files:** `packages/text-cli/src/exit.ts`, `packages/text-cli/src/runtime.ts`, `packages/text-cli/src/runtime.test.ts`

#### Description

Define exit-code constants and the in-process `runCli(argv, io)` entry that command tests call. The runtime delegates to citty internally but exposes a testable surface.

#### Acceptance Criteria

- [x] `exit.ts` exports `EXIT.OK = 0`, `EXIT.VIOLATIONS = 1`, `EXIT.ERROR = 2`, plus `setExit(code: number)` that does `process.exitCode = code` (never `process.exit`).
- [x] `runtime.ts` exports `runCli(argv: string[], io?: IO): Promise<number>` where `IO = { stdin?: Readable; stdout?: Writable; stderr?: Writable }`. Defaults to process streams.
- [x] `runCli` returns the exit code (does NOT call `process.exit`); production entry sets `process.exitCode` based on the return value.
- [x] One round-trip test: `runCli(["--version"])` returns 0 and writes version to stdout buffer.

#### Technical Notes

- citty exports `runCommand` for programmatic invocation. Use it inside `runCli` so tests don't trigger `runMain`'s process-level wiring.

#### Verification

```bash
pnpm -C packages/text-cli test src/runtime.test.ts
```

**Expected:** all tests pass.

---

## Wave 2 — Core Commands (lint + fix)

### T-07: `papia lint` command

**Status:** COMPLETED
**Type:** feature
**Priority:** P0
**Effort:** M (1.5h)
**Dependencies:** T-03, T-04, T-05, T-06
**Wave:** 2
**Files:** `packages/text-cli/src/commands/lint.ts`, `packages/text-cli/src/commands/lint.test.ts`

#### Description

Implement `papia lint [file] [--reporter pretty|json]`. Pulls source via `loadInput`, runs `ALUPECLinter.lint()` from `@papia/text-core`, maps to `Diagnostic[]`, formats via reporter, sets exit code.

#### Acceptance Criteria

- [x] Reads source from file path or stdin.
- [x] Default `--reporter` is `pretty`. `--reporter json` selects JsonReporter.
- [x] Diagnostics written to stdout. Errors (file missing, etc.) written to stderr.
- [x] Exit 0 when no violations; exit 1 when one or more violations; exit 2 on runtime error.
- [x] In-process tests via `runCli` cover: clean text → exit 0; text with `ç` → exit 1 with diagnostic mentioning the rule; missing file → exit 2; `--reporter json` produces JSON parseable by `JSON.parse`.

#### Technical Notes

- ALUPECLinter API: `createLinter()` then `linter.lint(text)` returns `RuleMatch[]`. Use `fromLinterMatch` from T-03 to map.
- Don't invent a new way to derive line/column — use the offset → line/column algorithm in `text-core` if exposed; otherwise implement a simple `for` loop counting `\n` to `offset`.

#### Verification

```bash
echo "Esta palavra tem ç." | node packages/text-cli/bin/papia.js lint
```

**Expected:** stdout shows diagnostic; exit 1.

---

### T-08: `papia fix` command

**Status:** COMPLETED
**Type:** feature
**Priority:** P0
**Effort:** M (1.5h)
**Dependencies:** T-07
**Wave:** 2
**Files:** `packages/text-cli/src/commands/fix.ts`, `packages/text-cli/src/commands/fix.test.ts`

#### Description

Implement `papia fix [file] [--reporter pretty|json] [--write]`. Lint, apply auto-fixable fixes, write corrected text to stdout (default) or back to the file (`--write`). Reject `--write` with stdin.

#### Acceptance Criteria

- [x] Reads source from file or stdin.
- [x] When violations have `fix`, applies all auto-fixes (right-to-left to preserve offsets) and writes the corrected text.
- [x] Default output: corrected text to stdout. `--write` requires file argument and rewrites the file in place.
- [x] `--write` with stdin → exit 2 with stderr message: `"--write requires a file path argument; cannot --write to stdin"`.
- [x] Idempotent: running `papia fix` twice on the same input produces byte-identical output the second time.
- [x] Exit 0 after successful pass even if no fixes were applied; exit 1 if unfixable violations remain after the auto-fix pass; exit 2 on error.
- [x] In-process tests cover: clean → unchanged stdout, exit 0; fixable violation → corrected stdout, exit 0; `--write` with file → file rewritten on disk; `--write` with stdin → exit 2; idempotence.

#### Technical Notes

- Apply fixes by sorting `Diagnostic[]` with `fix` by `range[0]` descending and splicing into source. This preserves indices.
- After applying fixes, re-lint the new source to compute the "unfixable remaining" count for the exit code decision.

#### Verification

```bash
echo "Esta palavra tem ç." | node packages/text-cli/bin/papia.js fix
```

**Expected:** stdout shows corrected text; exit 0.

---

## Wave 3 — Config + AI

### T-09: Config walk-up + `resolveApiKey` bridge

**Status:** COMPLETED
**Type:** feature
**Priority:** P0
**Effort:** M (1.5h)
**Dependencies:** T-03
**Wave:** 3
**Files:** `packages/text-cli/src/config/walk-up.ts`, `packages/text-cli/src/config/load.ts`, `packages/text-cli/src/config/{walk-up,load}.test.ts`

#### Description

Walk-up discovery of `papia.config.json` from cwd to filesystem root. Parse via `parsePapiaConfig` (re-exported from `@papia/text-core`). Bridge to `resolveApiKey` with `{getEnv: k => process.env[k]}`.

#### Acceptance Criteria

- [x] `findConfigUp(startDir)` returns absolute config path or `null`. ~8 LOC, no deps.
- [x] `loadConfig({ explicit, cwd }): Promise<{ config, apiKey, source }>` — `explicit` is `--config <path>` override; `cwd` defaults to `process.cwd()`.
- [x] Missing file at explicit path → throw with clear message (caller maps to exit 2).
- [x] Invalid JSON → throw with parse error + line.
- [x] Schema-failed config → throw with Zod error message.
- [x] No config + no env var + missing keychain provider → `apiKey` is `undefined`. Caller (`suggest`) handles the missing-key case with exit 2.
- [x] Tests cover: walk-up finds config two directories up; explicit path; missing path; bad JSON; bad schema; env-var resolution; literal-in-config resolution.

#### Technical Notes

- Walk-up:
  ```ts
  export function findConfigUp(start: string): string | null {
    let dir = path.resolve(start);
    while (true) {
      const candidate = path.join(dir, "papia.config.json");
      if (fs.existsSync(candidate)) return candidate;
      const parent = path.dirname(dir);
      if (parent === dir) return null;
      dir = parent;
    }
  }
  ```
- `resolveApiKey` is async; await it.

#### Verification

```bash
pnpm -C packages/text-cli test src/config
```

**Expected:** all tests pass.

---

### T-10: `papia suggest` command

**Status:** COMPLETED
**Type:** feature
**Priority:** P0
**Effort:** M (1.5h)
**Dependencies:** T-09, T-07
**Wave:** 3
**Files:** `packages/text-cli/src/commands/suggest.ts`, `packages/text-cli/src/commands/suggest.test.ts`

#### Description

Implement `papia suggest [file] [--reporter pretty|json]`. Run lint to find violations, call `@papia/llm-core` `suggest()` with the resolved API key, surface AI suggestions inline with each diagnostic.

#### Acceptance Criteria

- [x] Loads config + API key via `loadConfig`.
- [x] If API key cannot be resolved → exit 2 with stderr message naming the env var (`GOOGLE_GENERATIVE_AI_API_KEY` for Gemini default) and pointing to `papia.config.json` example.
- [x] Calls `suggest(opts)` from `@papia/llm-core` with resolved API key + provider + model defaults.
- [x] Pretty output: each diagnostic followed by an `→ Suggestion:` line with the AI suggestion.
- [x] JSON output: each diagnostic gains an optional `aiSuggestion?: string` field; JSON shape stable.
- [x] In-process tests mock `@papia/llm-core` `suggest` (don't make real network calls). Tests cover: API-key present → suggestion appears inline; API-key absent → exit 2; mocked LLM error → exit 2 with clear message.
- [x] Tests do NOT make real network calls (no live LLM in unit suite).

#### Technical Notes

- Mock via `vi.mock("@papia/llm-core", () => ({ suggest: vi.fn().mockResolvedValue([...]) }))`.
- Match the existing model name (`gemini-2.5-flash`) — don't hardcode a different one.

#### Verification

```bash
pnpm -C packages/text-cli test src/commands/suggest.test.ts
```

**Expected:** all tests pass; no real LLM calls in test logs.

---

## Wave 4 — Wiring + Verification

### T-11: `lefthook.yml` updates

**Status:** COMPLETED
**Type:** task
**Priority:** P1
**Effort:** S (0.5h)
**Dependencies:** T-08, T-10
**Wave:** 4
**Files:** `lefthook.yml`

#### Description

Add `typecheck-text-cli` to the pre-push group (mirroring `typecheck-llm-core`). Extend the pre-commit `eslint` glob to cover `packages/text-cli/src/**/*.ts`.

#### Acceptance Criteria

- [x] `lefthook.yml` pre-push includes `typecheck-text-cli` with `glob: "packages/text-cli/**/*.ts"` and `run: pnpm -C packages/text-cli typecheck`.
- [x] Pre-commit `eslint` step's glob covers `packages/text-cli/src/**/*.ts` (extend existing matcher rather than duplicate).
- [x] `pnpm git add packages/text-cli/src/foo.ts && git status` then commit triggers eslint on the new path (verify locally).

#### Verification

```bash
grep -A2 "typecheck-text-cli" lefthook.yml
```

**Expected:** non-empty match showing the new hook stanza.

---

### T-12: README.md

**Status:** COMPLETED
**Type:** docs
**Priority:** P1
**Effort:** S (1h)
**Dependencies:** T-08, T-10
**Wave:** 4
**Files:** `packages/text-cli/README.md`

#### Description

Write the package README with usage examples, exit-code reference, config section, and limitations.

#### Acceptance Criteria

- [x] Sections: Install, Commands (lint/fix/suggest with examples), Configuration (`papia.config.json` shape, env-var precedence), Exit Codes, Limitations (no filesystem sidecar in v0.1.0), Roadmap (link to ADR-0012).
- [x] At least one example each for: lint with file arg, lint with stdin, lint --reporter json, fix to stdout, fix --write, suggest with env-var key.
- [x] CLI `--help` output mirrors README command list.
- [x] Lints clean (markdownlint if present, otherwise pass eslint markdown plugin if configured).

#### Verification

```bash
test -f packages/text-cli/README.md && wc -l packages/text-cli/README.md
```

**Expected:** file exists, ≥ 80 lines.

---

### T-13: Subprocess smoke tests (Layer B)

**Status:** COMPLETED
**Type:** test
**Priority:** P1
**Effort:** S (1h)
**Dependencies:** T-02, T-07
**Wave:** 4
**Files:** `packages/text-cli/src/__smoke__/cli.smoke.test.ts`, `packages/text-cli/vitest.config.ts` (coverage exclusion)

#### Description

Two subprocess smoke tests verifying the bin shim and end-to-end execution of the built artifact. Spawn `node bin/papia.js` via `execa`. Excluded from coverage.

#### Acceptance Criteria

- [x] `cli.smoke.test.ts` runs `pnpm build` once (in `beforeAll` if not already built) then spawns subprocess.
- [x] Test 1: `node bin/papia.js --version` → exit 0, stdout contains `0.1.0`.
- [x] Test 2: pipe `"Esta palavra tem ç."` to `node bin/papia.js lint` → exit 1, stdout contains `cedilla` or equivalent rule id.
- [x] `vitest.config.ts` excludes `src/__smoke__/**` from coverage thresholds.
- [x] Smoke tests do not run in `test:watch` by default (use a separate include path or `test:smoke` script if vitest config supports it; otherwise tag with describe.skip when env-flag absent).

#### Technical Notes

- Use `execa(node, ['bin/papia.js', '--version'], { cwd: packageRoot })`.
- For piping stdin, `execa('node', [...], { input: 'Esta palavra tem ç.' })`.

#### Verification

```bash
pnpm -C packages/text-cli build && pnpm -C packages/text-cli test src/__smoke__
```

**Expected:** both smoke tests pass.

---

### T-14: Repo-root verification gate

**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S (0.5h)
**Dependencies:** T-11, T-12, T-13
**Wave:** 4
**Files:** none (verification only)

#### Description

Final verification that the new package is integrated cleanly. No code changes — just running gates and recording confessions.

#### Acceptance Criteria

- [x] `pnpm install` from repo root succeeds.
- [x] `pnpm lint` from repo root passes (covers the new package).
- [x] `pnpm test` from repo root passes (covers the new package's vitest suite).
- [x] `pnpm build:core` and `pnpm -C packages/text-cli build` produce dist artifacts.
- [x] `pnpm exec papia --version` from repo root prints `0.1.0`.
- [x] `pnpm exec papia lint <some-fixture>` from repo root works against a real ALUPEC violation fixture.
- [x] No new lefthook violations on the new tree.

#### Verification

```bash
pnpm install && pnpm lint && pnpm test && pnpm exec papia --version
```

**Expected:** all four steps succeed; `--version` prints `0.1.0`.

---

## Testing Strategy Note

Per `plan.md`, every task includes its own colocated `*.test.ts` (in-process Vitest). T-13 adds the dedicated subprocess smoke layer. **No separate testing wave is required** — testing is interleaved through W1–W4.

---

## Out of Scope (Deferred)

| Item                                                            | Reason                                                                     | Where it lands                                  |
| --------------------------------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------- |
| Filesystem-backed `.papia.json` sidecar writes                  | Pure-stateless v1 contract per spec.md FR-001..FR-007                      | ADR-0012 P1 + Q6 sidecar schema                 |
| OS keychain bridging                                            | `getKeychain` bridge requires `keytar` native binary; not justified for v1 | Future spec when project-level use case demands |
| Multi-file / folder / watch mode                                | Single-file scope keeps v1 small                                           | ADR-0012 P2                                     |
| Glossary management commands (`papia glossary list/add/remove`) | Project-level glossary is P4 territory                                     | ADR-0012 P4                                     |
| LSP, format conversion, project-wide reports                    | Out of P1.5 scope                                                          | ADR-0012 P3                                     |
| npm publish + `text-cli-v0.1.0` tag                             | Release ceremony separate from build                                       | Follow-up, after Phase 5 sign-off               |
