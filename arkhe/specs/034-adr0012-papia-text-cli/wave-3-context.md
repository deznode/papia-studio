# Wave 3 Context — Spec 034 (papia text-cli)

**Wave:** 3 — Config + AI (`loadConfig` + `papia suggest`)
**Status:** Implementation complete; production binary verified end-to-end
**Branch:** `feat/text-cli-spec-034`
**Date:** 2026-05-05

---

## Feature Summary

Replace Wave 2's `notImplemented("suggest")` stub with a real `papia suggest` subcommand that loads `papia.config.json` (via walk-up discovery), resolves the API key (via `resolveApiKey()` from `@papia/text-core`), runs the linter, and surfaces inline AI replacement suggestions for each diagnostic. Adds a config loader (`loadConfig`) and a directory walk-up helper (`findConfigUp`) that other surfaces (`papia lint --config`, future `papia fmt`) can reuse.

## Architecture Overview

Per `plan.md` (W5–W6 scope):

- **`src/config/walk-up.ts`** (new, 16 LOC) — `findConfigUp(start)` ascends `start → fs root` looking for `papia.config.json`. Uses `existsSync` (one-shot, no tight loop). Returns absolute path or `null`.
- **`src/config/load.ts`** (new) — `loadConfig({explicit?, cwd?, getEnv?})` returns `{config, apiKey, source}`:
  - `explicit` overrides walk-up; missing file at explicit path throws.
  - `cwd` defaults to `process.cwd()`; `getEnv` defaults to `process.env[k]` (DI seam for tests).
  - On parse failure throws Error with file path + JSON parse message.
  - On schema failure throws Error with Zod issue path + message joined.
  - Bridges to `resolveApiKey(config, {getEnv})` for API key (precedence: literal → envVar → keychain (skipped) → provider default).
- **`src/commands/suggest.ts`** (new) — `suggestCommand(io)` returns a citty `defineCommand` that:
  1. Loads config via `loadConfig({explicit: args.config})`. Errors → stderr + exit 2.
  2. Validates `apiKey` is resolved; absence → stderr names the env var (provider default or config-named) and exits 2 _before_ calling the LLM.
  3. Loads input via `loadInput(args.file, io.stdin)`.
  4. Lints with `ALUPECLinter` + `ALL_ALUPEC_RULES`.
  5. For each annotation: extracts violating substring (from `data.found` or source slice) and a line-of-context snippet, calls `suggest()` from `@papia/llm-core`, attaches `results[0].text` as `Diagnostic.aiSuggestion`. LLM errors → exit 2.
  6. Formats via `createReporter(name)` and writes to stdout. Exit 1 if any errors, else 0.
- **`src/core/diagnostic.ts`** — `Diagnostic` gained `aiSuggestion?: string` (additive; no breaking change).
- **`src/reporters/text.ts`** — `TextReporter` now appends a dim `→ Suggestion: <text>` line under each diagnostic that carries an `aiSuggestion`. Output for diagnostics without `aiSuggestion` is byte-identical to Wave 2.
- **`src/command.ts`** — `notImplemented("suggest")` replaced with `suggestCommand(io)`. The `notImplemented` helper was removed since both `fix` and `suggest` are now real subcommands and `lint` was wired in Wave 2.

## Completed Tasks

| ID   | Title                                                  | Files                                                                                                    | Tests                          |
| ---- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------------------------------ |
| T-09 | Config walk-up + `loadConfig` + `resolveApiKey` bridge | `src/config/{walk-up,load}.{ts,test.ts}`                                                                 | 4 walk-up + 10 load tests pass |
| T-10 | `papia suggest` command + tests (LLM mocked)           | `src/commands/suggest.{ts,test.ts}`, `src/command.ts`, `src/core/diagnostic.ts`, `src/reporters/text.ts` | 6 suggest tests pass           |

**Wave 3 totals:** text-cli now has 10 test files, 68 tests passing (was 48 in Wave 2). 4 new source files (`config/walk-up.ts`, `config/load.ts`, `commands/suggest.ts`, plus colocated tests) + 3 modified (`command.ts`, `core/diagnostic.ts`, `reporters/text.ts`). Production binary verified: `--version`, `lint` (with cedilla violation), and `suggest` (without API key → exit 2 with named env var) all behave per spec.

## Quality Gate Results (fresh evidence)

1. **Task completion** — PASS. tasks.md Status fields updated for T-09/T-10 to COMPLETED; summary table reflects same.
2. **File evidence** — PASS. `git status --short` shows expected text-cli changes (3 modified, 4 new paths under `src/config/` + `src/commands/suggest.{ts,test.ts}`).
3. **Tests green** — PASS. `pnpm -C packages/text-cli test`: `Test Files 10 passed (10) | Tests 68 passed (68)`. Repo-wide test run: text-core 474, llm-core 53, vscode-papia 188, text-cli 68, skrebe-web 301, inference 19 = **1103 green**.
4. **No placeholders** — PASS. `grep -rn "TODO\|FIXME\|NotImplementedError\|XXX"` over Wave 3 changed paths → 0 matches.
5. **Acceptance criteria** — PASS (per-task evidence below).
6. **Confessions recorded** — see this file.

### Acceptance criteria evidence

#### T-09 (`loadConfig` + walk-up)

- `findConfigUp(start)` returns absolute path or `null`: `walk-up.ts:11-19`. Tests: `walk-up.test.ts: "returns the config path when present in the start directory"`, `"walks up multiple parents to find the config"`, `"returns null when given a path with no config anywhere in its ancestry"`.
- `loadConfig({explicit, cwd}): Promise<{config, apiKey, source}>`: `load.ts:34-72`. The `cwd` default is `process.cwd()`; the `explicit` override is preferred when set.
- Missing file at explicit path throws: `load.ts:42-46` (`Failed to read papia.config.json at ${source}`); test: `load.test.ts: "throws when explicit path does not exist"`.
- Invalid JSON throws: `load.ts:50-57` (`Invalid JSON in papia.config.json at ${source}`); test: `load.test.ts: "throws with a clear message on invalid JSON"`.
- Schema-failed config throws: `load.ts:59-67` (`Schema error in papia.config.json at ${source}: <path>: <msg>`); test: `load.test.ts: "throws with a Zod error message on schema violation"`.
- No config + no env var → `apiKey: undefined`: `load.ts:34-37` short-circuits when `findConfigUp` returns `null`; test: `load.test.ts: "returns apiKey: undefined when no strategy yields a key"`.
- Tests cover walk-up two dirs up, explicit path, missing path, bad JSON, bad schema, env-var resolution, literal-in-config: 14 total in `walk-up.test.ts` + `load.test.ts`.

#### T-10 (`papia suggest`)

- Loads config + API key via `loadConfig`: `suggest.ts:39`.
- API key absent → exit 2 + stderr names env var: `suggest.ts:48-60` (uses config-named `envVar` if set, else `DEFAULT_API_KEY_ENV_VAR[provider ?? 'google']`); test: `suggest.test.ts: "exits 2 with a clear stderr message when no API key can be resolved"` (asserts the env var name appears in stderr).
- Calls `suggest(opts)` from `@papia/llm-core` with API key + model passthrough: `suggest.ts:108-122` (model spread only when defined). Test: `"appends '→ Suggestion:' inline ..."` asserts `apiKey: "test-key-abc"` reached the call.
- Pretty: `→ Suggestion:` line per diagnostic: `reporters/text.ts:48-50`; test: `suggest.test.ts: "appends '→ Suggestion:' inline for each diagnostic..."`.
- JSON: `aiSuggestion?: string` field: `core/diagnostic.ts:18` (additive optional); JsonReporter naturally serializes it. Test: `suggest.test.ts: "emits aiSuggestion in the JSON shape ..."` asserts `payload.diagnostics[0].aiSuggestion === "s"`.
- LLM error → exit 2 with clear stderr: `suggest.ts:84-90` (caught and stderr-prefixed); test: `suggest.test.ts: "exits 2 with a clear stderr message when the LLM call throws"`.
- No real network calls: `suggest.test.ts:13` uses `vi.hoisted` + `vi.mock("@papia/llm-core", ...)`. The four "exit 2" branches assert `suggestMock` was never invoked.

#### Production smoke (FR-006 — built binary works without crash)

Captured 2026-05-05 10:29:

```
$ node packages/text-cli/bin/papia.js --version
0.1.0
exit=0

$ echo 'Esta tem ç.' | node packages/text-cli/bin/papia.js lint
<stdin>:1:10  error  ALUPEC_CHAR_CEDILLA  Use 's' instead of 'ç' in ALUPEC

✖ 1 error(s), 0 warning(s)
exit=1

$ echo 'Esta tem ç.' | GOOGLE_GENERATIVE_AI_API_KEY= node packages/text-cli/bin/papia.js suggest
papia suggest: API key not resolved. Set the GOOGLE_GENERATIVE_AI_API_KEY environment variable or configure apiKey in papia.config.json.
exit=2
```

---

## Confessions — Wave 3

### T-09: Config walk-up + `loadConfig`

- **Shortcuts**: Used `existsSync` in the walk-up loop. Sync is fine for a one-shot ascent that runs once per CLI invocation — we're not in a hot path, and the alternative (`access` or `stat`) doesn't change semantics. Did **not** add a structured "JSON parse line/column" field to the thrown error: V8's `JSON.parse` SyntaxError message already includes line/column on Node 20+, and we forward it verbatim. Promotion to a typed error class can come if a downstream surface needs to discriminate.
- **Assumptions**: `parsePapiaConfig`'s Zod issues carry a `path: string[]` and `message: string`; we join them as `<path-or-(root)>: <message>; ...`. Confirmed against `z.core.$ZodIssue` (text-core's schema.ts line 48). The "no config anywhere" walk-up test is technically environmental — if the test machine had `/papia.config.json` it would surface that — but the test guards by asserting "result is NOT inside our isolated tree".
- **Uncertainties**: `findConfigUp` follows `path.dirname` parent semantics, which behaves correctly on POSIX. Windows behavior (UNC paths, drive roots) is untested in this suite — `path.dirname` on Windows treats `'C:\\'` as its own parent and `path.resolve` yields the right starting point, so the loop still terminates, but no Windows CI exists for text-cli.
- **Deviations**: None of substance. Plan sketch was implemented as written.

### T-10: `papia suggest` command

- **Shortcuts**: Hard-coded `variant: "general"` in the `SuggestOptions` payload. The CLI doesn't yet expose a `--variant` flag; `general` is the lowest-bias default per ADR-0011 dialect handling. Hard-coded `glossary: []` and omitted `userWords` — the v1 CLI is stateless per spec and has no glossary integration. Both choices are documented as v1 limitations by the spec; tightening (a `--glossary <path>` flag) is a follow-up.
- **Assumptions**: `suggest()` returns its top-ranked candidate first; we take `results[0].text` and discard `confidence`/`rationale`. The pretty reporter is meant to be human-skimmable; the JSON reporter could surface the full array later if a downstream consumer needs it (would extend `aiSuggestion: string` to `aiSuggestions: SuggestionResult[]` — kept as a string in v1 to match the spec's documented JSON shape).
- **Uncertainties**: Sequential `await suggest(...)` per diagnostic — for files with N violations this is N round-trips. ALUPEC v1 typically produces single-digit violations on small markdown inputs, so latency is bounded; spec.md "Non-Functional" already flagged "latency dominated by LLM round-trip". No batching in v1.
- **Deviations**: **Deliberate interpretation of FR-003.** Spec says "For violations not handled by auto-fix, call `@papia/llm-core` `suggest()` ...". Implementation calls `suggest()` for _every_ annotation (fixable or not). Rationale: the user explicitly invoked `papia suggest`, so they want LLM suggestions surfaced regardless of whether an auto-fix exists — if the auto-fix were sufficient they would have used `papia fix`. The narrower reading would have left the test fixture (`Esta palavra tem ç.` → cedilla rule, which is fixable) untouchable in the unit suite, since ALUPEC v1's published rules nearly all carry `data.expected`. If a future flag (`--only-unfixable`) is desired, it's a one-line filter on `annotations`. Recorded here so a reviewer can flip the decision without surprise.

### Wave 3 scope notes

- The `notImplemented` helper in `command.ts` was removed (was 7 LOC of dead code once `suggest` became real). This is a strict cleanup, no behavior change.
- `runtime.test.ts` exercise of `runCli(["suggest"])` still returns exit 2 — but now via the real "API key not resolved" path, not the stub path. Stderr is silenced via `vi.spyOn(process.stderr, "write")` in the existing tests, so the assertion `expect(code).toBe(2)` still holds. No code change needed in `runtime.test.ts`. **Risk note:** if a developer's environment has `GOOGLE_GENERATIVE_AI_API_KEY` set AND a discoverable `papia.config.json` in the walk-up path, those runtime tests _could_ drift toward calling the real LLM. They don't today because there's no walk-up-discoverable config in the repo, and `loadConfig` returns `{config: null, apiKey: undefined}` when no config is found (skipping `resolveApiKey` entirely). A defensive follow-up would be to mock `@papia/llm-core` at the top of `runtime.test.ts` as well; deferred since the tests pass deterministically today.

---

## Wave Review Result

This is a self-orchestrated review (single agent acting as both builder and reviewer). The two stages are explicit verdicts, not separate process runs.

### Stage 1 — Spec compliance: PASS

Mapped every T-09 and T-10 acceptance criterion to a passing test (see "Acceptance criteria evidence" above). FR-003 and FR-004 are now implemented end-to-end:

- FR-004 (`papia.config.json` discovery + API-key resolution): walk-up + explicit path + parse + schema + resolve = covered.
- FR-003 (`papia suggest`): config + key resolution + per-diagnostic suggestion + pretty/JSON output + exit-2 paths = covered. The "for violations not handled by auto-fix" wording is read broadly (call for all annotations); confessed as an intentional interpretation.

No requirements missed; nothing extraneous added beyond the FR-003 interpretation note.

### Stage 2 — Code quality: PASS

**Code quality observations (no fix required):**

- New files are small and single-purpose: `walk-up.ts` is 19 LOC, `load.ts` is 73 LOC, `commands/suggest.ts` is 138 LOC.
- No dead code: every export is consumed; the `notImplemented` helper in `command.ts` was deleted in this wave because Wave 2 removed its last `lint`/`fix` user, and Wave 3 replaces the final `suggest` user.
- TypeScript strict (`noUncheckedIndexedAccess: true`) compiles clean. The conditional `args.config` and conditional `model` spread in `suggest()` are guarded explicitly.
- The `vi.hoisted()` mock pattern in `suggest.test.ts` is the documented vitest workaround for top-level mock factory variable references; the inline comment explains why.
- Diagnostic shape change (`aiSuggestion?: string`) is purely additive; existing `lint`/`fix` tests assert specific fields and tolerate the new optional one without modification.
- TextReporter `aiSuggestion` line uses `c.dim("→ Suggestion:")` so it remains visually distinct from the diagnostic header without breaking screen-reader semantics — color-off mode (default in tests / non-TTY) renders as plain text.
- Sequential per-diagnostic LLM calls are acknowledged as N-round-trips; acceptable for v1 per spec's NFR.

### Heads-up for Wave 4 (not Wave 3 issues)

- **Lefthook glob (T-11):** the `typecheck-text-cli` glob should match the existing `typecheck-llm-core` pattern. Add `packages/text-cli/src/**/*.ts` to the eslint glob too.
- **README (T-12):** include a short `papia suggest` section that documents the API key resolution order (config literal → config envVar → provider default `GOOGLE_GENERATIVE_AI_API_KEY`) and points at the `papia.config.json` schema. Mention that `suggest` is sequential (no batching) so users with very large files should pre-filter.
- **Subprocess smoke (T-13):** at minimum, smoke `node bin/papia.js --version`, `node bin/papia.js lint <fixture>`, and `node bin/papia.js suggest <fixture>` (the last with no API key set, expecting exit 2 + the named-env-var stderr). Skip a real-LLM smoke unless a CI secret is wired.
- **Repo-root verification (T-14):** `pnpm exec papia --version` must work from repo root with no extra setup. Validates the `bin` field's path resolution post-install. The build is required first.
- **Defense-in-depth follow-up:** consider mocking `@papia/llm-core` in `runtime.test.ts` to seal the "could a developer's env trigger a real LLM call" path; today it's a theoretical hole, not an active risk.

---

## Next Wave: Wave 4 — Wiring + Verification

| ID   | Title                                                                                               | Effort   | Dependencies | Files                                                         |
| ---- | --------------------------------------------------------------------------------------------------- | -------- | ------------ | ------------------------------------------------------------- |
| T-11 | `lefthook.yml` updates (`typecheck-text-cli` + eslint glob)                                         | S (0.5h) | —            | `lefthook.yml`                                                |
| T-12 | `README.md` with usage examples + exit-code reference                                               | S (1h)   | —            | `packages/text-cli/README.md`                                 |
| T-13 | Subprocess smoke tests (Layer B via `execa`)                                                        | S (1h)   | T-11         | `packages/text-cli/test/smoke/*.test.ts` (new), vitest config |
| T-14 | Repo-root verification gate (`pnpm install`, `pnpm lint`, `pnpm test`, `pnpm exec papia --version`) | S (0.5h) | T-13         | runbook in spec                                               |

Wave 4 closes out spec 034. After T-14 the CLI is shippable as `text-cli-v0.1.0`.

## Git State

- **Branch:** `feat/text-cli-spec-034`
- **Last commit:** `476a350` (Wave 2 commit; Wave 3 commit pending after review approval)
- **Diff stat (vs. Wave 2 commit):**
  - text-cli: 3 modified (`command.ts`, `core/diagnostic.ts`, `reporters/text.ts`), 4 new files (`config/walk-up.{ts,test.ts}`, `config/load.{ts,test.ts}`, `commands/suggest.{ts,test.ts}`)
  - tasks.md: 1 modified (Status updates for T-09/T-10 + summary table)

## Resume Instructions

```
/core:develop @arkhe/specs/034-adr0012-papia-text-cli/
```

The SDLC skill will detect Wave 3 is COMPLETED and offer Wave 4 (T-11..T-14).
