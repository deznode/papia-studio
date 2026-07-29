# `@papia/text-cli` v0.1.0 Implementation Plan

**Spec:** 034-adr0012-papia-text-cli
**Status:** In Progress (architecture approved 2026-05-05)
**Created:** 2026-05-04
**ADR:** [ADR-0012](../../../docs/adr/0012-ide-first-platform-architecture.md) — IDE-First Platform Architecture, P1.5
**Architecture decision:** Approach A — `citty` + reporter pattern + static `bin/papia.js` shim

---

## Selected Approach: Approach A — `citty` + reporter pattern

**Why this over alternatives:**

- **Reuse over rewrite.** Picks Node/TS over Go/Rust because `@papia/text-core` (ALUPEC rules, tokenizer, glossary, dictionary, TM lookup, eval) and `@papia/llm-core` (Gemini provider, suggest, prompt builders) already hold the load-bearing logic in TypeScript. A Go/Rust port would fork those packages — the perf gain is not load-bearing for ALUPEC linting on small markdown inputs. (See spec.md for full pros/cons.)
- **`citty`** (UnJS, ~4KB, zero runtime deps, built on native `node:util.parseArgs`) over `cac` (Vite ecosystem, similar size but weaker per-command type inference) and over hand-rolled (~80 LOC of plumbing for marginal dep savings). Per 2026 research, `citty` is the live recommendation for small-to-medium TypeScript ESM CLIs.
- **JSON-as-canonical with Reporter pattern** mirrors how Biome and oxlint structure output in 2025–2026 — one internal `Diagnostic[]` type, swappable serializers (`TextReporter`, `JsonReporter`).
- **Static `bin/papia.js` shim** (committed, not generated) preserves the shebang under `tsc`-only builds. Mirrors prettier's `bin/prettier.cjs` pattern. Avoids `esbuild`/`tsup` complexity.

---

## Architecture

### Package layout

```
packages/text-cli/
├── package.json            # name "@papia/text-cli", "type": "module", bin: { papia: "./bin/papia.js" }
├── tsconfig.json           # mirrors packages/llm-core/tsconfig.json (ES2022 + NodeNext)
├── vitest.config.ts        # mirrors packages/llm-core/vitest.config.ts
├── README.md               # usage + examples + exit-code reference
├── bin/
│   └── papia.js            # committed shebang shim: import('../dist/cli.js')
└── src/
    ├── cli.ts              # citty defineCommand + runMain entry; exports runCli(argv)
    ├── runtime.ts          # in-process runCli(argv): Promise<{exitCode}> for unit tests
    ├── commands/
    │   ├── lint.ts         # papia lint [file] [--reporter pretty|json]
    │   ├── fix.ts          # papia fix  [file] [--reporter pretty|json] [--write]
    │   └── suggest.ts      # papia suggest [file] [--reporter pretty|json]
    ├── core/
    │   ├── diagnostic.ts   # internal Diagnostic type + helpers
    │   └── load-input.ts   # readSource: file path or stdin → string
    ├── reporters/
    │   ├── index.ts        # Reporter interface + factory
    │   ├── text.ts         # TextReporter (TTY-aware via process.stdout.isTTY + picocolors)
    │   └── json.ts         # JsonReporter ({ diagnostics: [], summary: { files, errors, warnings } })
    ├── config/
    │   ├── walk-up.ts      # 8-line walk-up cwd → root for papia.config.json (no lilconfig dep)
    │   └── load.ts         # parses via parsePapiaConfig + bridges resolveApiKey({getEnv})
    └── exit.ts             # exit-code constants + setExitCode helper using process.exitCode = N
```

### Internal `Diagnostic` type (shared across reporters)

```ts
// src/core/diagnostic.ts
export interface Diagnostic {
  ruleId: string; // e.g. "alupec/forbidden-cedilla"
  severity: "error" | "warning" | "info";
  message: string;
  filePath: string | null; // null when reading from stdin
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  fix?: { text: string; range: [number, number] };
  url?: string; // docs link for rule (optional)
}

export interface ReporterSummary {
  files: number;
  errors: number;
  warnings: number;
}
```

JSON-mode output shape (closest to oxlint's flat schema):

```json
{
  "diagnostics": [ { "ruleId": "...", "severity": "...", ... } ],
  "summary": { "files": 1, "errors": 0, "warnings": 2 }
}
```

### Reporter interface

```ts
// src/reporters/index.ts
export interface Reporter {
  format(diagnostics: Diagnostic[], summary: ReporterSummary): string;
}
export function createReporter(name: "pretty" | "json"): Reporter { ... }
```

`TextReporter` emits eslint-style `path:line:col severity rule message` lines. Color via `picocolors` only when `process.stdout.isTTY` and reporter is not json. `JsonReporter` emits the JSON shape above. Both are pure functions (no I/O), simplifying snapshot tests.

### Command handlers

Each command is a thin wrapper:

```ts
// src/commands/lint.ts (sketch)
export async function runLint(args: LintArgs, io: IO): Promise<number> {
  const source = await loadInput(args.file, io.stdin);
  const linter = createLinter();
  const diagnostics = linter.lint(source.text).map(toDiagnostic);
  const summary = computeSummary(diagnostics);
  const reporter = createReporter(args.reporter ?? "pretty");
  io.stdout.write(reporter.format(diagnostics, summary));
  return summary.errors > 0 ? 1 : 0;
}
```

`io` is `{stdin, stdout, stderr}` — process streams in production, in-memory buffers in tests. This is the seam that enables in-process unit testing without subprocess spawns.

### Exit code handling

Use `process.exitCode = N`, never `process.exit(N)`. Per research, `process.exit` can truncate stdout under high write pressure; `exitCode` lets Node flush naturally. Codes:

- `0` clean (no violations)
- `1` violations present
- `2` runtime error (file not found, config schema invalid, missing API key for `suggest`, `--write` with stdin, etc.)

### Config loading + API-key resolution

1. **Walk-up discovery (8-line, zero deps):** start at `process.cwd()`, ascend parent directories looking for `papia.config.json`, stop at filesystem root. `--config <path>` overrides.
2. **Parse:** call `parsePapiaConfig()` from `@papia/text-core` (Zod-validated).
3. **Resolve API key:** call existing `resolveApiKey(config, { getEnv: k => process.env[k] })` from `@papia/text-core`. Existing precedence: `apiKey.literal` > `apiKey.envVar` > `apiKey.keychain` (skipped — no `getKeychain` bridge in v1) > provider default env (`GOOGLE_GENERATIVE_AI_API_KEY` for Gemini).

### Build + bin

- `pnpm -C packages/text-cli build` → `tsc` → `dist/*.js`
- `bin/papia.js` (committed):
  ```js
  #!/usr/bin/env node
  import "../dist/cli.js";
  ```
- `package.json`:
  ```json
  {
    "type": "module",
    "bin": { "papia": "./bin/papia.js" },
    "files": ["dist", "bin", "README.md"]
  }
  ```
- npm/pnpm sets the executable bit automatically for declared `bin` entries on install. For local dev convenience, `prepack` script runs `tsc`.

### Testing strategy (two layers)

**Layer A — in-process unit tests (Vitest, dominant):**

- `runCli(argv: string[], io: IO): Promise<number>` exported from `src/runtime.ts`
- Tests construct in-memory `{stdin, stdout, stderr}` buffers, call `runCli(["lint", "foo.md"], io)`, assert exit code and buffer contents
- Snapshot tests for reporter output via `toMatchSnapshot()`
- Coverage works normally (no subprocess gap)

**Layer B — subprocess smoke tests (1–2 only):**

- `execa` spawns `node bin/papia.js --version` and `node bin/papia.js lint <fixture>`
- Asserts shebang resolves, bin entry works against the built artifact
- Excluded from coverage thresholds

This mirrors Biome's CLI test architecture (`run_cli(MemoryFileSystem, BufferConsole, args)`).

### Lefthook + CI integration

- `lefthook.yml` pre-push: add `typecheck-text-cli` glob mirroring `typecheck-llm-core`
- `lefthook.yml` pre-commit: extend `eslint` glob to cover `packages/text-cli/src/**/*.ts`
- `.github/workflows/ci.yml`: no edit needed — repo-wide `pnpm lint` + `pnpm test` already pick up new workspace packages. Verify in Phase 4.

---

## Implementation Phases

| Phase                       | Scope                                                                                        | Hours |
| --------------------------- | -------------------------------------------------------------------------------------------- | ----- |
| W1 — Scaffolding            | Package skeleton, tsconfig, vitest config, citty hello-world dispatch, bin shim, build green | 1.5h  |
| W2 — Reporters + Diagnostic | `Diagnostic` type, `TextReporter`, `JsonReporter`, snapshot tests                            | 1.5h  |
| W3 — `lint` command         | Command handler + tests (in-process) wiring `ALUPECLinter` from `text-core`                  | 1.5h  |
| W4 — `fix` command          | Command handler + tests, `--write` rejection on stdin, idempotence test                      | 1.5h  |
| W5 — Config loader          | Walk-up discovery, `--config` override, `resolveApiKey` bridge, error messages               | 1.5h  |
| W6 — `suggest` command      | Command handler wiring `@papia/llm-core` `suggest()`, mocked LLM in unit tests               | 1.5h  |
| W7 — README + lefthook + CI | README with usage examples, lefthook hooks added, repo-root lint/test green                  | 1.5h  |
| W8 — Smoke + release        | Subprocess smoke tests (Layer B), build verification, `pnpm exec papia` works from repo root | 1h    |

**Total: ~11h** (slight overshoot of 8–10h estimate to absorb the reporter pattern indirection — research-validated cost).

Release ceremony (own scoped tag `text-cli-v0.1.0`) is a separate follow-up, not counted here.

---

## Reuse References

| Asset                                                          | File path                                                      | Used by          |
| -------------------------------------------------------------- | -------------------------------------------------------------- | ---------------- |
| `ALUPECLinter`, `createLinter()`                               | `packages/text-core/src/index.ts`                              | `lint`, `fix`    |
| Auto-fix annotation flow + `applyFix()`                        | `packages/text-core/src/...` (annotations module)              | `fix`            |
| `parsePapiaConfig`, `resolveApiKey`, `DEFAULT_API_KEY_ENV_VAR` | `packages/text-core/src/config/{schema,resolve}.ts`            | `config/load.ts` |
| `suggest`, `createGeminiProvider`, `parseSuggestions`          | `packages/llm-core/src/index.ts`                               | `suggest`        |
| Package + tsconfig + vitest templates                          | `packages/llm-core/{package,tsconfig,vitest.config}.{json,ts}` | scaffolding      |

---

## Files to create / modify

### New files (~16)

| File                                                    | Source                                  |
| ------------------------------------------------------- | --------------------------------------- |
| `packages/text-cli/package.json`                        | new (template from llm-core)            |
| `packages/text-cli/tsconfig.json`                       | new (template from llm-core)            |
| `packages/text-cli/vitest.config.ts`                    | new (template from llm-core)            |
| `packages/text-cli/README.md`                           | new                                     |
| `packages/text-cli/bin/papia.js`                        | new (committed shim with shebang)       |
| `packages/text-cli/src/cli.ts`                          | new (citty `defineCommand` + `runMain`) |
| `packages/text-cli/src/runtime.ts`                      | new (`runCli(argv, io)` for tests)      |
| `packages/text-cli/src/commands/{lint,fix,suggest}.ts`  | new                                     |
| `packages/text-cli/src/core/{diagnostic,load-input}.ts` | new                                     |
| `packages/text-cli/src/reporters/{index,text,json}.ts`  | new                                     |
| `packages/text-cli/src/config/{walk-up,load}.ts`        | new                                     |
| `packages/text-cli/src/exit.ts`                         | new                                     |
| Tests: `*.test.ts` colocated next to each source file   | new                                     |

### Modified files (1–2)

| File                       | Change                                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lefthook.yml`             | Add `typecheck-text-cli` pre-push hook (glob `packages/text-cli/**/*.ts`); extend pre-commit `eslint` glob to cover `packages/text-cli/src/**/*.ts` |
| `pnpm-workspace.yaml`      | No edit needed — `packages/*` glob already covers it. Verify after package lands.                                                                   |
| `.github/workflows/ci.yml` | Verify (no edit expected) — repo-wide `pnpm lint` + `pnpm test` should pick up the new package automatically.                                       |

---

## Risks + Mitigations

| Risk                                                     | Mitigation                                                                                                                                                                                            |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `process.exit(N)` truncating stdout under load           | Use `process.exitCode = N` exclusively (research-confirmed pattern from oxlint)                                                                                                                       |
| `tsc` strips shebang from emit                           | Static committed `bin/papia.js` shim — never generated, always present (research-confirmed pattern from prettier)                                                                                     |
| pnpm bin linking before `dist/` exists on first install  | Static shim is always present; missing-`dist/` error surfaces only at runtime if user runs CLI before building. Document `pnpm build` step in monorepo README.                                        |
| API key absent for `suggest`                             | Exit 2 with explicit guidance: env-var name + `papia.config.json` example.                                                                                                                            |
| Subprocess tests not contributing to coverage            | Excluded from coverage thresholds (vitest config); Layer A in-process tests carry coverage                                                                                                            |
| `citty` pre-1.0 churn                                    | v0.2.2 (Apr 2026) is current; UnJS ecosystem has stable migration story. Pin minor in package.json. If breaking change later, hand-rolled `node:util.parseArgs` (~80 LOC) is the documented fallback. |
| `--write` with stdin (silently dropped writes elsewhere) | Reject explicitly with exit 2 and clear message: `"--write requires a file path argument; cannot --write to stdin"`                                                                                   |

---

## Dependencies (new to monorepo)

| Package      | Version              | Size       | Why                                                                        |
| ------------ | -------------------- | ---------- | -------------------------------------------------------------------------- |
| `citty`      | ^0.2.2               | ~4KB       | Argument parsing + dispatch, zero transitive deps                          |
| `picocolors` | ^1.x                 | ~700 bytes | TTY-aware terminal coloring, zero transitive deps                          |
| `execa`      | ^9.x (devDependency) | larger     | Subprocess smoke tests (Layer B). Dep weight is acceptable for tests-only. |

Workspace deps: `@papia/text-core@workspace:*`, `@papia/llm-core@workspace:*`.

---

## Open Questions (carried into implementation)

1. **`fix --write` exit code when no fixes were needed** — keep exit `0` (idempotent), revisit if a CI use case demands no-op signaling.
2. **`suggest` cost guard** — none in v1 (single invocation, user-bounded). Revisit if a future `--multi-file` mode lands.
3. **Distribution timing** — v0.1.0 ships own scoped tag `text-cli-v0.1.0` per `RELEASING.md` dual-track scheme. npm publish to public `@papia` scope. Schedule independent of umbrella v0.9.0.

---

## Research References

- Cached brief: `~/.claude/plugins/research/entries/node-typescript-esm-cli-architecture-2026-framework-choice-cac-vs-commander-vs-clipanion-lessons-from-biome-eslint-oxlint/` (Tier 1, expires 2026-06-04)
- Key sources: https://github.com/unjs/citty, https://github.com/biomejs/biome, https://oxc.rs/docs/guide/usage/linter/output-formats, https://webpro.nl/scraps/compiled-bin-in-typescript-monorepo, https://2ality.com/2025/02/typescript-esm-packages.html
