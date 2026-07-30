# Reuse Matrix — 034-adr0012-papia-text-cli

**Generated:** 2026-05-04 (Phase 0)

---

## REUSE — use as-is

| Asset                                                                                                       | Path                                                                                  | Used for                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ALUPECLinter` class + `createLinter()` factory                                                             | `packages/text-core/src/index.ts` (re-exports from `alupec/linter.ts`)                | `lint` and `fix` commands invoke linter directly. No wrapping needed.                                                                                                                                                                            |
| `applyFix()` annotation flow + auto-fixable annotation types                                                | `packages/text-core` (annotations module)                                             | `fix` command reads diagnostics, applies all auto-fixable suggestions.                                                                                                                                                                           |
| `papiaConfigSchema`, `parsePapiaConfig`, `resolveApiKey`, `DEFAULT_API_KEY_ENV_VAR`, `PAPIA_CONFIG_VERSION` | `packages/text-core/src/config/schema.ts`, `packages/text-core/src/config/resolve.ts` | CLI's config loader walks up for `papia.config.json`, parses with Zod, and bridges `resolveApiKey({getEnv: k => process.env[k]})`. Env > config-file > keychain precedence already implemented. v1 wires only `getEnv` (no keychain bridge yet). |
| `suggest()`, `createGeminiProvider()`, `parseSuggestions()`                                                 | `packages/llm-core/src/index.ts`                                                      | `suggest` command builds `SuggestOptions`, calls `suggest(opts)`. API key already passed via opts; no env-var coupling inside llm-core.                                                                                                          |
| `buildSuggestSystemPrompt`, `buildSuggestUserPrompt`, `formatGlossary`, `formatUserWords`                   | `packages/llm-core/src/index.ts`                                                      | Available if `suggest` command needs to surface or customize prompt context. Not required for v1.                                                                                                                                                |

## ENHANCE — none for v1

(Pure-stateless v1 does not require modifying existing packages. Any text-core or llm-core enhancements would be deferred to v2 / P1 filesystem mode.)

## CREATE — new package

| Asset                                 | Path                                                         | Justification                                                                                                                                                                                             |
| ------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@papia/text-cli` package skeleton    | `packages/text-cli/`                                         | No existing CLI surface in the repo (no package has a `bin` field; no commander/yargs/cac/clipanion dependency anywhere). vscode-papia is the closest IDE-first surface but it's an extension, not a CLI. |
| CLI argument parser glue              | `packages/text-cli/src/cli.ts`                               | Repo has zero CLI-parser precedent. `cac` chosen for minimal-deps posture matching text-core/llm-core.                                                                                                    |
| Command handlers                      | `packages/text-cli/src/commands/{lint,fix,suggest}.ts`       | Thin wrappers over `text-core` and `llm-core` — no logic duplication.                                                                                                                                     |
| stdin/file input + stdout/JSON output | `packages/text-cli/src/io/`, `packages/text-cli/src/format/` | Pure-stateless contract requires explicit stdin/stdout I/O distinct from skrebe-web's IndexedDB / API-route paths.                                                                                        |
| Workspace-local config loader         | `packages/text-cli/src/config/load.ts`                       | Walk-up `papia.config.json` discovery is CLI-shaped (cwd-relative); `resolveApiKey` itself is consumed unchanged.                                                                                         |

## Integration points identified

- **Lefthook** (`lefthook.yml`) — add `typecheck-text-cli` to pre-push (mirror existing `typecheck-llm-core` glob) and let pre-commit `eslint` glob pick up `packages/text-cli/src/**/*.ts`.
- **CI** (`.github/workflows/ci.yml`) — `pnpm lint` and `pnpm test` are repo-wide; new package is automatically covered. Verify after package lands.
- **pnpm workspace** (`pnpm-workspace.yaml`) — `packages/*` glob already covers `packages/text-cli/`. No edit needed.
- **Distribution** — npm public under `@papia` scope (matches existing `@papia/text-core` and `@papia/llm-core`). Versioning track follows the dual-track scheme documented in `RELEASING.md` (own scoped tag like `text-cli-v0.1.0`, similar to `vscode-papia-v0.1.0`).

## Templates mirrored from llm-core

- `packages/llm-core/package.json` → scripts block, deps shape, `"type": "module"`, dist layout
- `packages/llm-core/tsconfig.json` → ES2022 target, ESNext modules, `moduleResolution: bundler`, dist output
- `packages/llm-core/vitest.config.ts` → node env, `*.test.ts` include, coverage config

## Key files to read before designing (Phase 2)

- `packages/llm-core/package.json` — manifest template
- `packages/llm-core/tsconfig.json` — TS config template
- `packages/llm-core/vitest.config.ts` — test config template
- `packages/llm-core/src/index.ts` — public API (`suggest`, `createGeminiProvider`)
- `packages/text-core/src/index.ts` — public API (`ALUPECLinter`, `parsePapiaConfig`, `resolveApiKey`)
- `packages/text-core/src/config/schema.ts` — `papia.config.json` Zod schema
- `packages/text-core/src/config/resolve.ts` — API key resolver (deps shape: `{getEnv, getKeychain?}`)
- `lefthook.yml` — pre-commit/pre-push hook surface for adding new package's typecheck
- `.github/workflows/ci.yml` — confirm `pnpm lint` / `pnpm test` repo-wide picks up new package
- `RELEASING.md` — dual-track release scheme for scoped tags
