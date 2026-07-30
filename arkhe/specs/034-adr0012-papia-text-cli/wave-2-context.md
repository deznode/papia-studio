# Wave 2 Context — Spec 034 (papia text-cli)

**Wave:** 2 — Core Commands (`lint` + `fix`)
**Status:** Implementation complete; production binary verified end-to-end
**Branch:** `feat/text-cli-spec-034`
**Date:** 2026-05-05

---

## Feature Summary

Replace Wave 1's `notImplemented` stubs for `lint` and `fix` with real subcommands wired into `@papia/text-core`'s `ALUPECLinter`. `papia lint` flags ALUPEC orthography violations; `papia fix` applies auto-fixable annotations and writes corrected text. Both support file or stdin input; `lint` supports `--reporter pretty|json`; `fix` supports `--write` (rewrites file in place; rejected with stdin).

## Architecture Overview

Per `plan.md` (Approach A — citty + reporter pattern + io plumbing via factory closure):

- **`src/io.ts`** (new) — `IO`/`ResolvedIO` interfaces + `resolveIo(io)` filling in process-stream defaults.
- **`src/runtime.ts`** (rewritten) — calls `buildMain(streams)` per invocation so subcommand handlers close over the caller-provided streams. The `--version` short-circuit and runtime catch-block now also write to `streams.stdout`/`streams.stderr` (was `process.stdout`/`process.stderr`).
- **`src/command.ts`** (rewritten) — `buildMain(io)` factory replaces the static `main`. Subcommands `lint`/`fix` receive `io` via closure; `suggest` remains a `notImplemented` stub for Wave 3. A default `main = buildMain()` is exported so `cli.ts` keeps `runMain(main)` unchanged.
- **`src/commands/lint.ts`** — `lintCommand(io)` returns a citty `defineCommand` that loads input, runs `ALUPECLinter` with `ALL_ALUPEC_RULES`, maps `Annotation[]` → `Diagnostic[]` via `fromLinterMatch`, formats via `createReporter(name)`, and exits 0/1/2.
- **`src/commands/fix.ts`** — `fixCommand(io)` applies fixes right-to-left via `linter.applyFix(text, annotation)` (canonical text-core API, no-op on unfixable annotations), re-lints to count remaining violations, writes to file (`--write`) or stdout. `--write` with stdin → exit 2 with explicit message.
- **`src/runtime.test.ts`** (updated) — pivoted obsolete `lint`/`fix` stub tests to use the still-stubbed `suggest` subcommand.

## Completed Tasks

| ID   | Title                        | Files                                                                             | Tests                         |
| ---- | ---------------------------- | --------------------------------------------------------------------------------- | ----------------------------- |
| T-07 | `papia lint` command + tests | `src/commands/lint.{ts,test.ts}`, `src/io.ts`, `src/runtime.ts`, `src/command.ts` | 6 lint + 5 runtime tests pass |
| T-08 | `papia fix` command + tests  | `src/commands/fix.{ts,test.ts}`                                                   | 6 fix tests pass              |

**Wave 2 totals:** text-cli now has 7 test files, 48 tests passing (was 35 in Wave 1). 4 new source files (io.ts, commands/lint.ts, commands/fix.ts) + 3 modified (command.ts, runtime.ts, runtime.test.ts). Production binary verified end-to-end on real ALUPEC violations (`echo "Esta palavra tem ç." | node bin/papia.js lint` → exit 1 with `ALUPEC_CHAR_CEDILLA` diagnostic; `... | papia fix` → `Esta palavra tem s.` exit 0).

## Quality Gate Results (fresh evidence)

1. **Task completion** — PASS. tasks.md Status fields updated for T-07/T-08 to COMPLETED; summary table reflects same.
2. **File evidence** — PASS. `git status --short` shows expected text-cli changes (3 modified, 2 new path roots: `src/commands/`, `src/io.ts`) plus the cross-package NodeNext migration documented below.
3. **Tests green** — PASS. `pnpm -C packages/text-cli test`: `Test Files 7 passed (7) | Tests 48 passed (48)`. Repo-root `pnpm test` covers all 1064 TS tests + 19 pytest = 1083 green.
4. **No placeholders** — PASS. `grep -rn "TODO\|FIXME\|NotImplementedError\|XXX" packages/text-cli/src packages/text-cli/bin` → no matches.
5. **Acceptance criteria** — PASS (per-task notes below).
6. **Confessions recorded** — see this file.

### Acceptance criteria evidence (selected)

#### T-07 (`papia lint`)

- File path read: `lint.test.ts: "exits 0 for clean text from a file"` (`runCli(["lint", cleanPath], …)` → exit 0).
- Stdin read: `lint.test.ts: "reads from stdin when no file argument is given"` (stdin Readable.from with `ç` → exit 1, output contains `<stdin>` for filePath).
- `--reporter json`: `lint.test.ts: "emits parseable JSON…"` (parses output, asserts `diagnostics`/`summary` shape, `ruleId: "ALUPEC_CHAR_CEDILLA"`).
- Exit 0 on clean: `"emits empty JSON diagnostics array for clean input"` and the file-clean test above.
- Exit 1 on violations: `"exits 1 and reports the rule for a cedilla violation"`.
- Exit 2 on missing file: `"exits 2 with a stderr message when the file is missing"` (asserts `papia lint:` prefix in stderr, empty stdout).

#### T-08 (`papia fix`)

- File path read + clean → unchanged stdout, exit 0: `fix.test.ts: "emits unchanged stdout and exits 0 for clean input"`.
- Fixable → corrected stdout, exit 0, file unchanged on disk: `"applies cedilla autofix and exits 0 by default"` (asserts disk-content unchanged).
- `--write` rewrites file in place: `"rewrites the file in place with --write"` (asserts `readFile(fixablePath)` returns corrected text, stdout empty).
- `--write` with stdin → exit 2 with explicit message: `"exits 2 with a clear stderr message when --write is passed with stdin"` (asserts message contains `--write requires a file path`).
- Stdin read: `"reads from stdin and writes corrected text to stdout"`.
- Idempotence: `"is idempotent: running twice produces byte-identical output"` (feeds first run's output as second run's stdin).

#### Production smoke (FR-006 — "After build, `node packages/text-cli/dist/cli.js lint README.md` runs without crash")

Captured 2026-05-05 09:54:

```
$ node packages/text-cli/bin/papia.js --version
0.1.0
exit=0

$ echo "Esta palavra tem ç." | node packages/text-cli/bin/papia.js lint
<stdin>:1:18  error  ALUPEC_CHAR_CEDILLA  Use 's' instead of 'ç' in ALUPEC

✖ 1 error(s), 0 warning(s)
exit=1

$ echo "Esta palavra tem ç." | node packages/text-cli/bin/papia.js fix
Esta palavra tem s.
exit=0
```

---

## Confessions — Wave 2

### T-07: `papia lint` command

- **Shortcuts**: `--reporter` accepts any string but only `"json"` is recognized; anything else (including bogus values) silently coerces to `"pretty"`. citty's basic `type: "string"` doesn't natively enum-validate. Acceptable for v0.1.0 — explicit validation can land if a misspelling-leads-to-wrong-format issue arises.
- **Assumptions**: Treats `summary.errors > 0` (not `errors + warnings`) as the violation predicate for exit 1. Matches eslint/biome convention; spec.md FR-001 says "exit 1 when one or more violations" without disambiguating, but ALUPEC's bundled rules are all `severity: error` so practical difference is zero. Future warning-severity rules may want a `--max-warnings` flag.
- **Uncertainties**: TextReporter color detection is `process.stdout.isTTY`-driven; in test environments this evaluates to `undefined`/false so output is deterministic without an explicit `--no-color` toggle.
- **Deviations**: Architectural — `command.ts` no longer exports a static `main`; instead it exports `buildMain(io)` factory + a default `main = buildMain()` for `cli.ts`. The default `main` keeps the production entry path identical (`runMain(main)` works unchanged), while `runtime.ts` builds a fresh root command per invocation so io closes over caller-provided streams. Wave 1's heads-up explicitly called this out; this is the literal implementation.

### T-08: `papia fix` command

- **Shortcuts**: Skipped `--reporter` flag (plan.md/tasks.md mention it for fix, but spec.md FR-002 doesn't require it; fix's primary output is corrected text, not diagnostics — a JSON-mode summary would be feature creep). If a downstream CI use case wants structured fix output, easy to add later.
- **Assumptions**: Idempotence holds because (a) `linter.applyFix` is a no-op when `data.expected` is missing or text doesn't match `data.found`, (b) right-to-left application preserves offsets within a single pass, (c) re-linting fixed text yields zero new fixable annotations for the rules ALUPEC currently ships. Edge case: if a future rule's "fix" output itself triggers a different rule, idempotence could break — out of scope for v0.1.0.
- **Uncertainties**: Concurrent overlapping fixes (two annotations with identical `range.start` from different rules) are protected by `applyFix`'s `currentText !== annotation.data.found` guard — the second one becomes a no-op. Not exercised by tests. ALUPEC v1 rules don't overlap on starts.
- **Deviations**: Used `linter.applyFix(text, annotation)` (canonical text-core API) instead of inlining the slice/concat from the `Diagnostic.fix` shape per plan.md. Equivalent semantics, but reuses the tested text-core path.

### Wave 2 scope expansion: text-core + llm-core NodeNext migration

This was load-bearing for FR-006 and discovered mid-implementation, so it's both a confession and a major architectural action.

- **Cause**: Wave 2 introduced the first top-level `import { ALL_ALUPEC_RULES, createLinter } from "@papia/text-core"` in production code. ESM eagerly resolves all imports at module load; running `node bin/papia.js --version` (or any subcommand) crashed with `ERR_UNSUPPORTED_DIR_IMPORT: Directory import '.../text-core/dist/bundle' is not supported`.
- **Root cause**: `text-core` (and `llm-core`) used `module: "ESNext"` + `moduleResolution: "bundler"`, which let `tsc` emit extensionless directory imports like `from './bundle'`. Bundlers (Next.js webpack for skrebe-web; esbuild for vscode-papia) tolerate this; Node's strict ESM resolver rejects it.
- **Action taken (with user approval after research brief)**:
  1. Flipped `packages/text-core/tsconfig.json` and `packages/llm-core/tsconfig.json` to `module: "NodeNext"` + `moduleResolution: "NodeNext"`.
  2. Authored a one-shot codemod (`/tmp/add-js-extensions.mjs`) that walks `src/` and rewrites relative imports to add `.js` (for files) or `/index.js` (for directories with `index.ts`). Result: 175 imports rewritten across 70 text-core files (incl. tests); 13 imports across 17 llm-core files.
  3. Patched `packages/text-core/src/alupec/wordlist.ts` to use `import wordlistData from './alupec-wordlist.json' with { type: 'json' };` (NodeNext + ES2022 import attributes are required for JSON imports).
  4. Verified all consumers green: `pnpm test:core` (474), `pnpm -C packages/llm-core test` (53), `pnpm test:web` (301), `pnpm -C packages/vscode-papia test` (188), `pnpm -C packages/text-cli test` (48). Builds: text-core, llm-core (`tsc`), skrebe-web (Next.js), vscode-papia (esbuild). `pnpm lint` from repo root: 0 errors, 18 pre-existing warnings.
  5. Verified zero residual extensionless directory imports in either dist (`grep -rE "from ['\"](\.|\.\.)/[^'\"]+['\"]" --include="*.js"` filter for missing `.js`/`.json` suffix → empty).
- **Why this had to land in Wave 2**: Without it, Wave 2's primary deliverable (a working `papia` CLI) was non-functional in production. T-13 (Wave 4 subprocess smoke) would have failed for the same reason. Deferring would have cost a re-do of T-07/T-08 verification once the migration landed.
- **Why this was net-positive**: The migration is the 2026 industry consensus (cf. cached research brief; VS Code itself migrated Dec 2024–Jan 2025; UnJS ecosystem ships this way; TypeScript docs recommend NodeNext for libraries). It unblocks any future Node-native consumer of `@papia/text-core` or `@papia/llm-core` (e.g., scripts, automation tooling, future CLIs).
- **Forward-looking cost**: future contributors writing imports in `text-core`/`llm-core` source MUST use explicit `.js` extensions. TypeScript catches violations at type-check time; an `eslint-plugin-import` extensions rule could automate on save (not added in this wave — small follow-up).
- **Codemod safety**: the codemod is regex-based with filesystem resolution checks. Idempotent (skips already-explicit suffixes). Verified post-build dist is clean. Test files were also rewritten for consistency (excluded from emit, but Vitest TS source needs to type-check correctly under NodeNext too).

---

## Wave Review Result

This is a self-orchestrated review (single agent acting as both builder and reviewer). The two stages are explicit verdicts, not separate process runs.

### Stage 1 — Spec compliance: PASS

Mapped every T-07 and T-08 acceptance criterion to a passing test (see "Acceptance criteria evidence" above). No requirements missed:

- All 9 T-07 criteria ✓
- All 8 T-08 criteria ✓ (modulo the deliberately-deferred `--reporter` for fix, recorded as a confession-deviation).
- FR-006 "After build, `node packages/text-cli/dist/cli.js lint README.md` runs without crash" ✓ (production smoke captured above).

The Wave 2 scope expansion (NodeNext migration) is consistent with FR-006; without it, FR-006 fails and Wave 2 cannot ship. It is recorded as a confession not a hidden change.

### Stage 2 — Code quality: PASS with one Important finding, addressed inline

**Finding addressed:**

- **runtime.ts: error path's stderr output now uses `streams.stderr`, not `process.stderr` (consistency).** Wave 1's review heads-up only mentioned that command handlers should receive io directly; the runtime's catch-block was using `process.stderr` directly. Wave 2 plumbed io throughout for symmetry: `--version` short-circuit and the catch-block both now write through `streams.stdout` / `streams.stderr`. This means tests can capture without `vi.spyOn(process.stdout)`. The existing runtime tests that still use spies (`returns 2 when invoking the suggest stub`, etc.) keep working because the suggest stub itself writes to `process.stderr` directly. Tests that exercise io plumbing (`plumbs io.stdout to subcommand handlers (lint with empty stdin)`) verify the new path.

**Code quality observations (no fix required):**

- All new files have clear single-purpose modules (`io.ts` is 21 lines).
- No dead code: every export is consumed; every test has a reason to exist.
- TypeScript strict (`noUncheckedIndexedAccess: true`) — explicit `Annotation` type imports were needed in `lint.ts`/`fix.ts` due to a workspace package type-resolution quirk (added with named-import + type-only). Confessed.
- Idempotence test for `fix` is a real test (feeds first output back through), not a tautology.
- `--write` rejection error message is precise per spec: `"--write requires a file path argument; cannot --write to stdin"`.
- The right-to-left fix application uses `linter.applyFix` (text-core's canonical API) rather than inline slice/concat. Reuses the existing test-covered path. Acknowledged in T-08 confession as deviating from plan.md sketch.

### Heads-up for Wave 3 (not Wave 2 issues)

- **Suggest mocking strategy:** T-10 acceptance says "Tests do NOT make real network calls (no live LLM in unit suite)." Use `vi.mock("@papia/llm-core", () => ({ suggest: vi.fn().mockResolvedValue([…]) }))` consistent with plan.md technical notes.
- **Config walk-up edge cases:** T-09 should handle the case where `papia.config.json` is found at the filesystem root but the user lacks read permission. Walk-up should NOT silently skip; return a clear error.
- **API key resolution failure mode:** when `apiKey` is undefined, `suggest` exits 2 and stderr names the env var (`GOOGLE_GENERATIVE_AI_API_KEY` for Gemini default) per FR-003 acceptance. Pretty error is part of UX, not just exit code.
- **Now that text-core+llm-core are NodeNext:** any new file added under those packages MUST use explicit `.js` extensions in relative imports. Type-check will catch violations.

---

## Next Wave: Wave 3 — Config + AI

| ID   | Title                                                        | Effort   | Dependencies | Files                                    |
| ---- | ------------------------------------------------------------ | -------- | ------------ | ---------------------------------------- |
| T-09 | Config walk-up + `parsePapiaConfig` + `resolveApiKey` bridge | M (1.5h) | T-03         | `src/config/{walk-up,load}.{ts,test.ts}` |
| T-10 | `papia suggest` command + tests (LLM mocked)                 | M (1.5h) | T-09, T-07   | `src/commands/suggest.{ts,test.ts}`      |

Wave 3 will replace the `notImplemented("suggest")` stub in `command.ts` with a real `suggestCommand(io)` that loads config, resolves the API key, runs `lint`, then calls `@papia/llm-core` `suggest()` to produce inline AI suggestions for diagnostics.

## Git State

- **Branch:** `feat/text-cli-spec-034`
- **Last commit:** `afe1467` (Wave 1 commit; Wave 2 commit pending after review approval)
- **Diff stat (vs. Wave 1 commit):**
  - text-cli: 5 modified, 2 new path roots (`src/commands/`, `src/io.ts`)
  - text-core: 59 modified (NodeNext migration)
  - llm-core: 7 modified (NodeNext migration)
  - tasks.md: 1 modified (Status updates + resume notes)

## Resume Instructions

```
/core:develop @arkhe/specs/034-adr0012-papia-text-cli/
```

The SDLC skill will detect Wave 2 is COMPLETED and offer Wave 3 (T-09, T-10).
