# ADR-0012 P1.5: `@papia/text-cli` v0.1.0 (pure-stateless)

**Spec ID:** 034-adr0012-papia-text-cli
**Status:** Complete (implementation; npm publish ceremony pending)
**Created:** 2026-05-04
**Completed:** 2026-05-05 — branch `feat/text-cli-spec-034`, commit `916135b`
**ADR:** [ADR-0012](../../../docs/adr/0012-ide-first-platform-architecture.md) — IDE-First Platform Architecture, P1.5

---

## Summary

New Node CLI package `@papia/text-cli` exposing `papia lint`, `papia fix`, and `papia suggest` over the existing `@papia/text-core` and `@papia/llm-core` packages. Pure-stateless v1: reads from stdin or a file path, writes to stdout. No filesystem-backed `.papia.json` sidecar — that lands with ADR-0012 P1 and Q6 sidecar schema work.

This implements ADR-0012 P1.5 — the next thread on the IDE-first arc, chosen over P1 (filesystem mode) because:

- `@papia/llm-core` was extracted in v0.8.0 with a clean public API (`createGeminiProvider`, `suggest`), so the CLI's seam is already in place.
- `papia.config.json` schema and `resolveApiKey()` resolver shipped with ADR-0012 Q4, eliminating per-surface config drift.
- Pure-stateless v1 is independent of P1's `StorageAdapter` seam refactor and the unresolved Q2 (IndexedDB migration story).
- Unblocks lefthook, CI, and skola-pipeline `pnpm exec papia lint` integrations immediately.

---

## Context

`next-actions.md` item 3 (carried from 2026-05-03) calls for scoping ADR-0012 Phase 3 with the CLI as recommended next work. The user, in the discussion that triggered this spec, explicitly chose:

- Direction: `papia` CLI (P1.5)
- Scope: pure-stateless filter v1
- Marketplace status of vscode-papia: install-from-vsix only (no Marketplace publish yet — separate follow-up)
- v0.9.0 release: not bundled into this work; cut later as its own ceremony

---

## Functional Requirements

### FR-001: `papia lint` command — flag ALUPEC violations

**Description:** Run `ALUPECLinter.lint()` over markdown text and emit diagnostics.

**Acceptance Criteria:**

- [x] `papia lint <file.md>` reads the file and emits diagnostics to stdout.
- [x] `cat foo.md | papia lint` reads stdin (when no file arg given) and emits diagnostics to stdout.
- [x] Exit code `0` when no violations found.
- [x] Exit code `1` when one or more violations found.
- [x] Exit code `2` on runtime error (file not found, read failure, etc.) with error written to stderr.
- [x] Default output format is human-readable (eslint-style: `path:line:col severity rule message`).
- [x] `--format json` emits a stable JSON schema parseable by `jq` (one document with a `diagnostics` array).
- [x] Output is colorless when `process.stdout.isTTY === false` or `--format json`.
- [x] No external network calls; deterministic given the same input.

### FR-002: `papia fix` command — apply auto-fixable suggestions

**Description:** Run lint, apply all auto-fixable annotations via existing `applyFix` flow, write corrected text.

**Acceptance Criteria:**

- [x] `papia fix <file.md>` reads the file and writes corrected text to stdout (default).
- [x] `cat foo.md | papia fix` reads stdin and writes corrected text to stdout.
- [x] `papia fix <file.md> --write` rewrites the file in place. `--write` is rejected (exit 2) when input is stdin.
- [x] Exit code `0` after a successful pass (whether any fixes were applied or not).
- [x] Exit code `1` when unfixable violations remain after auto-fix pass.
- [x] Exit code `2` on runtime error.
- [x] Output is byte-for-byte identical when run twice on already-fixed input (idempotence).
- [x] No external network calls; deterministic given the same input.

### FR-003: `papia suggest` command — AI suggestions for unfixable violations

**Description:** For violations not handled by auto-fix, call `@papia/llm-core` `suggest()` and surface the LLM's suggested replacements.

**Acceptance Criteria:**

- [x] `papia suggest <file.md>` reads the file and prints diagnostics + LLM suggestions to stdout.
- [x] `cat foo.md | papia suggest` reads stdin.
- [x] `--format json` emits structured output with `diagnostics[]` each carrying optional `aiSuggestion: string`.
- [x] Exit code `0` on successful run with at least one violation handled.
- [x] Exit code `2` when API key cannot be resolved (clear stderr message naming the env var or config field that would unblock).
- [x] Honors API-key precedence per `resolveApiKey()`: `config.apiKey.literal` > `config.apiKey.envVar` > `config.apiKey.keychain` > provider default env var (`GOOGLE_GENERATIVE_AI_API_KEY` for Gemini).
- [x] Network calls are tagged with the same model name `@papia/llm-core` defaults to (currently `gemini-2.5-flash`).

### FR-004: `papia.config.json` discovery + API-key resolution

**Description:** CLI auto-detects `papia.config.json` walking up from cwd, parses with `parsePapiaConfig()`, and resolves the API key for `suggest` via `resolveApiKey()`.

**Acceptance Criteria:**

- [x] Walk-up search: starts at `process.cwd()`, ascends parent directories until a `papia.config.json` is found or filesystem root is reached.
- [x] `--config <path>` flag overrides walk-up; missing file at the explicit path is exit code 2.
- [x] Invalid JSON or schema-failed config is exit code 2 with a clear schema error message on stderr.
- [x] Missing config is fine for `lint` and `fix` (no API key needed). `suggest` proceeds via env var fallback when config is absent.
- [x] OS keychain bridging is **not implemented in v1**; `resolveApiKey` accepts `getKeychain` as optional, and the CLI passes only `getEnv: k => process.env[k]`. A clear error suggests the env var when keychain config is provided.

### FR-005: Tooling integration — lefthook + CI

**Description:** New package is wired into existing repo automation without manual steps for future contributors.

**Acceptance Criteria:**

- [x] `lefthook.yml` pre-push includes a `typecheck-text-cli` hook mirroring `typecheck-llm-core`.
- [x] `lefthook.yml` pre-commit `eslint` glob covers `packages/text-cli/src/**/*.ts`.
- [x] `pnpm lint` from repo root passes for the new package.
- [x] `pnpm test` from repo root passes (new package's vitest suite included).
- [x] CI (`.github/workflows/ci.yml`) is verified to pick up the new package without explicit edit (repo-wide `pnpm lint` + `pnpm test` already cover it).

### FR-006: Build artifact + binary linking

**Description:** Package builds to `dist/` with a working `bin` entry resolvable via `pnpm exec papia`.

**Acceptance Criteria:**

- [x] `pnpm -C packages/text-cli build` produces `dist/cli.js` with executable shebang `#!/usr/bin/env node`.
- [x] `package.json` declares `"bin": { "papia": "./dist/cli.js" }` (or equivalent).
- [x] After `pnpm install` from repo root, `pnpm exec papia --version` prints the package version.
- [x] After build, `node packages/text-cli/dist/cli.js lint README.md` runs without crash.

### FR-007: README + usage examples

**Description:** Package ships a `README.md` documenting installation and the three commands with realistic examples.

**Acceptance Criteria:**

- [x] README covers npm install, three commands, exit codes, and `papia.config.json` shape.
- [x] At least one example each for `lint` (file + stdin), `fix` (stdout + `--write`), and `suggest` (with env-var key).
- [x] CLI `--help` output mirrors the README command list.

---

## Non-Functional Requirements

### Performance

- `papia lint` on a 5KB markdown file completes in <200ms on dev hardware (no LLM call).
- `papia suggest` latency dominated by LLM round-trip (target: matches `@papia/llm-core`'s existing latency, no CLI-side overhead beyond ~50ms).

### Security

- Never logs the resolved API key. `--verbose` (if implemented) redacts the key value.
- Walk-up config discovery does not follow symlinks across volumes (use Node's default `fs.statSync` semantics).
- No new dependencies with native binaries (keychain is deferred precisely to avoid `keytar` coupling in v1).

### Compatibility

- Node.js ≥ 20 (matches text-core/llm-core engines field if set; otherwise Node 18+).
- ESM-only module (matches text-core, llm-core posture).
- macOS, Linux, Windows (CI on `ubuntu-latest` covers Linux).

### Backward compatibility

- New package; no existing consumers to break.

### Out of scope (deferred)

- Filesystem-backed sidecar writes (`.papia.json`) — waits for ADR-0012 P1 and Q6 sidecar schema.
- OS keychain bridging — deferred until a project-level use case demands it.
- Multi-file / folder / watch mode — P2 territory.
- Glossary management commands (`papia glossary list/add/remove`) — P4 territory.
- LSP, format conversion, project-wide reports.

---

## Constraints + Assumptions

- **CLI framework choice (`cac`)** — repo has zero CLI-parser precedent. `cac` (~5KB, no transitive deps) chosen for minimalist dep posture matching text-core/llm-core. Open to substitute (`citty`, `clipanion`) only if a strong objection surfaces in Phase 2 review.
- **Terminal styling (`picocolors`)** — same minimalist rationale. Auto-disable on `!isTTY` and `--format json`.
- **Binary name `papia`** — aligns with the `@papia/*` scope. ADR-0012 row P1.5 originally hinted `skrebe lint` but next-actions.md item 3 calls it "a `papia` Node CLI"; the platform-brand binary is the better long-term identity.
- **Distribution channel: npm public under `@papia` scope** (ADR-0012 Q1 default). Versioning: own scoped tag `text-cli-v0.1.0` per the dual-track scheme in `RELEASING.md` (mirrors `vscode-papia-v0.1.0`).
- **No release in this spec.** v0.1.0 ships its own scoped tag; the umbrella `v0.9.0` is a separate follow-up.

---

## Open Questions

1. **`fix --write` exit code when no fixes were needed** — spec says exit 0; should it differ to signal "no-op" for CI consumption? Default: keep exit 0 (idempotent). Revisit if a real CI use case surfaces.
2. **`suggest` rate-limiting / cost guard** — `@papia/llm-core` doesn't enforce any. CLI is single-invocation so cost is bounded by user invocation count. No guard in v1.
